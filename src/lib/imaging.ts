/**
 * Image handling for the verification pipeline.
 *
 * Everything here runs on the main thread against an OffscreenCanvas where it
 * is available, with a plain canvas fallback. No pixel ever leaves the tab.
 */

export type GrayImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

export type LoadedImage = {
  name: string;
  width: number;
  height: number;
  bitmap: ImageBitmap | HTMLCanvasElement | HTMLImageElement;
  gray: GrayImage;
  objectUrl: string | null;
};

const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/bmp"];

export function isAcceptedImage(file: File) {
  if (ACCEPTED.includes(file.type)) return true;
  return /\.(png|jpe?g|webp|bmp)$/i.test(file.name);
}

function createCanvas(width: number, height: number) {
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(width, height);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function contextOf(canvas: OffscreenCanvas | HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) throw new Error("Canvas 2D context unavailable in this browser.");
  return ctx;
}

/** Rec. 709 luma, single channel 0..255. */
export function toGrayscale(
  source: ImageBitmap | HTMLCanvasElement | HTMLImageElement,
  maxEdge = 768,
): GrayImage {
  const srcWidth = "width" in source ? source.width : 0;
  const srcHeight = "height" in source ? source.height : 0;
  if (!srcWidth || !srcHeight) throw new Error("Image has no readable dimensions.");

  const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = createCanvas(width, height);
  const ctx = contextOf(canvas);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source as CanvasImageSource, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);

  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    gray[p] = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722 + 0.5) | 0;
  }
  return { width, height, data: gray };
}

/** Bilinear resample of a single channel image. */
export function resizeGray(source: GrayImage, width: number, height: number): GrayImage {
  if (source.width === width && source.height === height) {
    return { width, height, data: new Uint8ClampedArray(source.data) };
  }
  const out = new Uint8ClampedArray(width * height);
  const xRatio = source.width / width;
  const yRatio = source.height / height;

  for (let y = 0; y < height; y += 1) {
    const sy = (y + 0.5) * yRatio - 0.5;
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(source.height - 1, y0 + 1);
    const wy = Math.max(0, Math.min(1, sy - y0));

    for (let x = 0; x < width; x += 1) {
      const sx = (x + 0.5) * xRatio - 0.5;
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(source.width - 1, x0 + 1);
      const wx = Math.max(0, Math.min(1, sx - x0));

      const top = source.data[y0 * source.width + x0] * (1 - wx) + source.data[y0 * source.width + x1] * wx;
      const bottom =
        source.data[y1 * source.width + x0] * (1 - wx) + source.data[y1 * source.width + x1] * wx;
      out[y * width + x] = (top * (1 - wy) + bottom * wy + 0.5) | 0;
    }
  }
  return { width, height, data: out };
}

/**
 * CLAHE, Contrast Limited Adaptive Histogram Equalisation.
 *
 * Grid tiles (8 x 8 by default) each get a clipped histogram, then the tile
 * mapping functions are blended bilinearly so tile seams never appear. This is
 * the step that recovers dry, aged or manual-labour-worn ridge structure.
 */
export function applyCLAHE(
  source: GrayImage,
  clipLimit = 2.0,
  tiles = 8,
): { image: GrayImage; tiles: number; clipLimit: number } {
  const { width, height, data } = source;
  const out = new Uint8ClampedArray(width * height);
  const tileW = Math.ceil(width / tiles);
  const tileH = Math.ceil(height / tiles);
  const bins = 256;

  // One lookup table per tile.
  const maps: Uint8Array[] = [];
  const tilePixels = tileW * tileH;

  for (let ty = 0; ty < tiles; ty += 1) {
    for (let tx = 0; tx < tiles; tx += 1) {
      const histogram = new Uint32Array(bins);
      const x0 = tx * tileW;
      const y0 = ty * tileH;
      const x1 = Math.min(width, x0 + tileW);
      const y1 = Math.min(height, y0 + tileH);
      let count = 0;

      for (let y = y0; y < y1; y += 1) {
        const row = y * width;
        for (let x = x0; x < x1; x += 1) {
          histogram[data[row + x]] += 1;
          count += 1;
        }
      }

      // Clip and redistribute the excess evenly, the classic CLAHE rule.
      const limit = Math.max(1, Math.floor((clipLimit * count) / bins));
      let excess = 0;
      for (let i = 0; i < bins; i += 1) {
        if (histogram[i] > limit) {
          excess += histogram[i] - limit;
          histogram[i] = limit;
        }
      }
      const share = Math.floor(excess / bins);
      for (let i = 0; i < bins; i += 1) histogram[i] += share;

      const map = new Uint8Array(bins);
      let cumulative = 0;
      const denominator = Math.max(1, count - (excess % bins));
      for (let i = 0; i < bins; i += 1) {
        cumulative += histogram[i];
        map[i] = Math.min(255, Math.round((cumulative / denominator) * 255));
      }
      maps.push(map);
      void tilePixels;
    }
  }

  // Bilinear blend of the four nearest tile maps.
  const mapAt = (tx: number, ty: number) => {
    const cx = Math.min(tiles - 1, Math.max(0, tx));
    const cy = Math.min(tiles - 1, Math.max(0, ty));
    return maps[cy * tiles + cx];
  };

  for (let y = 0; y < height; y += 1) {
    const fy = (y - tileH / 2) / tileH;
    const ty0 = Math.floor(fy);
    const wy = fy - ty0;
    for (let x = 0; x < width; x += 1) {
      const fx = (x - tileW / 2) / tileW;
      const tx0 = Math.floor(fx);
      const wx = fx - tx0;
      const value = data[y * width + x];

      const top = mapAt(tx0, ty0)[value];
      const topRight = mapAt(tx0 + 1, ty0)[value];
      const bottom = mapAt(tx0, ty0 + 1)[value];
      const bottomRight = mapAt(tx0 + 1, ty0 + 1)[value];

      const upper = top + (topRight - top) * wx;
      const lower = bottom + (bottomRight - bottom) * wx;
      out[y * width + x] = (upper + (lower - upper) * wy + 0.5) | 0;
    }
  }

  return { image: { width, height, data: out }, tiles, clipLimit };
}

