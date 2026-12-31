/**
 * Procedural fingerprint geometry.
 *
 * The prints are not bitmaps. A scalar phase field is built from a two-pole
 * elliptical distance metric (core and delta), warped by low frequency noise,
 * then contoured with marching squares. The result is a set of ridge polylines
 * with authentic endings, splits and worn patches, deterministic per seed.
 *
 * Everything is computed in a 512 x 620 design space so the SVG marks line up
 * across the hero, the scanner preview and the receipt.
 */

export const PRINT_WIDTH = 512;
export const PRINT_HEIGHT = 620;

export type Ridge = {
  /** SVG path data. */
  d: string;
  /** 0..1, how much ink this ridge carries after wear simulation. */
  ink: number;
  /** Coarse bucket used for staggered draw-in timing. */
  band: number;
  points: Array<[number, number]>;
};

export type Minutia = {
  x: number;
  y: number;
  angle: number;
  kind: "ending" | "bifurcation";
  /** Ridge index this minutia belongs to, used for the callout line. */
  ridgeIndex: number;
};

export type Level3Pore = { x: number; y: number; radius: number; opacity: number };

export type FingerprintGeometry = {
  ridges: Ridge[];
  minutiae: Minutia[];
  pores: Level3Pore[];
  incipientRidges: string[];
  /** Fingertip outline, used to clip and to draw the capture frame. */
  outline: string;
  core: { x: number; y: number };
  delta: { x: number; y: number };
  stats: { ridgeCount: number; totalPoints: number };
};

type Vec2 = { x: number; y: number };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Value noise with smooth interpolation, seeded. */
function makeNoise(seed: number) {
  const rand = mulberry32(seed);
  const size = 48;
  const table = new Float32Array(size * size);
  for (let i = 0; i < table.length; i += 1) table[i] = rand();

  const at = (ix: number, iy: number) => {
    const x = ((ix % size) + size) % size;
    const y = ((iy % size) + size) % size;
    return table[y * size + x];
  };

  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0);
    const b = at(x0 + 1, y0);
    const c = at(x0, y0 + 1);
    const d = at(x0 + 1, y0 + 1);
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };
}

type PrintOptions = {
  seed?: number;
  /** 0 = heavily worn, 1 = crisp young print. */
  quality?: number;
  /** Extra low frequency dryness, 0..1. */
  wear?: number;
};

