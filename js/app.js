/**
 * ============================================================================
 * 1. CONFIGURATION & CONSTANTS
 * ============================================================================
 */
const MAP_SIZE = 200;

// 512x512 source PNGs hold a 2:1 rhombus (512 wide x 256 tall) centered vertically.
// Scaling the 512x512 square to TILE_W x TILE_W (96x96) gives an exact 96x48 (2:1)
// diamond footprint so adjacent tiles sit completely flush edge-to-edge.
const TILE_W = 96;
const TILE_H = 48; // 2:1 isometric diamond height

// 1024x1024 rover.png scaled down to sit comfortably within a single 96x48 tile
const ROVER_DRAW_SIZE = Math.round(TILE_W * 0.72); // 69x69px

const VISION_RADIUS = 4;
const LAKE_PENALTY = 150;
const STEP_POINTS = 10;
const ASSET_PATH = './'; // Change to './assets/' if storing PNGs in a subfolder

// Directions: 0 = NE (x, y-1), 1 = SE (x+1, y), 2 = SW (x, y+1), 3 = NW (x-1, y)
const DIRS = [
  { dx: 0, dy: -1, name: 'NE' },
  { dx: 1, dy: 0,  name: 'SE' },
  { dx: 0, dy: 1,  name: 'SW' },
  { dx: -1, dy: 0, name: 'NW' }
];

/**
 * ============================================================================
 * 2. ASSET LOADER WITH PROCEDURAL 512x512-PROPORTION FALLBACKS
 * ============================================================================
 */
const assets = {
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

async function loadAllAssets() {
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

/**
 * ============================================================================
 * 3. MAP GENERATION (200x200, ~20% LAKES, ZERO LAND ISLANDS)
 * ============================================================================
 */
let mapGrid = [];
let startPos = { x: 100, y: 100 };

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

function generateTitanMap() {
  mapGrid = Array.from({ length: MAP_SIZE }, () =>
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

    if (!mapGrid[curr.y][curr.x].isLake) {
      mapGrid[curr.y][curr.x].isLake = true;
      mapGrid[curr.y][curr.x].variant = pickLakeVariant();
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
  startPos = findNearestLand(100, 100);
  const visited = Array.from({ length: MAP_SIZE }, () => Array(MAP_SIZE).fill(false));
  const queue = [startPos];
  visited[startPos.y][startPos.x] = true;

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
        !mapGrid[ny][nx].isLake
      ) {
        visited[ny][nx] = true;
        queue.push({ x: nx, y: ny });
      }
    }
  }

  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      if (!mapGrid[y][x].isLake && !visited[y][x]) {
        mapGrid[y][x].isLake = true;
        mapGrid[y][x].variant = pickLakeVariant();
      }
    }
  }
}

function findNearestLand(cx, cy) {
  if (!mapGrid[cy][cx].isLake) return { x: cx, y: cy };
  for (let r = 1; r < MAP_SIZE; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE && !mapGrid[ny][nx].isLake) {
          return { x: nx, y: ny };
        }
      }
    }
  }
  return { x: 100, y: 100 };
}

/**
 * ============================================================================
 * 4. BLOCKLY CUSTOM BLOCKS & CODE COMPILER
 * ============================================================================
 */
Blockly.defineBlocksWithJsonArray([
  {
    "type": "move_forward",
    "message0": "Move Forward",
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#4C97FF",
    "tooltip": "Move the rover 1 tile forward in its current heading."
  },
  {
    "type": "move_backward",
    "message0": "Move Backward",
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#4C97FF",
    "tooltip": "Move the rover 1 tile backward."
  },
  {
    "type": "turn_left",
    "message0": "Turn Left",
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#4C97FF",
    "tooltip": "Rotate the rover 90 degrees counter-clockwise."
  },
  {
    "type": "turn_right",
    "message0": "Turn Right",
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#4C97FF",
    "tooltip": "Rotate the rover 90 degrees clockwise."
  },
  {
    "type": "repeat_times",
    "message0": "Repeat %1 times",
    "args0": [
      {
        "type": "input_value",
        "name": "TIMES",
        "check": "Number"
      }
    ],
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#FFAB19",
    "tooltip": "Repeat enclosed blocks a set number of times."
  },
  {
    "type": "forever_loop",
    "message0": "Forever",
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#FFAB19",
    "tooltip": "Continuously execute enclosed blocks until stopped or a hazard occurs."
  },
  {
    "type": "if_touching_lake",
    "message0": "If Touching Lake Then",
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#5CB1D6",
    "tooltip": "Checks if the tile directly ahead of the rover is a lake."
  },
  {
    "type": "when_key_pressed",
    "message0": "When %1 Arrow Pressed",
    "args0": [
      {
        "type": "field_dropdown",
        "name": "KEY",
        "options": [
          ["Up", "UP"],
          ["Down", "DOWN"],
          ["Left", "LEFT"],
          ["Right", "RIGHT"]
        ]
      }
    ],
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "colour": "#FFBF00",
    "tooltip": "Runs enclosed blocks when the specified arrow key is pressed."
  }
]);

