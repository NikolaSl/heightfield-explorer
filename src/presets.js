export const presets = [
  {
    name: "Mountains",
    code: `
const n1 = fbm(nx * 3.0, ny * 3.0, 6);
const n2 = ridge(nx * 7.0, ny * 7.0, 5);
const heightValue = 55 + 175 * (0.42 * n1 + 0.58 * n2);
return heightValue;
`
  },
  {
    name: "Island",
    code: `
const d = Math.sqrt(nx * nx + ny * ny);
const mask = clamp(1.05 - d, 0, 1);
const terrain = fbm(nx * 4, ny * 4, 6);
const mountains = ridge(nx * 8, ny * 8, 5);
return 255 * mask * mask * (0.45 * terrain + 0.55 * mountains);
`
  },
  {
    name: "Mars Craters",
    code: `
let heightValue = 115 + 42 * fbm(nx * 4, ny * 4, 5);

for (let i = 0; i < 22; i++) {
  const cx = noise(i * 13.1, 7.7) * 2 - 1;
  const cy = noise(i * 5.3, 19.9) * 2 - 1;
  const r = 0.035 + noise(i * 2.2, 4.4) * 0.14;

  const dx = nx - cx;
  const dy = ny - cy;
  const d = Math.sqrt(dx * dx + dy * dy);

  if (d < r) {
    const q = d / r;
    heightValue -= 58 * (1 - q);
    heightValue += 28 * Math.exp(-Math.pow((q - 1) * 5, 2));
  }
}

return {
  height: clamp(heightValue, 0, 255),
  color: [150 + heightValue * 0.20, 70 + heightValue * 0.14, 40 + heightValue * 0.08]
};
`
  },
  {
    name: "Dunes",
    code: `
const waves =
  Math.sin(nx * 26 + fbm(nx * 2, ny * 2, 4) * 4) * 0.5 + 0.5;

const detail = fbm(nx * 13, ny * 13, 3);
const heightValue = 75 + 105 * (0.78 * waves + 0.22 * detail);

return {
  height: heightValue,
  color: [185 + heightValue * 0.14, 145 + heightValue * 0.10, 75]
};
`
  },
  {
    name: "Ripples",
    code: `
const heightValue =
  125
  + 24 * Math.sin(nx * 32 + time * 2.0)
  + 16 * Math.sin(ny * 42 + time * 1.4)
  + 9 * Math.sin((nx + ny) * 58 + time * 2.7);

return {
  height: heightValue,
  color: [20, 82 + heightValue * 0.22, 135 + heightValue * 0.28]
};
`
  },
  {
    name: "Radial Math Surface",
    code: `
const r = Math.sqrt(nx * nx + ny * ny) + 0.0001;
return 130 + 85 * Math.sin(24 * r) / (1 + 7 * r);
`
  },
  {
    name: "Mandelbrot Heightfield",
    code: `
let zx = 0;
let zy = 0;

const cx = nx * 2.2 - 0.55;
const cy = ny * 1.8;

let iter = 0;
const maxIter = 70;

while (zx * zx + zy * zy < 4 && iter < maxIter) {
  const xt = zx * zx - zy * zy + cx;
  zy = 2 * zx * zy + cy;
  zx = xt;
  iter++;
}

return 255 * iter / maxIter;
`
  }
];
