function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function hash2(x, y, seed) {
  let n = (x | 0) * 374761393 + (y | 0) * 668265263 + (seed | 0) * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function noise2(x, y, seed = 1) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);

  const xf = x - xi;
  const yf = y - yi;

  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);

  const u = smoothstep(xf);
  const v = smoothstep(yf);

  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

function fbm2(x, y, seed = 1, octaves = 5) {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * noise2(x * frequency, y * frequency, seed + i * 101);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }

  return value / norm;
}

function ridge2(x, y, seed = 1, octaves = 5) {
  const n = fbm2(x, y, seed, octaves);
  return 1 - Math.abs(2 * n - 1);
}

function colorFromHeight(h) {
  if (h < 70) return 0x153d66;
  if (h < 86) return 0x2e6d9c;
  if (h < 98) return 0xc2b280;
  if (h < 150) return 0x2f7d32;
  if (h < 205) return 0x75634f;
  if (h < 232) return 0x9a9a9a;
  return 0xffffff;
}

self.onmessage = function (e) {
  const { code, width, height, seed, time } = e.data;

  const heightMap = new Uint8Array(width * height);
  const colorMap = new Uint32Array(width * height);

  let userFunction;

  try {
    // Put generator variables in a scope object instead of function parameters.
    // Do not define short aliases such as `h`: presets and user code often use
    // them as local height variables, and aliases can collide with declarations.
    userFunction = new Function("scope", `with (scope) {\n${code}\n}`);
  } catch (err) {
    self.postMessage({ error: "Syntax error: " + err.message });
    return;
  }

  try {
    const scope = {
      x: 0,
      y: 0,
      u: 0,
      v: 0,
      nx: 0,
      ny: 0,
      w: width,
      width,
      height,
      mapWidth: width,
      mapHeight: height,
      seed,
      time,
      Math,
      clamp,
      lerp,
      smoothstep,
      noise: (a, b) => noise2(a, b, seed),
      fbm: (a, b, octaves = 5) => fbm2(a, b, seed, octaves),
      ridge: (a, b, octaves = 5) => ridge2(a, b, seed, octaves)
    };

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const u = x / Math.max(1, width - 1);
        const v = y / Math.max(1, height - 1);
        const nx = u * 2 - 1;
        const ny = v * 2 - 1;

        scope.x = x;
        scope.y = y;
        scope.u = u;
        scope.v = v;
        scope.nx = nx;
        scope.ny = ny;

        const result = userFunction(scope);

        let hValue = 0;
        let color = null;

        if (typeof result === "number") {
          hValue = result;
        } else if (result && typeof result === "object") {
          hValue = result.height ?? 0;
          color = result.color ?? null;
        }

        hValue = clamp(hValue, 0, 255);
        heightMap[i] = hValue | 0;

        if (Array.isArray(color)) {
          const r = clamp(color[0] | 0, 0, 255);
          const g = clamp(color[1] | 0, 0, 255);
          const b = clamp(color[2] | 0, 0, 255);
          colorMap[i] = (r << 16) | (g << 8) | b;
        } else {
          colorMap[i] = colorFromHeight(hValue);
        }
      }
    }

    self.postMessage(
      {
        width,
        height,
        heightMap,
        colorMap
      },
      [heightMap.buffer, colorMap.buffer]
    );
  } catch (err) {
    self.postMessage({ error: "Runtime error: " + err.message });
  }
};
