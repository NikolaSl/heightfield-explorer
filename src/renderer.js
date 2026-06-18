export function createRenderer(canvas, mapW, mapH, heightMap, colorMap) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let imageData = ctx.createImageData(canvas.width, canvas.height);
  let pixels = imageData.data;

  function setMaps(newMapW, newMapH, newHeightMap, newColorMap) {
    mapW = newMapW;
    mapH = newMapH;
    heightMap = newHeightMap;
    colorMap = newColorMap;
  }

  function mapIndex(x, y) {
    x = ((x % mapW) + mapW) % mapW;
    y = ((y % mapH) + mapH) % mapH;
    return y * mapW + x;
  }

  function sampleHeight(x, y) {
    return heightMap[mapIndex(x, y)];
  }

  function ensureImageData() {
    if (imageData.width !== canvas.width || imageData.height !== canvas.height) {
      imageData = ctx.createImageData(canvas.width, canvas.height);
      pixels = imageData.data;
    }
  }

  function clearSkyGround() {
    const W = canvas.width;
    const H = canvas.height;

    for (let y = 0; y < H; y++) {
      const t = y / H;
      const sky = y < H * 0.52;

      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;

        if (sky) {
          pixels[i + 0] = 80 + t * 60;
          pixels[i + 1] = 130 + t * 55;
          pixels[i + 2] = 190 + t * 40;
        } else {
          pixels[i + 0] = 22;
          pixels[i + 1] = 32;
          pixels[i + 2] = 28;
        }

        pixels[i + 3] = 255;
      }
    }
  }

  function drawVerticalLine(x, y1, y2, color, shade) {
    const W = canvas.width;
    const H = canvas.height;

    y1 = Math.max(0, y1 | 0);
    y2 = Math.min(H, y2 | 0);

    const r = Math.min(255, (((color >> 16) & 255) * shade) | 0);
    const g = Math.min(255, (((color >> 8) & 255) * shade) | 0);
    const b = Math.min(255, ((color & 255) * shade) | 0);

    for (let y = y1; y < y2; y++) {
      const i = (y * W + x) * 4;
      pixels[i + 0] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
      pixels[i + 3] = 255;
    }
  }

  function render(camera) {
    ensureImageData();

    const W = canvas.width;
    const H = canvas.height;

    clearSkyGround();

    const yBuffer = new Int32Array(W);
    yBuffer.fill(H);

    const sinA = Math.sin(camera.angle);
    const cosA = Math.cos(camera.angle);

    let dz = 1;

    for (let z = 1; z < camera.maxDistance; z += dz) {
      dz = 1 + z * 0.0025;

      const halfFovWidth = Math.tan(camera.fov * 0.5) * z;

      const centerX = camera.x + cosA * z;
      const centerY = camera.y + sinA * z;

      const leftX = centerX + Math.cos(camera.angle - Math.PI / 2) * halfFovWidth;
      const leftY = centerY + Math.sin(camera.angle - Math.PI / 2) * halfFovWidth;

      const rightX = centerX + Math.cos(camera.angle + Math.PI / 2) * halfFovWidth;
      const rightY = centerY + Math.sin(camera.angle + Math.PI / 2) * halfFovWidth;

      const stepX = (rightX - leftX) / W;
      const stepY = (rightY - leftY) / W;

      let mapX = leftX;
      let mapY = leftY;

      const fog = Math.max(0.23, 1.0 - z / camera.maxDistance);

      for (let x = 0; x < W; x++) {
        const mi = mapIndex(mapX | 0, mapY | 0);
        const terrainHeight = heightMap[mi];

        const pitchOffset = Math.tan(camera.pitch) * H;
        const screenY =
          camera.horizon +
          pitchOffset -
          ((terrainHeight - camera.z) * camera.heightScale) / z;

        if (screenY < yBuffer[x]) {
          drawVerticalLine(x, screenY, yBuffer[x], colorMap[mi], fog);
          yBuffer[x] = screenY | 0;

          if (yBuffer[x] <= 0) {
            // This column is already fully covered.
          }
        }

        mapX += stepX;
        mapY += stepY;
      }
    }

    ctx.putImageData(imageData, 0, 0);
  }

  return {
    render,
    setMaps,
    sampleHeight
  };
}
