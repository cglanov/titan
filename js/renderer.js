import {
  MAP_SIZE,
  TILE_W,
  TILE_H,
  ROVER_DRAW_SIZE,
  VISION_RADIUS,
  DIRS
} from './config.js';
import { state } from './state.js';
import { assets } from './assets.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

export function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
}

function seededNoise(x, y, idx) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + idx * 43.123) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Helper to draw a 512x512 square tile image flush onto its isometric grid position.
 * Because the 2:1 rhombus occupies the middle 50% of the square image's height
 * (from y = 0.25*size to y = 0.75*size), offsetting Y by -(TILE_W - TILE_H) / 2
 * aligns the diamond vertices directly onto (screenX, screenY) .. (screenX, screenY + TILE_H).
 */
function drawSquareIsoTile(img, screenX, screenY) {
  const drawX = screenX - TILE_W / 2;
  const drawY = screenY - (TILE_W - TILE_H) / 2;
  ctx.drawImage(img, drawX, drawY, TILE_W, TILE_W);
}

function drawNaturalisticCoastline(screenX, screenY, gx, gy) {
  const top = { x: screenX, y: screenY };
  const right = { x: screenX + TILE_W / 2, y: screenY + TILE_H / 2 };
  const bottom = { x: screenX, y: screenY + TILE_H };
  const left = { x: screenX - TILE_W / 2, y: screenY + TILE_H / 2 };

  const edges = [
    { dx: 0, dy: -1, p1: top, p2: right, inX: -6, inY: 4.5 },
    { dx: 1, dy: 0,  p1: right, p2: bottom, inX: -6, inY: -4.5 },
    { dx: 0, dy: 1,  p1: bottom, p2: left, inX: 6, inY: -4.5 },
    { dx: -1, dy: 0, p1: left, p2: top, inX: 6, inY: 4.5 }
  ];

  edges.forEach((edge, edgeIdx) => {
    const nx = gx + edge.dx;
    const ny = gy + edge.dy;
    if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE) {
      const neighbor = state.mapGrid[ny][nx];
      if (!neighbor.isLake) {
        const landImg = assets.land[neighbor.variant];
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(edge.p1.x, edge.p1.y);

        const segments = 5;
        for (let s = 1; s < segments; s++) {
          const t = s / segments;
          const bx = edge.p1.x + (edge.p2.x - edge.p1.x) * t;
          const by = edge.p1.y + (edge.p2.y - edge.p1.y) * t;
          const jag = 0.4 + seededNoise(gx + edgeIdx, gy, s) * 1.1;
          ctx.lineTo(bx + edge.inX * jag, by + edge.inY * jag);
        }

        ctx.lineTo(edge.p2.x, edge.p2.y);
        ctx.closePath();
        ctx.clip();

        drawSquareIsoTile(landImg, screenX, screenY);
        ctx.restore();
      }
    }
  });
}

export function renderLoop() {
  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (!assets.loaded) {
    requestAnimationFrame(renderLoop);
    return;
  }

  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2 - (TILE_H / 2);

  const renderRange = Math.ceil(Math.max(canvas.width, canvas.height) / TILE_H) + 3;
  const minX = Math.max(0, state.rover.x - renderRange);
  const maxX = Math.min(MAP_SIZE - 1, state.rover.x + renderRange);
  const minY = Math.max(0, state.rover.y - renderRange);
  const maxY = Math.min(MAP_SIZE - 1, state.rover.y + renderRange);

  for (let sum = minX + minY; sum <= maxX + maxY; sum++) {
    for (let x = minX; x <= maxX; x++) {
      const y = sum - x;
      if (y < minY || y > maxY) continue;

      const tile = state.mapGrid[y][x];
      if (!tile.explored) continue;

      const relX = x - state.rover.x;
      const relY = y - state.rover.y;

      // Flush isometric 2:1 lattice coordinates
      const screenX = centerX + (relX - relY) * (TILE_W / 2);
      const screenY = centerY + (relX + relY) * (TILE_H / 2);

      if (
        screenX < -TILE_W || screenX > canvas.width + TILE_W ||
        screenY < -TILE_W || screenY > canvas.height + TILE_W
      ) {
        continue;
      }

      if (tile.isLake) {
        const lakeImg = assets.lake[tile.variant];
        drawSquareIsoTile(lakeImg, screenX, screenY);
        drawNaturalisticCoastline(screenX, screenY, x, y);
      } else {
        const landImg = assets.land[tile.variant];
        drawSquareIsoTile(landImg, screenX, screenY);
      }

      // Fog-of-War distance dimming outside active sensor radius
      const dist = Math.hypot(relX, relY);
      if (dist > VISION_RADIUS) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(screenX, screenY);
        ctx.lineTo(screenX + TILE_W / 2, screenY + TILE_H / 2);
        ctx.lineTo(screenX, screenY + TILE_H);
        ctx.lineTo(screenX - TILE_W / 2, screenY + TILE_H / 2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(7, 9, 16, 0.42)';
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Heading indicator dot in front of rover
  const nextDir = DIRS[state.rover.dir];
  const indX = centerX + (nextDir.dx - nextDir.dy) * (TILE_W * 0.28);
  const indY = centerY + TILE_H / 2 + (nextDir.dx + nextDir.dy) * (TILE_H * 0.28);
  ctx.fillStyle = '#2ecc71';
  ctx.beginPath();
  ctx.arc(indX, indY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Draw 1024x1024 rover resized to fit neatly inside the 96x48 tile diamond
  const tileCenterY = centerY + TILE_H / 2;
  ctx.drawImage(
    assets.rover,
    centerX - ROVER_DRAW_SIZE / 2,
    tileCenterY - ROVER_DRAW_SIZE * 0.68,
    ROVER_DRAW_SIZE,
    ROVER_DRAW_SIZE
  );

  requestAnimationFrame(renderLoop);
}
