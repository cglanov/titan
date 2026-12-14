import { state } from './state.js';
import { loadAllAssets } from './assets.js';
import { generateTitanMap, revealFogAround } from './map.js';
import { workspace } from './blocks.js';
import {
  updateHUD,
  updateRunButtonUI,
  saveCodeToHistory,
  closeBugModal
} from './ui.js';
import {
  parseStatementChain,
  executeInstructions,
  stopExecution
} from './interpreter.js';
import { resizeCanvas, renderLoop } from './renderer.js';

// Clear workspace
document.getElementById('btn-clear').addEventListener('click', () => {
  if (state.isRunning) stopExecution();
  workspace.clear();
});

// Close BUG modal
document.getElementById('btn-close-bug').addEventListener('click', closeBugModal);

// Run / Stop code execution
document.getElementById('btn-run').addEventListener('click', async () => {
  if (state.isRunning) {
    stopExecution();
    return;
  }

  const topBlocks = workspace.getTopBlocks(true);
  if (topBlocks.length === 0) return;

  state.runStartRover = { ...state.rover };
  state.runStartScore = state.totalScore;
  state.runNewlyExplored = [];

  saveCodeToHistory(stopExecution);

  state.abortSignal = { aborted: false };
  state.isRunning = true;
  updateRunButtonUI();

  state.activeKeyHandlers = { UP: [], DOWN: [], LEFT: [], RIGHT: [] };
  const mainStacks = [];

  for (const block of topBlocks) {
    if (block.type === 'when_key_pressed') {
      const key = block.getFieldValue('KEY');
      const body = parseStatementChain(block.getInputTargetBlock('DO'));
      state.activeKeyHandlers[key].push(body);
    } else {
      mainStacks.push(parseStatementChain(block));
    }
  }

  const hasKeyEvents = Object.values(state.activeKeyHandlers).some((arr) => arr.length > 0);

  await Promise.all(
    mainStacks.map((stack) => executeInstructions(stack, state.abortSignal))
  );

  if (!hasKeyEvents && !state.abortSignal.aborted) {
    state.isRunning = false;
    updateRunButtonUI();
  }
});

// Arrow key event handlers
window.addEventListener('keydown', (e) => {
  if (!state.isRunning) return;
  const keyMap = {
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT'
  };
  const mapped = keyMap[e.key];
  if (mapped && state.activeKeyHandlers[mapped].length > 0) {
    e.preventDefault();
    for (const handlerStack of state.activeKeyHandlers[mapped]) {
      executeInstructions(handlerStack, state.abortSignal);
    }
  }
});

// Resize listener
window.addEventListener('resize', resizeCanvas);

// Initialization
(async function init() {
  resizeCanvas();
  await loadAllAssets();
  generateTitanMap();

  state.rover.x = state.startPos.x;
  state.rover.y = state.startPos.y;
  state.rover.dir = 0;

  revealFogAround(state.rover.x, state.rover.y, false);
  updateHUD();
  requestAnimationFrame(renderLoop);
})();
