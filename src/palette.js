export function colorFromHeight(h) {
  if (h < 70) return 0x153d66;
  if (h < 86) return 0x2e6d9c;
  if (h < 98) return 0xc2b280;
  if (h < 150) return 0x2f7d32;
  if (h < 205) return 0x75634f;
  if (h < 232) return 0x9a9a9a;
  return 0xffffff;
}

export function recolorByHeight(heightMap, colorMap) {
  for (let i = 0; i < heightMap.length; i++) {
    colorMap[i] = colorFromHeight(heightMap[i]);
  }
}
