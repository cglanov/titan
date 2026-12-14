import { state } from './state.js';
import { loadAllAssets } from './assets.js';
import { generateTitanMap, revealFogAround } from './map.js';
import { workspace, openDefaultToolboxCategory } from './blocks.js';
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

const statusBadge = document.getElementById('status-badge');

function setStatus(text) {
  if (statusBadge) statusBadge.textContent = text;
}

// Clear workspace
document.getElementById('btn-clear').addEventListener('click', () => {
  if (state.isRunning) stopExecution();
  workspace.clear();
  setStatus('Ready • Attach blocks under "When Run" or an Arrow Key event');
});

// Close BUG modal
document.getElementById('btn-close-bug').addEventListener('click', closeBugModal);

// Run / Stop code execution
document.getElementById('btn-run').addEventListener('click', async () => {
  if (state.isRunning) {
    stopExecution();
    setStatus('Stopped • Click RUN CODE to start again');
    return;
  }

  const topBlocks = workspace.getTopBlocks(true);
  if (topBlocks.length === 0) return;

  const keyHandlers = { UP: [], DOWN: [], LEFT: [], RIGHT: [] };
  const mainStacks = [];

  // Only execute stacks topped by an event block; ignore floating blocks
  for (const block of topBlocks) {
    if (block.type === 'when_run') {
      const stack = parseStatementChain(block.getNextBlock());
      if (stack.length > 0) {
        mainStacks.push(stack);
      }
    } else if (block.type === 'when_key_pressed') {
      const key = block.getFieldValue('KEY');
      const stack = parseStatementChain(block.getNextBlock());
      if (stack.length > 0) {
        keyHandlers[key].push(stack);
      }
    }
  }

  const hasKeyEvents = Object.values(keyHandlers).some((arr) => arr.length > 0);

  if (mainStacks.length === 0 && !hasKeyEvents) {
    setStatus('Nothing to run • Place a "When Run" or Arrow Key event block on top of your stack');
    return;
  }

  state.runStartRover = { ...state.rover };
  state.runStartScore = state.totalScore;
  state.runNewlyExplored = [];

  saveCodeToHistory(stopExecution);

  state.abortSignal = { aborted: false };
  state.isRunning = true;
  state.activeKeyHandlers = keyHandlers;
  updateRunButtonUI();

  setStatus(
    hasKeyEvents
      ? 'Running • Arrow key event listeners active'
      : 'Running mission program...'
  );

  await Promise.all(
    mainStacks.map((stack) => executeInstructions(stack, state.abortSignal))
  );

  if (!hasKeyEvents && !state.abortSignal.aborted) {
    state.isRunning = false;
    updateRunButtonUI();
    setStatus('Ready • Attach blocks under "When Run" or an Arrow Key event');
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
window.addEventListener('resize', () => {
  resizeCanvas();
  Blockly.svgResize(workspace);
});

// Initialization
(async function init() {
  resizeCanvas();
  Blockly.svgResize(workspace);
  requestAnimationFrame(() => {
    Blockly.svgResize(workspace);
    openDefaultToolboxCategory();
  });

  await loadAllAssets();
  generateTitanMap();

  state.rover.x = state.startPos.x;
  state.rover.y = state.startPos.y;
  state.rover.dir = 0;

  revealFogAround(state.rover.x, state.rover.y, false);
  updateHUD();
  requestAnimationFrame(renderLoop);
})();
