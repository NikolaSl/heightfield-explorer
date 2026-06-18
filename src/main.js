import { presets } from "./presets.js";
import { createRenderer } from "./renderer.js";
import { colorFromHeight, recolorByHeight } from "./palette.js";
import { normalizeMap, invertMap, smoothMap, terraceMap } from "./postprocess.js";

const DEFAULT_MAP_W = 512;
const DEFAULT_MAP_H = 512;

let MAP_W = DEFAULT_MAP_W;
let MAP_H = DEFAULT_MAP_H;

let heightMap = new Uint8Array(MAP_W * MAP_H);
let colorMap = new Uint32Array(MAP_W * MAP_H);

const canvas = document.getElementById("view");
let renderer = createRenderer(canvas, MAP_W, MAP_H, heightMap, colorMap);

const camera = {
  x: MAP_W / 2,
  y: MAP_H / 2,
  z: 145,
  angle: 0,
  pitch: 0,
  fov: Math.PI * 70 / 180,
  horizon: canvas.height * 0.48,
  heightScale: 220,
  maxDistance: 800,
  speed: 140
};

const keys = {};
let dragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

const fpsEl = document.getElementById("fps");
const mapInfoEl = document.getElementById("mapInfo");
const presetEl = document.getElementById("preset");
const generatorCodeEl = document.getElementById("generatorCode");
const generatorErrorEl = document.getElementById("generatorError");

function setMaps(newHeightMap, newColorMap, width = MAP_W, height = MAP_H) {
  MAP_W = width;
  MAP_H = height;
  heightMap = newHeightMap;
  colorMap = newColorMap;
  renderer.setMaps(MAP_W, MAP_H, heightMap, colorMap);
  mapInfoEl.textContent = `Map: ${MAP_W}×${MAP_H}`;
}

function resetCamera() {
  camera.x = MAP_W / 2;
  camera.y = MAP_H / 2;
  camera.z = 145;
  camera.angle = 0;
  camera.pitch = 0;
}

function setupPresets() {
  for (const preset of presets) {
    const option = document.createElement("option");
    option.value = preset.name;
    option.textContent = preset.name;
    presetEl.appendChild(option);
  }

  presetEl.addEventListener("change", () => {
    const preset = presets.find(p => p.name === presetEl.value);
    generatorCodeEl.value = preset.code.trim();
  });

  presetEl.value = presets[0].name;
  generatorCodeEl.value = presets[0].code.trim();
}

let generatorWorker = null;

function runGenerator() {
  const code = generatorCodeEl.value;
  const seed = Number(document.getElementById("seed").value) || 1;

  generatorErrorEl.textContent = "Generating...";

  if (generatorWorker) {
    generatorWorker.terminate();
  }

  generatorWorker = new Worker("src/generator-worker.js", { type: "module" });

  const timeout = setTimeout(() => {
    if (generatorWorker) {
      generatorWorker.terminate();
      generatorWorker = null;
    }
    generatorErrorEl.textContent = "Generator timeout. Check for infinite loops or very heavy code.";
  }, 5000);

  generatorWorker.onmessage = (e) => {
    clearTimeout(timeout);

    if (e.data.error) {
      generatorErrorEl.textContent = e.data.error;
      generatorWorker.terminate();
      generatorWorker = null;
      return;
    }

    const newHeightMap = new Uint8Array(e.data.heightMap);
    const newColorMap = new Uint32Array(e.data.colorMap);

    setMaps(newHeightMap, newColorMap, e.data.width, e.data.height);
    resetCamera();

    generatorErrorEl.textContent = "";
    generatorWorker.terminate();
    generatorWorker = null;
  };

  generatorWorker.onerror = (e) => {
    clearTimeout(timeout);
    generatorErrorEl.textContent = `Worker error: ${e.message}`;
    generatorWorker?.terminate();
    generatorWorker = null;
  };

  generatorWorker.postMessage({
    code,
    width: MAP_W,
    height: MAP_H,
    seed,
    time: performance.now() / 1000
  });
}

async function loadImageAsData(file, width, height) {
  const bitmap = await createImageBitmap(file);
  const tmp = document.createElement("canvas");
  tmp.width = width;
  tmp.height = height;
  const tctx = tmp.getContext("2d", { willReadFrequently: true });
  tctx.drawImage(bitmap, 0, 0, width, height);
  return tctx.getImageData(0, 0, width, height).data;
}

async function loadHeightImage(file) {
  const data = await loadImageAsData(file, MAP_W, MAP_H);
  const hm = new Uint8Array(MAP_W * MAP_H);
  const cm = new Uint32Array(MAP_W * MAP_H);

  for (let i = 0; i < hm.length; i++) {
    const r = data[i * 4 + 0];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const h = (0.299 * r + 0.587 * g + 0.114 * b) | 0;
    hm[i] = h;
    cm[i] = colorFromHeight(h);
  }

  setMaps(hm, cm);
}

async function loadColorImage(file) {
  const data = await loadImageAsData(file, MAP_W, MAP_H);
  const cm = new Uint32Array(MAP_W * MAP_H);

  for (let i = 0; i < cm.length; i++) {
    const r = data[i * 4 + 0];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    cm[i] = (r << 16) | (g << 8) | b;
  }

  colorMap = cm;
  renderer.setMaps(MAP_W, MAP_H, heightMap, colorMap);
}

