import { ASSET_PATH } from './config.js';

export const assets = {
  land: [],
  lake: [],
  rover: null,
  loaded: false
};

function createFallbackTile(type, index) {
  // Match 512x512 source geometry: square canvas with centered 2:1 rhombus
  const size = 512;
  const half = size / 2;
  const quarter = size / 4;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.beginPath();
  ctx.moveTo(half, quarter);           // Top vertex (256, 128)
  ctx.lineTo(size, half);              // Right vertex (512, 256)
  ctx.lineTo(half, size - quarter);    // Bottom vertex (256, 384)
  ctx.lineTo(0, half);                 // Left vertex (0, 256)
  ctx.closePath();

  if (type === 'land') {
    const palette = ['#b88a44', '#ae803c', '#c2934b', '#9e7233', '#cfa055', '#8c632b'];
    ctx.fillStyle = palette[index % palette.length];
    ctx.fill();

    // Subtle surface pebbles/texture
    ctx.fillStyle = 'rgba(60, 40, 15, 0.22)';
    for (let i = 0; i < (index + 1) * 8; i++) {
      const rx = 140 + ((index * 67 + i * 97) % 230);
      const ry = 190 + ((index * 53 + i * 79) % 130);
      ctx.fillRect(rx, ry, 8, 6);
    }
  } else {
    const palette = ['#191126', '#211633', '#130c1f'];
    ctx.fillStyle = palette[index % palette.length];
    ctx.fill();
  }
  return c;
}

function createFallbackRover() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(128, 182, 72, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wheels
  ctx.fillStyle = '#222';
  ctx.fillRect(64, 140, 32, 42);
  ctx.fillRect(160, 140, 32, 42);
  ctx.fillRect(86, 156, 32, 42);
  ctx.fillRect(138, 156, 32, 42);

  // Chassis
  ctx.fillStyle = '#e6e9f0';
  ctx.fillRect(74, 96, 108, 58);
  ctx.fillStyle = '#e0a952';
  ctx.fillRect(84, 108, 88, 22);

  // Mast & Camera
  ctx.fillStyle = '#cfd6e6';
  ctx.fillRect(118, 48, 20, 52);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(102, 36, 52, 26);

  return c;
}

function loadImageWithFallback(src, fallbackFn) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(fallbackFn());
    img.src = src;
  });
}

export async function loadAllAssets() {
  const landPromises = [];
  for (let i = 0; i <= 5; i++) {
    landPromises.push(
      loadImageWithFallback(`${ASSET_PATH}land${i}.png`, () => createFallbackTile('land', i))
    );
  }

  const lakePromises = [];
  for (let i = 0; i <= 2; i++) {
    lakePromises.push(
      loadImageWithFallback(`${ASSET_PATH}lake${i}.png`, () => createFallbackTile('lake', i))
    );
  }

  const roverPromise = loadImageWithFallback(`${ASSET_PATH}rover.png`, createFallbackRover);

  assets.land = await Promise.all(landPromises);
  assets.lake = await Promise.all(lakePromises);
  assets.rover = await roverPromise;
  assets.loaded = true;
}
