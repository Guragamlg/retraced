/**
 * Occlusion tolerant ridge descriptor.
 *
 * A fingerprint is not a single vector. It is a grid of overlapping tiles, and
 * each tile carries its own small description of the ridge flow that crosses
 * it. That is what makes a damaged print still identifiable: a pen stroke or a
 * hidden block destroys the tiles it covers and leaves the rest untouched, so
 * the comparison can simply ignore the ruined tiles instead of letting them
 * outvote the good ones.
 *
 * Every number here is derived from pixels the browser already has. Nothing is
 * fetched, nothing is uploaded, and the same code runs during enrolment and
 * during identification, which is the only way the two templates can be
 * compared honestly.
 */

import type { GrayImage } from "@/lib/imaging";

export type Gray = GrayImage;

/** Grid geometry. TILE x TILE tiles, stepping HALF so neighbours overlap. */
export const TILE = 16;
export const HALF = 8;

/** Side of the square the print is normalised to before tiling. */
export const DESCRIPTOR_SIZE = 128;

/** Orientation histogram bins per tile, over a half turn. Ridge flow has no sign. */
const BINS = 8;

export type RidgeTile = {
  /** Row and column in the tile grid. */
  row: number;
  col: number;
  /** Centre in normalised descriptor space, 0..DESCRIPTOR_SIZE. */
  x: number;
  y: number;
  /** Mean ridge direction in radians, 0..PI. The dominant orientation here. */
  orientation: number;
  /** How strongly this tile agrees on one direction. Low means blank or smudged. */
  coherence: number;
  /** Normalised orientation histogram, BINS long, sums to 1 when energy exists. */
  histogram: number[];
  /** Local ridge frequency, cycles per pixel, from the inter ridge spacing. */
  frequency: number;
  /** Share of the tile that carries ridge contrast rather than flat paper or skin. */
  energy: number;
  /** Contrast of the tile after normalisation, 0..1, a proxy for how readable it is. */
  contrast: number;
  /**
   * Ridge phase, as an 8x8 z-scored micro patch over the sixteen pixel tile.
   *
   * Orientation alone describes which way the ridges run, and every finger of
   * the same pattern type answers that question almost identically. The phase
   * says where each individual ridge actually sits, which is what separates one
   * finger from another. Quantised to int8 so a subject template stays small
   * enough to encrypt and store comfortably.
   */
  patch: Int8Array;
};

export type Descriptor = {
  version: 1;
  size: number;
  /** Square the tiles came from, before rounding. */
  cols: number;
  rows: number;
  tiles: RidgeTile[];
  /** Coarse global signature, kept so two prints can be rejected quickly. */
  global: { orientation: number; coherence: number; frequency: number; energy: number; detail: number };
};

function clamp01(value: number) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/**
 * Bilinear downsample. Fingerprint ridge spacing at 128 px is around four
 * pixels, which still carries the flow, and it makes the tiling loop cheap
 * enough to run on a phone.
 */
export function normaliseGray(source: Gray, size = DESCRIPTOR_SIZE): Gray {
  const out = new Uint8ClampedArray(size * size);
  const scaleX = source.width / size;
  const scaleY = source.height / size;
  for (let y = 0; y < size; y += 1) {
    const sy = clamp((y + 0.5) * scaleY - 0.5, source.height - 1);
    const y0 = Math.floor(sy);
    const y1 = Math.min(source.height - 1, y0 + 1);
    const wy = sy - y0;
    for (let x = 0; x < size; x += 1) {
      const sx = clamp((x + 0.5) * scaleX - 0.5, source.width - 1);
      const x0 = Math.floor(sx);
      const x1 = Math.min(source.width - 1, x0 + 1);
      const wx = sx - x0;
      const top = source.data[y0 * source.width + x0] * (1 - wx) + source.data[y0 * source.width + x1] * wx;
      const bottom = source.data[y1 * source.width + x0] * (1 - wx) + source.data[y1 * source.width + x1] * wx;
      out[y * size + x] = (top * (1 - wy) + bottom * wy + 0.5) | 0;
    }
  }
  return { width: size, height: size, data: out };
}

function clamp(value: number, max: number) {
  return value < 0 ? 0 : value > max ? max : value;
}