function exportScreenshot() {
  const link = document.createElement("a");
  link.download = "heightfield-screenshot.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function exportHeightmap() {
  const tmp = document.createElement("canvas");
  tmp.width = MAP_W;
  tmp.height = MAP_H;
  const tctx = tmp.getContext("2d");
  const img = tctx.createImageData(MAP_W, MAP_H);

  for (let i = 0; i < heightMap.length; i++) {
    const h = heightMap[i];
    img.data[i * 4 + 0] = h;
    img.data[i * 4 + 1] = h;
    img.data[i * 4 + 2] = h;
    img.data[i * 4 + 3] = 255;
  }

  tctx.putImageData(img, 0, 0);

  const link = document.createElement("a");
  link.download = "heightmap.png";
  link.href = tmp.toDataURL("image/png");
  link.click();
}

function setupUi() {
  document.getElementById("runGenerator").addEventListener("click", runGenerator);

  document.getElementById("copyPreset").addEventListener("click", async () => {
    await navigator.clipboard.writeText(generatorCodeEl.value);
  });

  document.getElementById("randomSeed").addEventListener("click", () => {
    document.getElementById("seed").value = Math.floor(Math.random() * 1_000_000);
  });

  document.getElementById("heightFile").addEventListener("change", e => {
    const file = e.target.files[0];
    if (file) loadHeightImage(file);
  });

  document.getElementById("colorFile").addEventListener("change", e => {
    const file = e.target.files[0];
    if (file) loadColorImage(file);
  });

  document.getElementById("clearFileFields").addEventListener("click", () => {
    document.getElementById("heightFile").value = "";
    document.getElementById("colorFile").value = "";
  });

  document.getElementById("exportScreenshot").addEventListener("click", exportScreenshot);
  document.getElementById("exportHeightmap").addEventListener("click", exportHeightmap);
  document.getElementById("resetCamera").addEventListener("click", resetCamera);

  document.getElementById("normalizeMap").addEventListener("click", () => {
    normalizeMap(heightMap);
    recolorByHeight(heightMap, colorMap);
  });

  document.getElementById("invertMap").addEventListener("click", () => {
    invertMap(heightMap);
    recolorByHeight(heightMap, colorMap);
  });

  document.getElementById("smoothMap").addEventListener("click", () => {
    heightMap = smoothMap(heightMap, MAP_W, MAP_H);
    recolorByHeight(heightMap, colorMap);
    renderer.setMaps(MAP_W, MAP_H, heightMap, colorMap);
  });

  document.getElementById("terraceMap").addEventListener("click", () => {
    terraceMap(heightMap, 10);
    recolorByHeight(heightMap, colorMap);
  });

  document.getElementById("recolorMap").addEventListener("click", () => {
    recolorByHeight(heightMap, colorMap);
  });

  document.getElementById("resolution").addEventListener("change", e => {
    const [w, h] = e.target.value.split("x").map(Number);
    canvas.width = w;
    canvas.height = h;
    camera.horizon = h * 0.48;
    renderer = createRenderer(canvas, MAP_W, MAP_H, heightMap, colorMap);
  });
}

function setupInput() {
  window.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;
  });

  window.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
  });

  canvas.addEventListener("mousedown", e => {
    dragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });

  window.addEventListener("mouseup", () => dragging = false);

  window.addEventListener("mousemove", e => {
    if (!dragging) return;

    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;

    camera.angle += dx * 0.005;
    camera.pitch = clampPitch(camera.pitch + dy * 0.005);

    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });

  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    camera.z += e.deltaY * 0.12;
  }, { passive: false });
}

function clampPitch(value) {
  const limit = Math.PI * 0.45;
  return Math.max(-limit, Math.min(limit, value));
}

function updateCamera(dt) {
  camera.heightScale = Number(document.getElementById("heightScale").value);
  camera.maxDistance = Number(document.getElementById("drawDistance").value);
  camera.fov = Math.PI * Number(document.getElementById("fov").value) / 180;
  camera.speed = Number(document.getElementById("speed").value);

  const moveSpeed = camera.speed * dt;
  const turnSpeed = 1.9 * dt;
  const liftSpeed = 110 * dt;
  const pitchSpeed = 1.2 * dt;

  if (keys["a"]) camera.angle -= turnSpeed;
  if (keys["d"]) camera.angle += turnSpeed;
  if (keys["q"]) camera.pitch = clampPitch(camera.pitch + pitchSpeed);
  if (keys["e"]) camera.pitch = clampPitch(camera.pitch - pitchSpeed);

  const forwardX = Math.cos(camera.angle);
  const forwardY = Math.sin(camera.angle);

  if (keys["w"]) {
    camera.x += forwardX * moveSpeed;
    camera.y += forwardY * moveSpeed;
  }

  if (keys["s"]) {
    camera.x -= forwardX * moveSpeed;
    camera.y -= forwardY * moveSpeed;
  }

  if (keys["z"]) camera.z += liftSpeed;
  if (keys["x"]) camera.z -= liftSpeed;

  if (keys["arrowup"]) camera.pitch = clampPitch(camera.pitch + pitchSpeed);
  if (keys["arrowdown"]) camera.pitch = clampPitch(camera.pitch - pitchSpeed);

  if (document.getElementById("followTerrain").checked) {
    const ground = renderer.sampleHeight(camera.x | 0, camera.y | 0);
    camera.z = ground + Number(document.getElementById("clearance").value);
  }
}

let last = performance.now();
let fpsAcc = 0;
let fpsCount = 0;
let fpsTime = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  updateCamera(dt);
  renderer.render(camera);

  fpsAcc += 1 / Math.max(0.0001, dt);
  fpsCount++;
  fpsTime += dt;

  if (fpsTime > 0.5) {
    fpsEl.textContent = `FPS: ${(fpsAcc / fpsCount).toFixed(0)}`;
    fpsAcc = 0;
    fpsCount = 0;
    fpsTime = 0;
  }

  requestAnimationFrame(loop);
}

setupPresets();
setupUi();
setupInput();
runGenerator();
requestAnimationFrame(loop);