const workspace = Blockly.inject('blocklyDiv', {
  toolbox: document.getElementById('toolbox'),
  theme: Blockly.Themes.Dark,
  grid: {
    spacing: 20,
    length: 3,
    colour: '#8c99cc', // Drastically lighter dot color for high visibility
    snap: true
  },
  zoom: {
    controls: true,
    wheel: true,
    startScale: 0.95
  },
  trashcan: true
});

// Clear button
document.getElementById('btn-clear').addEventListener('click', () => {
  if (isRunning) stopExecution();
  workspace.clear();
});

/**
 * ============================================================================
 * 5. GAME STATE, FOG OF WAR & SCORING
 * ============================================================================
 */
const rover = {
  x: 100,
  y: 100,
  dir: 0 // 0=NE, 1=SE, 2=SW, 3=NW
};

let totalScore = 0;
let runStartScore = 0;
let runStartRover = { x: 100, y: 100, dir: 0 };
let runNewlyExplored = [];

let isRunning = false;
let abortSignal = { aborted: false };
let activeKeyHandlers = { UP: [], DOWN: [], LEFT: [], RIGHT: [] };
let savedSequences = [];

function revealFogAround(cx, cy, trackForRun = false) {
  let newlyRevealedCount = 0;
  for (let dy = -VISION_RADIUS; dy <= VISION_RADIUS; dy++) {
    for (let dx = -VISION_RADIUS; dx <= VISION_RADIUS; dx++) {
      if (dx * dx + dy * dy <= VISION_RADIUS * VISION_RADIUS + 1) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE) {
          if (!mapGrid[ny][nx].explored) {
            mapGrid[ny][nx].explored = true;
            newlyRevealedCount++;
            if (trackForRun) {
              runNewlyExplored.push({ x: nx, y: ny });
            }
          }
        }
      }
    }
  }
  return newlyRevealedCount;
}

function calculateExploredPercent() {
  let count = 0;
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      if (mapGrid[y][x].explored) count++;
    }
  }
  return (count / (MAP_SIZE * MAP_SIZE)) * 100;
}

function updateHUD() {
  document.getElementById('hud-coords').textContent = `${rover.x}, ${rover.y}`;
  const pct = calculateExploredPercent();
  document.getElementById('hud-explored').textContent = `${pct.toFixed(2)}%`;
  document.getElementById('hud-score').textContent = Math.max(0, Math.floor(totalScore)).toLocaleString();
}

/**
 * ============================================================================
 * 6. ASYNC AST INTERPRETER (WITH PICK RANDOM EVALUATION)
 * ============================================================================
 */