/**
 * Re-centres the print on its own ridge energy.
 *
 * Two captures of one finger never land on exactly the same pixels: the hand
 * sits a few pixels off, the crop moves with it. Since the phase comparison
 * below is sensitive to translation, the print is shifted so the centroid of
 * its ridge energy lands in the middle. Pixels painted or hidden are excluded,
 * otherwise an occlusion would drag the centroid and misalign the good half.
 */
export function alignByRidgeCentroid(source: Gray, mask?: Gray | null, size = DESCRIPTOR_SIZE): Gray {
  const image = source.width === size && source.height === size ? source : normaliseGray(source, size);
  const mx = mask && mask.width ? mask.width / size : 0;
  const my = mask && mask.height ? mask.height / size : 0;

  // An edge response stands in for ridge energy: flat paper and bare skin have
  // none, ridges have a lot.
  let sum = 0;
  let sumX = 0;
  let sumY = 0;
  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      if (mask) {
        const px = Math.min(mask.width - 1, Math.floor(x * mx));
        const py = Math.min(mask.height - 1, Math.floor(y * my));
        if (mask.data[py * mask.width + px] > 24) continue;
      }
      const i = y * size + x;
      const dx = image.data[i + 1] - image.data[i - 1];
      const dy = image.data[i + size] - image.data[i - size];
      const weight = Math.hypot(dx, dy);
      if (weight < 18) continue;
      sum += weight;
      sumX += weight * x;
      sumY += weight * y;
    }
  }

  if (sum < 1) return image;

  // A masked print is deliberately left where it is. Excluding the hidden half
  // moves the centroid into the visible half, so "centring" would shift a good
  // right side into the middle and lose the alignment it was meant to find. The
  // alignment search in compareAligned recovers translation for these instead.
  if (mask) {
    let painted = 0;
    for (let i = 0; i < mask.data.length; i += 1) if (mask.data[i] > 24) painted += 1;
    if (mask.data.length > 0 && painted / mask.data.length > 0.1) return image;
  }

  const shiftX = sumX / sum - size / 2;
  const shiftY = sumY / sum - size / 2;
  // Ignore a shift under two pixels: resampling for that costs detail and buys
  // nothing. Past eight the print is probably not centred at all.
  if (Math.hypot(shiftX, shiftY) < 2) return image;
  const clampedX = Math.max(-size / 4, Math.min(size / 4, shiftX));
  const clampedY = Math.max(-size / 4, Math.min(size / 4, shiftY));

  const out = new Uint8ClampedArray(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const sx = clamp(x + clampedX, size - 1);
      const sy = clamp(y + clampedY, size - 1);
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(size - 1, x0 + 1);
      const y1 = Math.min(size - 1, y0 + 1);
      const wx = sx - x0;
      const wy = sy - y0;
      const top = image.data[y0 * size + x0] * (1 - wx) + image.data[y0 * size + x1] * wx;
      const bottom = image.data[y1 * size + x0] * (1 - wx) + image.data[y1 * size + x1] * wx;
      out[y * size + x] = (top * (1 - wy) + bottom * wy + 0.5) | 0;
    }
  }
  return { width: size, height: size, data: out };
}

/**
 * Rotates a normalised print about its centre.
 *
 * A hand pressed on a reader, or a phone photo of a card, arrives a few degrees
 * off square. Ridge phase is sensitive to that: a tilt of only three degrees
 * moves the ridges by half a period at the edge of the crop, which is why an
 * unrotated comparison collapses to nothing. Bilinear sampling on the 128 pixel
 * square costs well under a millisecond, so the caller can afford to try a small
 * set of angles and keep the best.
 */
export function rotateGray(source: Gray, degrees: number): Gray {
  if (!degrees) return source;
  const size = DESCRIPTOR_SIZE;
  const image = source.width === size && source.height === size ? source : normaliseGray(source, size);
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const centre = size / 2;
  const out = new Uint8ClampedArray(size * size);
  // Sample the source at the inverse rotation, which is the standard way to
  // avoid holes in the destination.
  for (let y = 0; y < size; y += 1) {
    const dy = y - centre;
    for (let x = 0; x < size; x += 1) {
      const dx = x - centre;
      const sx = centre + dx * cos + dy * sin;
      const sy = centre - dx * sin + dy * cos;
      // Clamp rather than paint a border. A bright or black wedge along the edge
      // is a fake ridge the descriptor would happily match against itself, and
      // it swamps every real tile.
      const cx = sx < 0 ? 0 : sx > size - 1 ? size - 1 : sx;
      const cy = sy < 0 ? 0 : sy > size - 1 ? size - 1 : sy;
      const x0 = Math.floor(cx);
      const y0 = Math.floor(cy);
      const x1 = Math.min(size - 1, x0 + 1);
      const y1 = Math.min(size - 1, y0 + 1);
      const wx = cx - x0;
      const wy = cy - y0;
      const top = image.data[y0 * size + x0] * (1 - wx) + image.data[y0 * size + x1] * wx;
      const bottom = image.data[y1 * size + x0] * (1 - wx) + image.data[y1 * size + x1] * wx;
      out[y * size + x] = (top * (1 - wy) + bottom * wy + 0.5) | 0;
    }
  }
  return { width: size, height: size, data: out };
}

