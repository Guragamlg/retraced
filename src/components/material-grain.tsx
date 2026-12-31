"use client";

import * as React from "react";

/** One static 128px texture. It is generated once and never animated. */
export function MaterialGrain() {
  React.useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128; canvas.height = 128;
    const context = canvas.getContext("2d");
    if (!context) return;
    const image = context.createImageData(128, 128);
    let state = 0x6d2b79f5;
    for (let index = 0; index < 128 * 128; index += 1) {
      state = Math.imul(state ^ (state >>> 15), state | 1);
      const value = 112 + ((state >>> 24) % 32);
      const offset = index * 4;
      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
      image.data[offset + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    document.documentElement.style.setProperty("--grain-texture", `url("${canvas.toDataURL("image/png")}")`);
  }, []);
  return null;
}