function evaluateNumberBlock(block) {
  if (!block) return 1;
  if (block.type === 'math_number') {
    return Number(block.getFieldValue('NUM') || 0);
  }
  if (block.type === 'math_random_int') {
    const fromVal = Math.ceil(evaluateNumberBlock(block.getInputTargetBlock('FROM')));
    const toVal = Math.floor(evaluateNumberBlock(block.getInputTargetBlock('TO')));
    const min = Math.min(fromVal, toVal);
    const max = Math.max(fromVal, toVal);
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
  return 1;
}

function parseStatementChain(firstBlock) {
  const instructions = [];
  let curr = firstBlock;
  while (curr) {
    const type = curr.type;
    if (type === 'move_forward' || type === 'move_backward' || type === 'turn_left' || type === 'turn_right') {
      instructions.push({ type });
    } else if (type === 'repeat_times') {
      // Store reference to TIMES input block so 'pick random' re-evaluates dynamically each time
      const timesBlock = curr.getInputTargetBlock('TIMES');
      const body = parseStatementChain(curr.getInputTargetBlock('DO'));
      instructions.push({ type: 'repeat', timesBlock, body });
    } else if (type === 'forever_loop') {
      const body = parseStatementChain(curr.getInputTargetBlock('DO'));
      instructions.push({ type: 'forever', body });
    } else if (type === 'if_touching_lake') {
      const body = parseStatementChain(curr.getInputTargetBlock('DO'));
      instructions.push({ type: 'if_lake', body });
    }
    curr = curr.getNextBlock();
  }
  return instructions;
}

function isLakeOrEdgeAhead() {
  const d = DIRS[rover.dir];
  const nx = rover.x + d.dx;
  const ny = rover.y + d.dy;
  if (nx < 0 || nx >= MAP_SIZE || ny < 0 || ny >= MAP_SIZE) return true;
  return mapGrid[ny][nx].isLake;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function executeInstructions(instructions, signal) {
  for (const inst of instructions) {
    if (signal.aborted) return;

    if (inst.type === 'move_forward' || inst.type === 'move_backward') {
      const mult = inst.type === 'move_forward' ? 1 : -1;
      const d = DIRS[rover.dir];
      const nx = rover.x + d.dx * mult;
      const ny = rover.y + d.dy * mult;

      if (nx < 0 || nx >= MAP_SIZE || ny < 0 || ny >= MAP_SIZE) {
        triggerBugPopup('Your code tried to drive the rover off the edge of the mapped Titan sector!');
        return;
      }
      if (mapGrid[ny][nx].isLake) {
        triggerBugPopup('Your code was telling the rover to go into a liquid methane lake!');
        return;
      }

      rover.x = nx;
      rover.y = ny;
      const newTiles = revealFogAround(rover.x, rover.y, true);
      totalScore += STEP_POINTS + (newTiles * 2);
      updateHUD();
      await sleep(140);

    } else if (inst.type === 'turn_left') {
      rover.dir = (rover.dir + 3) % 4;
      totalScore += 2;
      updateHUD();
      await sleep(100);

    } else if (inst.type === 'turn_right') {
      rover.dir = (rover.dir + 1) % 4;
      totalScore += 2;
      updateHUD();
      await sleep(100);

    } else if (inst.type === 'if_lake') {
      if (isLakeOrEdgeAhead()) {
        await executeInstructions(inst.body, signal);
      }

    } else if (inst.type === 'repeat') {
      const count = Math.max(0, Math.floor(evaluateNumberBlock(inst.timesBlock)));
      for (let i = 0; i < count; i++) {
        if (signal.aborted) return;
        await executeInstructions(inst.body, signal);
      }

    } else if (inst.type === 'forever') {
      while (!signal.aborted) {
        if (inst.body.length === 0) {
          await sleep(100);
        } else {
          await executeInstructions(inst.body, signal);
        }
      }
    }
  }
}

function triggerBugPopup(reasonText) {
  abortSignal.aborted = true;
  isRunning = false;
  updateRunButtonUI();

  rover.x = runStartRover.x;
  rover.y = runStartRover.y;
  rover.dir = runStartRover.dir;

  totalScore = Math.max(0, runStartScore - LAKE_PENALTY);
  updateHUD();

  document.getElementById('bug-message').textContent =
    `${reasonText} The rover has been returned to its starting location (${rover.x}, ${rover.y}) from before your last run.`;
  document.getElementById('bug-penalty').textContent =
    `All points earned on this attempt were forfeited, plus a ${LAKE_PENALTY}-point recovery penalty.`;
  document.getElementById('bug-modal').style.display = 'flex';
}

document.getElementById('btn-close-bug').addEventListener('click', () => {
  document.getElementById('bug-modal').style.display = 'none';
});

function saveCodeToHistory() {
  const topBlocks = workspace.getTopBlocks(true);
  if (topBlocks.length === 0) return;

  const xmlDom = Blockly.Xml.workspaceToDom(workspace);
  const xmlText = Blockly.Xml.domToText(xmlDom);

  if (savedSequences.length > 0 && savedSequences[savedSequences.length - 1].xmlText === xmlText) {
    return;
  }

  const letterIndex = savedSequences.length;
  const label = `Code ${String.fromCharCode(65 + (letterIndex % 26))}${letterIndex >= 26 ? Math.floor(letterIndex / 26) : ''}`;
  savedSequences.push({ label, xmlText });

  const emptyMsg = document.getElementById('history-empty');
  if (emptyMsg) emptyMsg.remove();

  const btn = document.createElement('button');
  btn.className = 'btn-code-history';
  btn.textContent = label;
  btn.title = 'Click to restore this block sequence to the workspace';
  btn.addEventListener('click', () => {
    if (isRunning) stopExecution();
    workspace.clear();
    const dom = Blockly.utils.xml.textToDom(xmlText);
    Blockly.Xml.domToWorkspace(dom, workspace);
  });

  document.getElementById('history-bar').appendChild(btn);
}

function stopExecution() {
  abortSignal.aborted = true;
  isRunning = false;
  activeKeyHandlers = { UP: [], DOWN: [], LEFT: [], RIGHT: [] };
  updateRunButtonUI();
}

function updateRunButtonUI() {
  const btn = document.getElementById('btn-run');
  const txt = document.getElementById('btn-run-text');
  if (isRunning) {
    btn.classList.add('running');
    txt.textContent = 'STOP CODE';
  } else {
    btn.classList.remove('running');
    txt.textContent = 'RUN CODE';
  }
}

document.getElementById('btn-run').addEventListener('click', async () => {
  if (isRunning) {
    stopExecution();
    return;
  }

  const topBlocks = workspace.getTopBlocks(true);
  if (topBlocks.length === 0) return;

  runStartRover = { x: rover.x, y: rover.y, dir: rover.dir };
  runStartScore = totalScore;
  runNewlyExplored = [];

  saveCodeToHistory();

  abortSignal = { aborted: false };
  isRunning = true;
  updateRunButtonUI();

  activeKeyHandlers = { UP: [], DOWN: [], LEFT: [], RIGHT: [] };
  const mainStacks = [];

  for (const block of topBlocks) {
    if (block.type === 'when_key_pressed') {
      const key = block.getFieldValue('KEY');
      const body = parseStatementChain(block.getInputTargetBlock('DO'));
      activeKeyHandlers[key].push(body);
    } else {
      mainStacks.push(parseStatementChain(block));
    }
  }

  const hasKeyEvents = Object.values(activeKeyHandlers).some((arr) => arr.length > 0);

  await Promise.all(mainStacks.map((stack) => executeInstructions(stack, abortSignal)));

  if (!hasKeyEvents && !abortSignal.aborted) {
    isRunning = false;
    updateRunButtonUI();
  }
});

window.addEventListener('keydown', (e) => {
  if (!isRunning) return;
  const keyMap = {
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT'
  };
  const mapped = keyMap[e.key];
  if (mapped && activeKeyHandlers[mapped].length > 0) {
    e.preventDefault();
    for (const handlerStack of activeKeyHandlers[mapped]) {
      executeInstructions(handlerStack, abortSignal);
    }
  }
});

/**
 * ============================================================================
 * 7. ISOMETRIC 2:1 RENDERER FOR 512x512 TILES & 1024x1024 ROVER
 * ============================================================================
 */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
}
window.addEventListener('resize', resizeCanvas);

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
      const neighbor = mapGrid[ny][nx];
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

function renderLoop() {
  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (!assets.loaded) {
    requestAnimationFrame(renderLoop);
    return;
  }

  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2 - (TILE_H / 2);

  const renderRange = Math.ceil(Math.max(canvas.width, canvas.height) / TILE_H) + 3;
  const minX = Math.max(0, rover.x - renderRange);
  const maxX = Math.min(MAP_SIZE - 1, rover.x + renderRange);
  const minY = Math.max(0, rover.y - renderRange);
  const maxY = Math.min(MAP_SIZE - 1, rover.y + renderRange);

  for (let sum = minX + minY; sum <= maxX + maxY; sum++) {
    for (let x = minX; x <= maxX; x++) {
      const y = sum - x;
      if (y < minY || y > maxY) continue;

      const tile = mapGrid[y][x];
      if (!tile.explored) continue;

      const relX = x - rover.x;
      const relY = y - rover.y;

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
  const nextDir = DIRS[rover.dir];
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

/**
 * ============================================================================
 * 8. INITIALIZATION
 * ============================================================================
 */
(async function init() {
  resizeCanvas();
  await loadAllAssets();
  generateTitanMap();

  rover.x = startPos.x;
  rover.y = startPos.y;
  rover.dir = 0;

  revealFogAround(rover.x, rover.y, false);
  updateHUD();
  requestAnimationFrame(renderLoop);
})();