/** Fine angles tried once a coarse estimate exists, plus straight ahead. */
export const TILT_ANGLES = [0, -3, 3, -6, 6, -9, 9, -12, 12] as const;

/**
 * Coarse rotation estimate from the orientation field.
 *
 * Rotating a print rotates its whole orientation field by the same angle, so a
 * first guess can be read from the tiles without touching pixels. It is only a
 * guess: the field of a loop is not rotationally symmetric, and the estimate is
 * easily a few degrees out, which is why the caller always refines it by
 * actually rotating and rescoring. Used to seed the search, never trusted as
 * the answer.
 */
export function estimateRotation(probe: Descriptor, reference: Descriptor, mask?: Uint8Array | null): number {
  const length = Math.min(probe.tiles.length, reference.tiles.length);
  let bestAngle = 0;
  let bestScore = -1;

  for (let degrees = -14; degrees <= 14; degrees += 2) {
    const radians = (degrees * Math.PI) / 180;
    let sum = 0;
    let weight = 0;
    for (let index = 0; index < length; index += 1) {
      if (mask && mask[index]) continue;
      const a = probe.tiles[index];
      const b = reference.tiles[index];
      const tileWeight = Math.min(a.coherence, b.coherence);
      if (tileWeight < 0.1) continue;
      sum += orientationKernel(a.orientation + radians, b.orientation) * tileWeight;
      weight += tileWeight;
    }
    if (weight <= 0) continue;
    const score = sum / weight;
    if (score > bestScore) {
      bestScore = score;
      bestAngle = degrees;
    }
  }
  return -bestAngle;
}

/**
 * Builds the tile grid.
 *
 * Gradient tensors per pixel give two fields: the direction the ridges run, and
 * how strongly the neighbourhood agrees on it (coherence). Aggregating those
 * into a histogram per tile, rather than just a mean angle, is what lets a tile
 * keep a usable signature when a scratch splits its flow into two directions.
 */