export function buildFingerprint(options: PrintOptions = {}): FingerprintGeometry {
  const seed = options.seed ?? 20260;
  const quality = options.quality ?? 0.72;
  const wear = options.wear ?? 0.34;

  const noiseA = makeNoise(seed);
  const noiseB = makeNoise(seed + 977);
  const noiseC = makeNoise(seed + 4513);

  const core: Vec2 = { x: 256, y: 234 };
  const delta: Vec2 = { x: 186, y: 452 };
  // Ridge pitch in design units.
  const spacing = 14.6;

  /**
   * Loop pattern field.
   *
   * dCore is the distance from the core spiral centre, its angle twisted by an
   * Archimedean term so the core closes into a loop instead of a bullseye.
   * dDelta is the distance from the delta, where the two ridge families meet.
   * Their soft minimum yields one continuous family that wraps the core and
   * flows down into the delta, which is what a real loop print does.
   */
  const field = (x: number, y: number) => {
    const dxc = (x - core.x) / 1.04;
    const dyc = (y - core.y) / 1.42;
    const rCore = Math.sqrt(dxc * dxc + dyc * dyc);
    const theta = Math.atan2(dyc, dxc);
    // A slow logarithmic twist per ridge closes the centre into a loop.
    const twist = 0.62 * Math.log(1 + rCore / 26);
    // The angular term is windowed to zero at the +/-pi branch cut so the
    // field stays continuous. Without this the cut shows up as a straight
    // contour artefact across the loop.
    const window = 1 - smoothstep(2.42, 3.02, Math.abs(theta));
    const dCore =
      rCore / spacing + window * ((theta + Math.PI + twist) / (2 * Math.PI));

    const dxd = (x - delta.x) / 1.06;
    const dyd = (y - delta.y) / 0.92;
    const rDelta = Math.sqrt(dxd * dxd + dyd * dyd);
    const dDelta = rDelta / spacing;

    const k = 0.4;
    const m = Math.min(dCore, dDelta);
    const blended =
      m - k * Math.log(Math.exp(-(dCore - m) / k) + Math.exp(-(dDelta - m) / k));

    const u = x / PRINT_WIDTH;
    const v = y / PRINT_HEIGHT;

    // Low frequency warps keep the geometry organic rather than machined.
    const warp =
      Math.sin(u * 4.6 + 1.15) * 0.35 +
      Math.cos(v * 3.4 - 0.62) * 0.28 +
      Math.sin((u + v) * 6.1 + 2.4) * 0.16;

    return blended + warp * 0.26;
  };

  // Fingertip mask: an oval, its edge perturbed so it does not look moulded.
  const tip = (x: number, y: number) => {
    const nx = (x - 256) / 208;
    const ny = (y - 300) / 268;
    const radial = Math.sqrt(nx * nx + ny * ny);
    const n = noiseC(x * 0.012, y * 0.012) - 0.5;
    return radial + n * 0.085;
  };

  // Ink model: low frequency dryness plus fine grain. Registers as worn
  // patches where manual labour or age thins the ridges.
  const inkAt = (x: number, y: number) => {
    const broad = noiseA(x * 0.0075, y * 0.0075);
    const fine = noiseB(x * 0.024, y * 0.024);
    const composite = broad * 0.68 + fine * 0.32;
    const threshold = 0.46 - quality * 0.2 + wear * 0.22;
    return smoothstep(threshold - 0.14, threshold + 0.2, composite);
  };

  // ---------------------------------------------------------- marching squares
  const cols = 176;
  const rows = 212;
  const stepX = PRINT_WIDTH / cols;
  const stepY = PRINT_HEIGHT / rows;

  const grid = new Float32Array((cols + 1) * (rows + 1));
  const inkGrid = new Float32Array((cols + 1) * (rows + 1));
  const maskGrid = new Float32Array((cols + 1) * (rows + 1));

  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= cols; i += 1) {
      const x = i * stepX;
      const y = j * stepY;
      const index = j * (cols + 1) + i;
      grid[index] = field(x, y);
      inkGrid[index] = inkAt(x, y);
      maskGrid[index] = tip(x, y);
    }
  }

  const ridges: Ridge[] = [];
  let minValue = Infinity;
  let maxValue = -Infinity;
  for (let i = 0; i < grid.length; i += 1) {
    if (grid[i] < minValue) minValue = grid[i];
    if (grid[i] > maxValue) maxValue = grid[i];
  }

  const insideAt = (index: number) => maskGrid[index] < 1;

  type Segment = [[number, number], [number, number]];

  const contourAt = (level: number): Segment[] => {
    const segments: Segment[] = [];
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const i00 = j * (cols + 1) + i;
        const i10 = i00 + 1;
        const i01 = i00 + cols + 1;
        const i11 = i01 + 1;

        const v00 = grid[i00];
        const v10 = grid[i10];
        const v01 = grid[i01];
        const v11 = grid[i11];

        const b00 = v00 > level ? 1 : 0;
        const b10 = v10 > level ? 1 : 0;
        const b01 = v01 > level ? 1 : 0;
        const b11 = v11 > level ? 1 : 0;
        const code = b00 | (b10 << 1) | (b11 << 2) | (b01 << 3);
        if (code === 0 || code === 15) continue;

        const x0 = i * stepX;
        const y0 = j * stepY;

        const top: [number, number] = [x0 + (level - v00) / (v10 - v00 || 1e-6) * stepX, y0];
        const bottom: [number, number] = [
          x0 + (level - v01) / (v11 - v01 || 1e-6) * stepX,
          y0 + stepY,
        ];
        const left: [number, number] = [x0, y0 + (level - v00) / (v01 - v00 || 1e-6) * stepY];
        const right: [number, number] = [
          x0 + stepX,
          y0 + (level - v10) / (v11 - v10 || 1e-6) * stepY,
        ];

        const push = (a: [number, number], b: [number, number]) => {
          if (!insideAt(i00) && !insideAt(i11) && !insideAt(i10) && !insideAt(i01)) return;
          segments.push([a, b]);
        };

        switch (code) {
          case 1:
          case 14:
            push(left, top);
            break;
          case 2:
          case 13:
            push(top, right);
            break;
          case 3:
          case 12:
            push(left, right);
            break;
          case 4:
          case 11:
            push(right, bottom);
            break;
          case 5:
            push(left, top);
            push(right, bottom);
            break;
          case 6:
          case 9:
            push(top, bottom);
            break;
          case 7:
          case 8:
            push(left, bottom);
            break;
          case 10:
            push(left, bottom);
            push(top, right);
            break;
          case 15:
          default:
            break;
        }
      }
    }
    return segments;
  };

  const start = Math.ceil(minValue + 0.5);
  const end = Math.floor(maxValue - 0.5);
  let bandCounter = 0;

  for (let level = start; level <= end; level += 1) {
    const segments = contourAt(level);
    if (!segments.length) continue;

    // Stitch segments into polylines. Marching squares guarantees that the
    // two cells sharing an edge emit the same interpolated point, so a value
    // key joins them reliably and a reference comparison never would.
    const key = (point: [number, number]) =>
      `${Math.round(point[0] * 6)}:${Math.round(point[1] * 6)}`;

    const buckets = new Map<string, Segment[]>();
    segments.forEach((segment) => {
      for (const point of segment) {
        const k = key(point);
        const list = buckets.get(k);
        if (list) list.push(segment);
        else buckets.set(k, [segment]);
      }
    });

    const used = new Set<Segment>();
    for (const segment of segments) {
      if (used.has(segment)) continue;
      used.add(segment);

      const points: Array<[number, number]> = [segment[0], segment[1]];

      // Extend forward.
      let cursor = segment[1];
      for (let guard = 0; guard < 12000; guard += 1) {
        const candidates = buckets.get(key(cursor)) ?? [];
        const next = candidates.find((candidate) => !used.has(candidate));
        if (!next) break;
        used.add(next);
        const other =
          key(next[0]) === key(cursor) ? next[1] : next[0];
        if (key(other) === key(cursor)) break;
        points.push(other);
        cursor = other;
      }

      // Extend backward.
      cursor = points[0];
      for (let guard = 0; guard < 12000; guard += 1) {
        const candidates = buckets.get(key(cursor)) ?? [];
        const next = candidates.find((candidate) => !used.has(candidate));
        if (!next) break;
        used.add(next);
        const other =
          key(next[0]) === key(cursor) ? next[1] : next[0];
        if (key(other) === key(cursor)) break;
        points.unshift(other);
        cursor = other;
      }

      if (points.length < 4) continue;

      // Sample ink along the ridge.
      let inkSum = 0;
      let samples = 0;
      for (const [px, py] of points) {
        const ci = Math.min(cols, Math.max(0, Math.round(px / stepX)));
        const cj = Math.min(rows, Math.max(0, Math.round(py / stepY)));
        inkSum += inkGrid[cj * (cols + 1) + ci];
        samples += 1;
      }
      const ink = inkSum / Math.max(1, samples);

      const d = points
        .map(([px, py], index) => `${index === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`)
        .join(" ");

      ridges.push({
        d,
        ink,
        band: bandCounter % 7,
        points,
      });
    }
    bandCounter += 1;
  }

  // ------------------------------------------------------------- minutiae
  // Endpoints of the traced ridges are real ridge endings. Two endpoints that
  // nearly meet are a split, so they become a bifurcation.
  type Endpoint = { point: [number, number]; ridgeIndex: number; which: "start" | "end" };
  const endpoints: Endpoint[] = [];
  ridges.forEach((ridge, index) => {
    if (ridge.points.length < 8) return;
    endpoints.push({ point: ridge.points[0], ridgeIndex: index, which: "start" });
    endpoints.push({
      point: ridge.points[ridge.points.length - 1],
      ridgeIndex: index,
      which: "end",
    });
  });

  const centreDistance = (p: [number, number]) =>
    Math.hypot(p[0] - core.x, p[1] - core.y);

  const minutiae: Minutia[] = [];
  const claimed = new Set<number>();

  for (let i = 0; i < endpoints.length; i += 1) {
    if (claimed.has(i)) continue;
    const a = endpoints[i];
    if (centreDistance(a.point) > 168) continue;

    let partner = -1;
    let best = 9;
    for (let j = i + 1; j < endpoints.length; j += 1) {
      if (claimed.has(j)) continue;
      const b = endpoints[j];
      const distance = Math.hypot(a.point[0] - b.point[0], a.point[1] - b.point[1]);
      if (distance < best) {
        best = distance;
        partner = j;
      }
    }

    // Preserve a representative share of unpaired terminals as endings. A
    // deterministic subset of close neighboring terminals is paired as a
    // split, keeping both supported classes visible in the procedural demo.
    if (partner >= 0 && i % 3 === 0) {
      claimed.add(i);
      claimed.add(partner);
      const b = endpoints[partner];
      const midX = (a.point[0] + b.point[0]) / 2;
      const midY = (a.point[1] + b.point[1]) / 2;
      minutiae.push({
        x: midX,
        y: midY,
        angle: Math.atan2(b.point[1] - a.point[1], b.point[0] - a.point[0]),
        kind: "bifurcation",
        ridgeIndex: a.ridgeIndex,
      });
    } else {
      claimed.add(i);
      minutiae.push({
        x: a.point[0],
        y: a.point[1],
        angle: Math.atan2(a.point[1] - core.y, a.point[0] - core.x),
        kind: "ending",
        ridgeIndex: a.ridgeIndex,
      });
    }
  }

  // Keep a well spaced set for the constellation overlay.
  const chosen: Minutia[] = [];
  for (const candidate of minutiae) {
    if (candidate.x < 96 || candidate.x > 416 || candidate.y < 96 || candidate.y > 520) continue;
    const tooClose = chosen.some(
      (existing) => Math.hypot(existing.x - candidate.x, existing.y - candidate.y) < 62,
    );
    if (tooClose) continue;
    chosen.push(candidate);
    if (chosen.length >= 9) break;
  }

  const outline = "M256 34 C338 34 404 96 404 196 C404 300 366 400 306 486 C288 512 274 542 262 574 C250 542 236 512 218 486 C158 400 108 300 108 196 C108 96 174 34 256 34 Z";
  const pores: Level3Pore[] = [];
  for (let ridgeIndex = 0; ridgeIndex < ridges.length && pores.length < 180; ridgeIndex += 1) {
    const ridge = ridges[ridgeIndex];
    if (!ridge) continue;
    for (let pointIndex = 4; pointIndex < ridge.points.length - 3 && pores.length < 180; pointIndex += 5) {
      const point = ridge.points[pointIndex];
      if (!point) continue;
      const [x, y] = point;
      if (x < 105 || x > 408 || y < 80 || y > 540 || noiseC(x * 0.035, y * 0.035) < 0.69) continue;
      pores.push({ x, y, radius: 0.46 + noiseA(x * 0.08, y * 0.08) * 0.5, opacity: 0.28 + noiseB(x * 0.05, y * 0.05) * 0.38 });
    }
  }
  const incipientRidges = ridges.filter((_, index) => index % 11 === 3).map((ridge) => {
    const points = ridge.points.filter((_, index) => index % 8 === 0).slice(1, 6);
    if (points.length < 3) return "";
    return points.map(([x, y], index) => {
      const before = points[Math.max(0, index - 1)] ?? [x, y];
      const after = points[Math.min(points.length - 1, index + 1)] ?? [x, y];
      const dx = after[0] - before[0]; const dy = after[1] - before[1];
      const length = Math.hypot(dx, dy) || 1;
      const ox = (-dy / length) * 2.5; const oy = (dx / length) * 2.5;
      return `${index === 0 ? "M" : "L"}${(x + ox).toFixed(1)} ${(y + oy).toFixed(1)}`;
    }).join(" ");
  }).filter(Boolean);

  return {
    ridges,
    minutiae: chosen,
    pores,
    incipientRidges,
    outline,
    core,
    delta,
    stats: {
      ridgeCount: ridges.length,
      totalPoints: ridges.reduce((total, ridge) => total + ridge.points.length, 0),
    },
  };
}