/** Renders a single channel image into a canvas, scaled to fit. */
export function grayToCanvas(gray: GrayImage, targetWidth: number, targetHeight: number) {
  const canvas = createCanvas(targetWidth, targetHeight);
  const ctx = contextOf(canvas);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const buffer = new Uint8ClampedArray(gray.width * gray.height * 4);
  for (let i = 0, p = 0; i < gray.data.length; i += 1, p += 4) {
    const v = gray.data[i];
    buffer[p] = v;
    buffer[p + 1] = v;
    buffer[p + 2] = v;
    buffer[p + 3] = 255;
  }
  if (typeof ImageData !== "undefined") {
    const imageData = new ImageData(buffer, gray.width, gray.height);
    const staging = createCanvas(gray.width, gray.height);
    contextOf(staging).putImageData(imageData, 0, 0);
    ctx.drawImage(staging as CanvasImageSource, 0, 0, targetWidth, targetHeight);
  }
  return canvas;
}

export async function loadImageFile(file: File | Blob, name = "capture"): Promise<LoadedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    let source: CanvasImageSource & { width: number; height: number };
    if (typeof createImageBitmap === "function") {
      source = await createImageBitmap(file);
    } else {
      const image = document.createElement("img");
      image.src = objectUrl;
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("That image could not be decoded."));
      });
      source = image;
    }
    const gray = toGrayscale(source);
    return {
      name,
      width: source.width,
      height: source.height,
      bitmap: source as ImageBitmap | HTMLCanvasElement | HTMLImageElement,
      gray,
      objectUrl,
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

export async function loadImageFromUrl(url: string, name: string): Promise<LoadedImage> {
  const response = await fetch(url, { cache: "force-cache" });
  if (!response.ok) throw new Error(`Sample could not be fetched (${response.status}).`);
  const blob = await response.blob();
  return loadImageFile(blob, name);
}

/**
 * Builds the model tensor exactly as trained: grayscale replicated across
 * three channels, divided by 255, laid out NHWC. Normalisation and softmax are
 * baked into the ONNX graph, so nothing is added here.
 */
export function toNHWC(gray: GrayImage, size: number) {
  const resized = resizeGray(gray, size, size);
  const tensor = new Float32Array(size * size * 3);
  for (let i = 0, p = 0; i < resized.data.length; i += 1, p += 3) {
    const value = resized.data[i] / 255;
    tensor[p] = value;
    tensor[p + 1] = value;
    tensor[p + 2] = value;
  }
  return { tensor, preview: resized };
}

/** Fingertip crop: centred square, which is what the training sets used. */
export function centreCropSquare(gray: GrayImage): GrayImage {
  const side = Math.min(gray.width, gray.height);
  const x0 = Math.floor((gray.width - side) / 2);
  const y0 = Math.floor((gray.height - side) / 2);
  const out = new Uint8ClampedArray(side * side);
  for (let y = 0; y < side; y += 1) {
    const srcRow = (y + y0) * gray.width + x0;
    out.set(gray.data.subarray(srcRow, srcRow + side), y * side);
  }
  return { width: side, height: side, data: out };
}

export function imageStats(gray: GrayImage) {
  let sum = 0;
  let sumSq = 0;
  let min = 255;
  let max = 0;
  for (let i = 0; i < gray.data.length; i += 1) {
    const v = gray.data[i];
    sum += v;
    sumSq += v * v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const mean = sum / gray.data.length;
  const variance = Math.max(0, sumSq / gray.data.length - mean * mean);
  return { mean, stdDev: Math.sqrt(variance), min, max };
}

/** Contrast measurement used by the inclusion panel to prove CLAHE's effect. */
export function ridgeContrast(gray: GrayImage) {
  // Mean absolute Laplacian response, a cheap proxy for ridge sharpness.
  const { width, height, data } = gray;
  let total = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const laplacian =
        4 * data[i] - data[i - 1] - data[i + 1] - data[i - width] - data[i + width];
      total += Math.abs(laplacian);
      count += 1;
    }
  }
  return count ? total / count : 0;
}