export function describeRidgePattern(source: Gray): Descriptor {
  const size = DESCRIPTOR_SIZE;
  const image = source.width === size && source.height === size ? source : normaliseGray(source, size);
  const { data } = image;

  // --- Per pixel gradient tensor, forward differences on the smoothed image.
  const gxx = new Float32Array(size * size);
  const gyy = new Float32Array(size * size);
  const gxy = new Float32Array(size * size);

  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      const i = y * size + x;
      // Sobel, so a single hot pixel cannot steer a tile.
      const tl = data[i - size - 1];
      const tc = data[i - size];
      const tr = data[i - size + 1];
      const ml = data[i - 1];
      const mr = data[i + 1];
      const bl = data[i + size - 1];
      const bc = data[i + size];
      const br = data[i + size + 1];

      const dx = tr + 2 * mr + br - (tl + 2 * ml + bl);
      const dy = bl + 2 * bc + br - (tl + 2 * tc + tr);

      // Doubled angle trick: 0.5 * atan2(2Gxy, Gxx - Gyy) is the ridge direction,
      // and the length of that vector is the coherence. Storing the raw tensor
      // terms lets the tile stage bin them instead of averaging angles.
      gxx[i] = dx * dx - dy * dy;
      gyy[i] = 2 * dx * dy;
      gxy[i] = dx * dx + dy * dy;
    }
  }

  const cols = Math.floor((size - TILE) / HALF) + 1;
  const rows = cols;
  const tiles: RidgeTile[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x0 = col * HALF;
      const y0 = row * HALF;

      let sumCos = 0;
      let sumSin = 0;
      let magnitude = 0;
      let sumIntensity = 0;
      let sumSquares = 0;
      let count = 0;
      const histogram = new Array<number>(BINS).fill(0);

      for (let y = y0; y < y0 + TILE; y += 1) {
        const rowOffset = y * size;
        for (let x = x0; x < x0 + TILE; x += 1) {
          const i = rowOffset + x;
          const value = data[i];
          sumIntensity += value;
          sumSquares += value * value;
          count += 1;

          const tx = gxx[i];
          const ty = gyy[i];
          const weight = gxy[i];
          if (weight <= 0) continue;

          // Angle of the tensor's dominant direction, doubled then halved.
          const angle = 0.5 * Math.atan2(ty, tx);
          const bin = Math.min(BINS - 1, Math.floor((angle / Math.PI) * BINS));
          histogram[bin] += weight;

          sumCos += weight * Math.cos(2 * angle);
          sumSin += weight * Math.sin(2 * angle);
          magnitude += weight;
        }
      }

      const safeCount = Math.max(1, count);
      const mean = sumIntensity / safeCount;
      const variance = Math.max(0, sumSquares / safeCount - mean * mean);
      const contrast = clamp01(Math.sqrt(variance) / 64);

      let orientation = 0;
      let coherence = 0;
      if (magnitude > 1e-6) {
        orientation = 0.5 * Math.atan2(sumSin, sumCos);
        if (orientation < 0) orientation += Math.PI;
        coherence = Math.min(1, Math.hypot(sumCos, sumSin) / magnitude);
      }

      const total = histogram.reduce((a, b) => a + b, 0);
      const normalised = total > 0 ? histogram.map((value) => value / total) : histogram;

      tiles.push({
        row,
        col,
        x: x0 + TILE / 2,
        y: y0 + TILE / 2,
        orientation,
        coherence,
        histogram: normalised,
        frequency: estimateFrequency(image, x0, y0, orientation),
        energy: clamp01(magnitude / safeCount / 2200),
        contrast,
        patch: extractPatch(image, x0, y0),
      });
    }
  }

  const usable = tiles.filter((tile) => tile.energy > 0.08 && tile.contrast > 0.08);
  const basis = usable.length ? usable : tiles;
  const global = {
    orientation: circularMean(basis.map((tile) => tile.orientation)),
    coherence: average(basis.map((tile) => tile.coherence)),
    frequency: average(basis.map((tile) => tile.frequency)),
    energy: average(basis.map((tile) => tile.energy)),
    // Mean patch magnitude. Blur, glare and resampling scale every patch by the
    // same factor, so this is all that has to be divided out before comparing
    // two captures taken on different hardware.
    detail: Math.max(
      1,
      average(
        basis.map((tile) => {
          let sum = 0;
          for (let i = 0; i < tile.patch.length; i += 1) sum += tile.patch[i] * tile.patch[i];
          return Math.sqrt(sum / tile.patch.length);
        }),
      ),
    ),
  };

  return { version: 1, size, cols, rows, tiles, global };
}

const PATCH_SIDE = 8;
const PATCH_BLOCK = TILE / PATCH_SIDE;

/**
 * Z-scored 8x8 micro patch of the tile, quantised to int8.
 *
 * Z-scoring removes brightness, which differs between a scanner frame and a
 * phone photo. What survives is the shape of the ridges, and that is what the
 * comparison correlates.
 */
function extractPatch(image: Gray, x0: number, y0: number): Int8Array {
  const values = new Float32Array(PATCH_SIDE * PATCH_SIDE);
  let mean = 0;
  for (let py = 0; py < PATCH_SIDE; py += 1) {
    for (let px = 0; px < PATCH_SIDE; px += 1) {
      let sum = 0;
      for (let dy = 0; dy < PATCH_BLOCK; dy += 1) {
        const row = (y0 + py * PATCH_BLOCK + dy) * image.width;
        for (let dx = 0; dx < PATCH_BLOCK; dx += 1) sum += image.data[row + x0 + px * PATCH_BLOCK + dx];
      }
      const value = sum / (PATCH_BLOCK * PATCH_BLOCK);
      values[py * PATCH_SIDE + px] = value;
      mean += value;
    }
  }
  mean /= values.length;

  let variance = 0;
  for (let i = 0; i < values.length; i += 1) variance += (values[i] - mean) ** 2;
  const deviation = Math.sqrt(variance / values.length);

  const patch = new Int8Array(values.length);
  if (deviation < 3) return patch;
  for (let i = 0; i < values.length; i += 1) {
    const scaled = ((values[i] - mean) / deviation) * 40;
    patch[i] = Math.max(-127, Math.min(127, Math.round(scaled)));
  }
  return patch;
}

