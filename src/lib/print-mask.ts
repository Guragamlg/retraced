"use client";

import type { GrayImage } from "@/lib/imaging";

/**
 * Turns a greyscale capture into an alpha mask.
 *
 * The mask is what lets the print take the accent colour of whichever theme is
 * active: the ink becomes the alpha channel, and CSS paints the colour through
 * it. Building it once per capture keeps the reveal cheap, because the frame
 * only ever clips a bitmap that the compositor already has.
 */
export function greyToMaskUrl(gray: GrayImage, maxWidth = 360): string {
  const scale = Math.min(1, maxWidth / Math.max(gray.width, gray.height));
  const width = Math.max(1, Math.round(gray.width * scale));
  const height = Math.max(1, Math.round(gray.height * scale));

  // A capture can arrive inverted (light ridges on a dark bed), which would
  // otherwise produce a mask of empty space. The mean decides the polarity.
  let sum = 0;
  for (let i = 0; i < gray.data.length; i += 1) sum += gray.data[i];
  const mean = sum / gray.data.length;
  const inverted = mean < 96;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const sx = gray.width / width;
  const sy = gray.height / height;

  // Resample once, then thicken. Sampled ridge lines and optical frames both
  // arrive a pixel or two thin at display size, so a 3 by 3 maximum pass gives
  // the ink enough body to read on a phone without turning it into a smear.
  const ink = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const row = Math.min(gray.height - 1, Math.floor(y * sy)) * gray.width;
    const out = y * width;
    for (let x = 0; x < width; x += 1) {
      const value = gray.data[row + Math.min(gray.width - 1, Math.floor(x * sx))];
      ink[out + x] = inverted ? value : 255 - value;
    }
  }

  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let peak = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const value = ink[yy * width + xx];
          if (value > peak) peak = value;
        }
      }
      const p = (y * width + x) * 4;
      image.data[p] = 255;
      image.data[p + 1] = 255;
      image.data[p + 2] = 255;
      // A gentle floor keeps dry paper from turning into a grey wash.
      image.data[p + 3] = peak < 24 ? 0 : Math.min(255, (peak - 24) * 1.24);
    }
  }

  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}
