export function normalizeMap(heightMap) {
  let min = 255;
  let max = 0;

  for (const h of heightMap) {
    if (h < min) min = h;
    if (h > max) max = h;
  }

  const range = Math.max(1, max - min);

  for (let i = 0; i < heightMap.length; i++) {
    heightMap[i] = ((heightMap[i] - min) * 255 / range) | 0;
  }
}

export function invertMap(heightMap) {
  for (let i = 0; i < heightMap.length; i++) {
    heightMap[i] = 255 - heightMap[i];
  }
}

export function terraceMap(heightMap, levels = 10) {
  for (let i = 0; i < heightMap.length; i++) {
    const h = heightMap[i] / 255;
    const t = Math.floor(h * levels) / levels;
    heightMap[i] = (t * 255) | 0;
  }
}

export function smoothMap(src, width, height) {
  const dst = new Uint8Array(src.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;

      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const xx = x + ox;
          const yy = y + oy;

          if (xx >= 0 && xx < width && yy >= 0 && yy < height) {
            sum += src[yy * width + xx];
            count++;
          }
        }
      }

      dst[y * width + x] = (sum / count) | 0;
    }
  }

  return dst;
}
