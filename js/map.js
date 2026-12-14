import { MAP_SIZE, VISION_RADIUS, DIRS } from './config.js';
import { state } from './state.js';

function pickLandVariant() {
  // Weighted distribution: 0 is most common, 5 is least common
  const r = Math.random() * 100;
  if (r < 32) return 0;
  if (r < 56) return 1;
  if (r < 74) return 2;
  if (r < 86) return 3;
  if (r < 95) return 4;
  return 5;
}

function pickLakeVariant() {
  // lake0 is 2x as common as lake1; lake1 is 2x as common as lake2
  const r = Math.random() * 7;
  if (r < 4) return 0;
  if (r < 6) return 1;
  return 2;
}

function findNearestLand(cx, cy) {
  if (!state.mapGrid[cy][cx].isLake) return { x: cx, y: cy };
  for (let r = 1; r < MAP_SIZE; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE && !state.mapGrid[ny][nx].isLake) {
          return { x: nx, y: ny };
        }
      }
    }
  }
  return { x: 100, y: 100 };
}

export function generateTitanMap() {
  state.mapGrid = Array.from({ length: MAP_SIZE }, () =>
    Array.from({ length: MAP_SIZE }, () => ({
      isLake: false,
      variant: pickLandVariant(),
      explored: false
    }))
  );

  const targetLakes = Math.floor(MAP_SIZE * MAP_SIZE * 0.20);
  let lakeCount = 0;

  const seeds = [];
  for (let i = 0; i < 45; i++) {
    const sx = Math.floor(Math.random() * MAP_SIZE);
    const sy = Math.floor(Math.random() * MAP_SIZE);
    if (Math.hypot(sx - 100, sy - 100) < 6) continue;
    seeds.push({ x: sx, y: sy });
  }

  while (lakeCount < targetLakes && seeds.length > 0) {
    const idx = Math.floor(Math.random() * seeds.length);
    const curr = seeds[idx];

    if (!state.mapGrid[curr.y][curr.x].isLake) {
      state.mapGrid[curr.y][curr.x].isLake = true;
      state.mapGrid[curr.y][curr.x].variant = pickLakeVariant();
      lakeCount++;
    }

    const d = DIRS[Math.floor(Math.random() * 4)];
    const nx = curr.x + d.dx;
    const ny = curr.y + d.dy;

    if (
      nx >= 0 && nx < MAP_SIZE &&
      ny >= 0 && ny < MAP_SIZE &&
      Math.hypot(nx - 100, ny - 100) >= 4
    ) {
      curr.x = nx;
      curr.y = ny;
    } else {
      curr.x = Math.floor(Math.random() * MAP_SIZE);
      curr.y = Math.floor(Math.random() * MAP_SIZE);
    }
  }

  // Guarantee ZERO islands of land via BFS Flood Fill from center spawn
  state.startPos = findNearestLand(100, 100);
  const visited = Array.from({ length: MAP_SIZE }, () => Array(MAP_SIZE).fill(false));
  const queue = [state.startPos];
  visited[state.startPos.y][state.startPos.x] = true;

  let head = 0;
  while (head < queue.length) {
    const { x, y } = queue[head++];
    for (const d of DIRS) {
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (
        nx >= 0 && nx < MAP_SIZE &&
        ny >= 0 && ny < MAP_SIZE &&
        !visited[ny][nx] &&
        !state.mapGrid[ny][nx].isLake
      ) {
        visited[ny][nx] = true;
        queue.push({ x: nx, y: ny });
      }
    }
  }

  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      if (!state.mapGrid[y][x].isLake && !visited[y][x]) {
        state.mapGrid[y][x].isLake = true;
        state.mapGrid[y][x].variant = pickLakeVariant();
      }
    }
  }
}

export function revealFogAround(cx, cy, trackForRun = false) {
  let newlyRevealedCount = 0;
  for (let dy = -VISION_RADIUS; dy <= VISION_RADIUS; dy++) {
    for (let dx = -VISION_RADIUS; dx <= VISION_RADIUS; dx++) {
      if (dx * dx + dy * dy <= VISION_RADIUS * VISION_RADIUS + 1) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE) {
          if (!state.mapGrid[ny][nx].explored) {
            state.mapGrid[ny][nx].explored = true;
            newlyRevealedCount++;
            if (trackForRun) {
              state.runNewlyExplored.push({ x: nx, y: ny });
            }
          }
        }
      }
    }
  }
  return newlyRevealedCount;
}

export function calculateExploredPercent() {
  let count = 0;
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      if (state.mapGrid[y][x].explored) count++;
    }
  }
  return (count / (MAP_SIZE * MAP_SIZE)) * 100;
}

export function isLakeOrEdgeAhead() {
  const d = DIRS[state.rover.dir];
  const nx = state.rover.x + d.dx;
  const ny = state.rover.y + d.dy;
  if (nx < 0 || nx >= MAP_SIZE || ny < 0 || ny >= MAP_SIZE) return true;
  return state.mapGrid[ny][nx].isLake;
}
