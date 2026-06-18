# HeightField Explorer

**HeightField Explorer** is a browser-only VoxelSpace-style terrain viewer and procedural heightmap laboratory.

It renders a surface from a 2D height matrix:

```text
height(x, y) -> elevation
color(x, y)  -> terrain color
```

The result looks like a retro 1990s software-rendered 3D terrain engine: you can fly over generated mountains, islands, dunes, crater fields, mathematical surfaces, Mandelbrot-derived heightfields, or your own grayscale heightmap image.

The project is intentionally simple:

- no backend
- no build system
- no npm dependencies
- no WebGL requirement
- pure HTML, CSS, JavaScript, Canvas 2D and Web Worker

---

## Why this exists

The renderer is inspired by the classic **VoxelSpace / heightmap ray casting** technique used in old terrain engines such as the Comanche-era terrain renderers.

This is not full ray tracing and not polygon mesh rendering. It is a specialized **2.5D heightfield renderer**. Every `(x, y)` coordinate has exactly one height value. That limitation makes the algorithm compact, fast and educational.

It is useful for:

- retro terrain rendering experiments
- procedural terrain generation
- mathematical surface visualization
- grayscale image to pseudo-3D relief preview
- DEM/elevation-data exploration
- CNC relief preview experiments
- teaching projection, ray casting and heightmaps
- low-level software rendering experiments

---

## Features

### Terrain rendering

- VoxelSpace-style software renderer
- Canvas 2D framebuffer
- distance shading / fog-like fading
- configurable draw distance
- configurable FOV
- configurable vertical height scale
- selectable render resolution

### Camera controls

- `W` / `S` — move forward / backward
- `A` / `D` — turn left / right
- `Z` / `X` — move camera up / down
- `Q` / `E` — tilt view up / down
- `Arrow Up` / `Arrow Down` — tilt view up / down
- mouse drag — look left/right and adjust pitch
- mouse wheel — change camera height
- optional **Follow terrain** mode

### Procedural generation

Built-in presets:

- Mountains
- Island
- Mars Craters
- Dunes
- Ripples / water-like waves
- Radial mathematical surface
- Mandelbrot heightfield

### Custom JavaScript generator

The user can write a small JavaScript function body in the editor.

The generator runs once per heightmap cell and returns either:

```js
return height;
```

or:

```js
return {
  height: 123,
  color: [r, g, b]
};
```

Height is clamped to `0..255`.

### File support

- load grayscale heightmap image
- load color map image
- export current heightmap as PNG
- export current view as PNG screenshot

### Post-processing

- normalize
- invert
- smooth
- terrace
- recolor from height

---

## How to run

Because the app uses ES modules and a Web Worker, it is best to serve it from a small local static server.

### Option 1: Python

From the project directory:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

On Windows with Python installed:

```powershell
py -m http.server 8000
```

### Option 2: VS Code

Use the **Live Server** extension and open `index.html`.

### Option 3: Any static server

Any static file server works. There is no backend API.

---

## Project structure

```text
heightfield-explorer/
  index.html
  style.css
  README.md
  src/
    main.js
    renderer.js
    generator-worker.js
    presets.js
    palette.js
    postprocess.js
```

---

## The rendering algorithm

The renderer treats the world as a heightfield. It does not render triangles.

For increasing distances from the camera, it samples a horizontal slice through the visible terrain. For every screen column it projects the sampled terrain height onto the screen.

The simplified projection is:

```text
screenY = horizon + pitch - ((terrainHeight - cameraZ) * heightScale) / distance
```

For every screen column, the renderer keeps a `yBuffer` containing the highest already-drawn terrain pixel. If a newly projected terrain point appears above the current buffer, the renderer draws a vertical line from the new projected point down to the old buffer value.

That is the main visibility trick.

Pseudo-code:

```js
for distance from near to far:
  compute left and right map coordinates for this distance slice

  for each screen column:
    sample heightmap
    project height to screenY

    if screenY < yBuffer[column]:
      draw vertical line from screenY to yBuffer[column]
      yBuffer[column] = screenY
```

This works because heightfields have only one height per `(x, y)` location. Nearer terrain naturally hides farther terrain by filling the visible column.

---

## Custom generator API

The editor contains a JavaScript function body. The following variables are available:

```js
x, y       // integer map coordinates
u, v       // normalized coordinates from 0 to 1
nx, ny     // normalized coordinates from -1 to 1
w          // map width shorthand
width      // map width
height     // map height
mapWidth   // map width alias
mapHeight  // map height alias
seed       // numeric seed from the UI
time       // current time in seconds when generation starts
```

Available helper functions:

```js
clamp(value, min, max)
lerp(a, b, t)
smoothstep(t)
noise(x, y)                 // value noise, returns 0..1
fbm(x, y, octaves = 5)      // fractal Brownian motion, returns 0..1
ridge(x, y, octaves = 5)    // ridged noise, returns 0..1
```

### Return format

Return just a height:

```js
return 120 + 80 * fbm(nx * 4, ny * 4);
```

Or return height plus RGB color:

```js
const heightValue = 120 + 80 * ridge(nx * 6, ny * 6);

return {
  height: heightValue,
  color: [100 + heightValue * 0.2, 80 + heightValue * 0.1, 60]
};
```

---

## Example generators

### Mountains

```js
const n1 = fbm(nx * 3.0, ny * 3.0, 6);
const n2 = ridge(nx * 7.0, ny * 7.0, 5);
const heightValue = 55 + 175 * (0.42 * n1 + 0.58 * n2);
return heightValue;
```

### Island

```js
const d = Math.sqrt(nx * nx + ny * ny);
const mask = clamp(1.05 - d, 0, 1);
const terrain = fbm(nx * 4, ny * 4, 6);
const mountains = ridge(nx * 8, ny * 8, 5);

return 255 * mask * mask * (0.45 * terrain + 0.55 * mountains);
```

### Craters

```js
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
```

### Mandelbrot heightfield

```js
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
```

---

## Loading images

### Heightmap image

Use a grayscale image where:

```text
black = low
white = high
```

The app converts RGB to luminance:

```text
height = 0.299R + 0.587G + 0.114B
```

### Colormap image

The colormap image provides the terrain color for each map cell.

For best results, use the same aspect ratio as the heightmap. The current implementation resizes loaded images to the internal map resolution.

---

## Limitations

This renderer is designed for heightfields. It cannot directly represent:

- caves
- bridges
- overhangs
- buildings with interiors
- multiple objects stacked above the same `(x, y)` coordinate

For those cases, a mesh renderer or full 3D engine is more appropriate.

The custom generator executes user-provided JavaScript in a Web Worker. The worker can be terminated on timeout, but this is not a strong security sandbox. For a public multi-user hosted service, additional hardening would be needed.

---

## Ideas for future versions

### DEM / GIS import

- GeoTIFF support
- SRTM import
- GPX route overlay
- terrain profile between two points
- line-of-sight check

### Radio and navigation tools

- antenna height overlay
- Fresnel zone approximation
- point-to-point visibility
- terrain obstruction visualization

### CNC / relief preview

- invert heightmap
- scale relief in millimeters
- export STL
- export OBJ
- export grayscale CNC depth map

### Better procedural terrain

- hydraulic erosion
- thermal erosion
- river generation
- biome maps
- slope-based coloring
- normal-based shading

### Better editor

- syntax highlighting
- error line reporting
- generator presets as JSON
- save/load project files
- shareable URL encoded presets

---

## License

MIT License. See [LICENSE](LICENSE).