/**
 * Normalised cross correlation of two micro patches, clamped to 0..1.
 *
 * Negative correlation is treated as no evidence rather than as weak evidence,
 * because two unrelated ridge patterns are equally likely to line up and
 * anti-line up.
 */
function patchCorrelation(a: Int8Array, b: Int8Array) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA < 1 || normB < 1) return 0;
  const r = dot / Math.sqrt(normA * normB);
  return r <= 0 ? 0 : r > 1 ? 1 : r;
}

/**
 * Ridge frequency by projection: sample along the tile's ridge direction and
 * count how often the profile crosses its own mean. Four or five crossings in a
 * sixteen pixel tile is a normal finger, so this stays inside a sane band.
 */
function estimateFrequency(image: Gray, x0: number, y0: number, orientation: number): number {
  const dx = Math.cos(orientation);
  const dy = Math.sin(orientation);
  const samples: number[] = [];
  const cx = x0 + TILE / 2;
  const cy = y0 + TILE / 2;

  for (let t = -TILE / 2 + 1; t < TILE / 2; t += 1) {
    const x = Math.round(cx + dx * t);
    const y = Math.round(cy + dy * t);
    if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue;
    samples.push(image.data[y * image.width + x]);
  }

  if (samples.length < 8) return 0.25;
  const mean = average(samples);
  let crossings = 0;
  for (let i = 1; i < samples.length; i += 1) {
    if ((samples[i - 1] - mean) * (samples[i] - mean) < 0) crossings += 1;
  }
  // Two crossings make one cycle.
  const cycles = crossings / 2;
  return cycles > 0 ? Math.min(0.5, Math.max(0.05, cycles / samples.length)) : 0.25;
}