/**
 * Ridge geometry merged into a few stroke-opacity buckets.
 *
 * The hero print is masked and repainted on every frame of the scroll story.
 * Fifty six individual paths make that repaint expensive on a phone, while
 * three merged paths covering the same ink paint in a fraction of the time.
 * Individual paths are still available for anything that needs per-ridge
 * highlighting, which is why the worn base layer keeps them.
 */
export type RidgeBuckets = {
  /** Merged path data, faintest ink first. */
  paths: Array<{ d: string; ink: number }>;
  /** How many ridges each bucket contains, for the low detail fallback. */
  counts: number[];
};

export function ridgeBuckets(geometry: FingerprintGeometry, bucketCount = 3): RidgeBuckets {
  const buckets: Array<{ d: string[]; ink: number[] }> = Array.from(
    { length: bucketCount },
    () => ({ d: [], ink: [] }),
  );
  for (const ridge of geometry.ridges) {
    const index = Math.min(bucketCount - 1, Math.floor(ridge.ink * bucketCount));
    buckets[index].d.push(ridge.d);
    buckets[index].ink.push(ridge.ink);
  }
  return {
    paths: buckets.map((bucket) => ({
      d: bucket.d.join(" "),
      ink: bucket.ink.length
        ? bucket.ink.reduce((total, value) => total + value, 0) / bucket.ink.length
        : 0.5,
    })),
    counts: buckets.map((bucket) => bucket.d.length),
  };
}

let cached: FingerprintGeometry | null = null;

/** Memoised default print so the hero and previews share one geometry. */
export function getFingerprint() {
  if (!cached) cached = buildFingerprint();
  return cached;
}