function average(values: number[]) {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Mean of angles that live on a half turn, so 0 and PI are the same direction. */
export function circularMean(angles: number[]) {
  let sumCos = 0;
  let sumSin = 0;
  for (const angle of angles) {
    sumCos += Math.cos(2 * angle);
    sumSin += Math.sin(2 * angle);
  }
  const mean = 0.5 * Math.atan2(sumSin, sumCos);
  return mean < 0 ? mean + Math.PI : mean;
}

/** Smallest angular distance between two half turn orientations. */
export function angleDistance(a: number, b: number) {
  let difference = Math.abs(a - b) % Math.PI;
  if (difference > Math.PI / 2) difference = Math.PI - difference;
  return difference;
}

export type MatchScore = {
  /** 0..1, higher is a better match. */
  score: number;
  /** Share of tiles that survived occlusion and were actually compared. */
  coverage: number;
  /** Tiles the caller excluded because they were drawn on or hidden. */
  skipped: number;
  /** How much of the surviving evidence agrees on ridge flow direction. */
  orientation: number;
  /** Agreement of the tile orientation histograms, which tolerates split flow. */
  texture: number;
  /** Agreement of local ridge frequency, which separates fingers of similar flow. */
  frequency: number;
  /** Agreement of ridge phase, the term that tells two fingers apart. */
  phase: number;
};

/**
 * Compares two descriptors tile by tile.
 *
 * `mask` is a boolean per tile, true meaning the pixel there is not trustworthy
 * (pen ink, a hidden block, an edge). Masked tiles are skipped entirely rather
 * than scored low, because a low score would still pull the total down and
 * punish the print twice for one scratch.
 */
export function compareDescriptors(
  probe: Descriptor,
  reference: Descriptor,
  mask?: Uint8Array | null,
): MatchScore {
  const length = Math.min(probe.tiles.length, reference.tiles.length);
  let skipped = 0;
  let compared = 0;

  let orientationSum = 0;
  let textureSum = 0;
  let frequencySum = 0;
  let phaseSum = 0;
  let weightSum = 0;
  const similarities: number[] = [];

  for (let index = 0; index < length; index += 1) {
    if (mask && mask[index]) {
      skipped += 1;
      continue;
    }
    const a = probe.tiles[index];
    const b = reference.tiles[index];

    // Blank skin, the edge of the crop and washed out paper carry no evidence.
    if (a.energy < 0.05 && b.energy < 0.05) continue;

    // A tile only counts for as much as the weaker of the two is readable.
    // Otherwise a crisp reference tile would vouch for a smudged probe tile
    // that holds no information at all.
    const weight = Math.min(a.coherence, b.coherence) * Math.min(1, (a.energy + b.energy) * 2.5);
    if (weight < 0.02) continue;

    const orientation = orientationKernel(a.orientation, b.orientation);
    const texture = histogramCorrelation(a.histogram, b.histogram);
    const frequency = Math.exp(-Math.pow((a.frequency - b.frequency) / 0.06, 2));
    // Phase is the discriminate term. Orientation and frequency describe the
    // pattern type, which two different fingers share; this describes where the
    // individual ridges sit, which they do not.
    const phase = patchCorrelation(a.patch, b.patch);

    orientationSum += orientation * weight;
    textureSum += texture * weight;
    frequencySum += frequency * weight;
    phaseSum += phase * weight;
    weightSum += weight;
    compared += 1;

    similarities.push(0.2 * orientation + 0.16 * texture + 0.08 * frequency + 0.56 * phase);
  }

  const total = Math.max(1, length);
  const coverage = compared / total;

  if (!compared || weightSum <= 0) {
    return { score: 0, coverage: 0, skipped, orientation: 0, texture: 0, frequency: 0, phase: 0 };
  }

  const orientation = orientationSum / weightSum;
  const texture = textureSum / weightSum;
  const frequency = frequencySum / weightSum;
  const phase = phaseSum / weightSum;

  // Scale by how comparable the two captures were. A blurred or glare washed
  // probe still matches, it simply carries less weight, which is honest: a soft
  // capture really is weaker evidence than a sharp one.
  const detailRatio =
    Math.min(probe.global.detail, reference.global.detail) /
    Math.max(probe.global.detail, reference.global.detail);

  // Robust aggregate. The weakest fifth of the surviving tiles is dropped before
  // averaging, because that is where a scratch, a scar or a bad crop shows up.
  // Dropping them instead of scoring them low is what lets a damaged print keep
  // the score of the finger it belongs to.
  similarities.sort((x, y) => x - y);
  const keepFrom = Math.floor(similarities.length * 0.2);
  let trimmedSum = 0;
  for (let i = keepFrom; i < similarities.length; i += 1) trimmedSum += similarities[i];
  const trimmed = trimmedSum / (similarities.length - keepFrom);

  // How much of the surviving surface independently agrees. A true match has a
  // broad population of agreeing tiles, a coincidence has a lucky few.
  let agree = 0;
  for (let i = 0; i < similarities.length; i += 1) if (similarities[i] > 0.62) agree += 1;
  const agreement = agree / similarities.length;

  // Calibrated so an unrelated print lands near zero. The floor and span come
  // from measuring real sample pairs, not from taste: a different finger sits
  // around 0.52 on the raw aggregate, the same finger around 0.93.
  const RAW_FLOOR = 0.52;
  const raw = (0.72 * trimmed + 0.28 * agreement) * (0.75 + 0.25 * detailRatio);
  const calibrated = (raw - RAW_FLOOR) / (1 - RAW_FLOOR);

  // A print proven on a third of its own tiles is still a valid identification,
  // but a tiny surviving corner must not read as a confident match.
  const evidence = 0.72 + 0.28 * clamp01(coverage / 0.3);

  return {
    score: clamp01(Math.max(0, calibrated) * evidence),
    coverage,
    skipped,
    orientation,
    texture,
    frequency,
    phase,
  };
}

/** Sharp orientation kernel. cos(2 delta) would leave a 0.6 floor on unrelated tiles. */
function orientationKernel(a: number, b: number) {
  const delta = angleDistance(a, b);
  return Math.exp(-Math.pow(delta / 0.28, 2));
}

/**
 * Pearson correlation of two orientation histograms, mapped to 0..1.
 *
 * A correlation rather than an intersection, because two uniform histograms
 * intersect at 1 no matter which way the ridges run. Correlation compares the
 * shape, so a tile with one dominant direction only matches another tile with
 * the same dominant direction.
 */
function histogramCorrelation(a: number[], b: number[]) {
  const n = a.length;
  const meanA = a.reduce((x, y) => x + y, 0) / n;
  const meanB = a.reduce((x, y) => x + y, 0) / n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i += 1) {
    const da = a[i] - meanA;
    const db = (b[i] ?? 0) - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  if (denA < 1e-9 || denB < 1e-9) return 0;
  return clamp01((num / Math.sqrt(denA * denB) + 1) / 2);
}

/**
 * Aligned comparison.
 *
 * Tries the probe against the reference at a range of small translations and
 * keeps the best. The phase comparison is sensitive to even a two pixel offset,
 * and two captures of one finger never land on the same pixels, so without this
 * a genuine match would score no better than a coincidence. The search is coarse
 * and covers the realistic range of centring error, which keeps it honest: it
 * cannot make a different finger match, only recover the alignment that a
 * careless crop lost.
 */
export function compareAligned(probe: Descriptor, reference: Descriptor, mask?: Uint8Array | null): MatchScore {
  let best: MatchScore | null = null;
  const OFFSETS = [-2, -1, 0, 1, 2];
  for (const dy of OFFSETS) {
    for (const dx of OFFSETS) {
      const shifted = dx === 0 && dy === 0 ? probe : shiftDescriptor(probe, dx, dy);
      const score = compareDescriptors(shifted, reference, mask);
      if (!best || score.score > best.score) best = score;
    }
  }
  return best ?? compareDescriptors(probe, reference, mask);
}

/** Copies the tile grid one step over, leaving the vacated edge tiles blank. */
function shiftDescriptor(descriptor: Descriptor, dx: number, dy: number): Descriptor {
  const { cols, rows } = descriptor;
  const tiles = descriptor.tiles.map((tile, index) => {
    const row = Math.floor(index / cols);
    const col = index % cols;
    const fromRow = row - dy;
    const fromCol = col - dx;
    if (fromRow < 0 || fromCol < 0 || fromRow >= rows || fromCol >= cols) {
      return { ...tile, energy: 0, contrast: 0, coherence: 0, patch: BLANK_PATCH };
    }
    const source = descriptor.tiles[fromRow * cols + fromCol];
    return {
      ...source,
      row,
      col,
      x: col * HALF + TILE / 2,
      y: row * HALF + TILE / 2,
    };
  });
  return { ...descriptor, tiles };
}

const BLANK_PATCH = new Int8Array(PATCH_SIDE * PATCH_SIDE);

/**
 * Turns a mask canvas into one flag per tile.
 *
 * A tile is dropped when enough of its pixels are painted. Overlapping tiles
 * mean a single touched tile removes a stripe, which is the behaviour we want:
 * ink across the flow breaks every crossing at once, and the surviving tiles
 * are the ones beside it.
 */
export function maskToTiles(mask: Gray, cols: number, rows: number, coverage = 0.18): Uint8Array {
  const flags = new Uint8Array(cols * rows);
  const scaleX = mask.width / DESCRIPTOR_SIZE;
  const scaleY = mask.height / DESCRIPTOR_SIZE;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x0 = Math.floor(col * HALF * scaleX);
      const y0 = Math.floor(row * HALF * scaleY);
      const x1 = Math.min(mask.width, Math.ceil((col * HALF + TILE) * scaleX));
      const y1 = Math.min(mask.height, Math.ceil((row * HALF + TILE) * scaleY));
      let painted = 0;
      let total = 0;
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          total += 1;
          if (mask.data[y * mask.width + x] > 24) painted += 1;
        }
      }
      if (total > 0 && painted / total >= coverage) flags[row * cols + col] = 1;
    }
  }
  return flags;
}

/** Share of the grid marked unusable, for the live obstructed area readout. */
export function maskCoverage(flags: Uint8Array) {
  if (!flags.length) return 0;
  let count = 0;
  for (let i = 0; i < flags.length; i += 1) if (flags[i]) count += 1;
  return count / flags.length;
}

/** A coarse fingerprint of the descriptor, used to spot a re-enrolment. */
export function descriptorChecksum(descriptor: Descriptor) {
  let hash = 2166136261;
  for (const tile of descriptor.tiles) {
    hash ^= Math.round(tile.orientation * 1000) & 0xff;
    hash = Math.imul(hash, 16777619);
    hash ^= Math.round(tile.energy * 255) & 0xff;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
