import { MAP_SIZE, STEP_POINTS, DIRS } from './config.js';
import { state } from './state.js';
import { revealFogAround, isLakeOrEdgeAhead } from './map.js';
import { updateHUD, updateRunButtonUI, triggerBugPopup } from './ui.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

export function parseStatementChain(firstBlock) {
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

export async function executeInstructions(instructions, signal) {
  for (const inst of instructions) {
    if (signal.aborted) return;

    if (inst.type === 'move_forward' || inst.type === 'move_backward') {
      const mult = inst.type === 'move_forward' ? 1 : -1;
      const d = DIRS[state.rover.dir];
      const nx = state.rover.x + d.dx * mult;
      const ny = state.rover.y + d.dy * mult;

      if (nx < 0 || nx >= MAP_SIZE || ny < 0 || ny >= MAP_SIZE) {
        triggerBugPopup('Your code tried to drive the rover off the edge of the mapped Titan sector!');
        return;
      }
      if (state.mapGrid[ny][nx].isLake) {
        triggerBugPopup('Your code was telling the rover to go into a liquid methane lake!');
        return;
      }

      state.rover.x = nx;
      state.rover.y = ny;
      const newTiles = revealFogAround(state.rover.x, state.rover.y, true);
      state.totalScore += STEP_POINTS + (newTiles * 2);
      updateHUD();
      await sleep(140);

    } else if (inst.type === 'turn_left') {
      state.rover.dir = (state.rover.dir + 3) % 4;
      state.totalScore += 2;
      updateHUD();
      await sleep(100);

    } else if (inst.type === 'turn_right') {
      state.rover.dir = (state.rover.dir + 1) % 4;
      state.totalScore += 2;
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

export function stopExecution() {
  state.abortSignal.aborted = true;
  state.isRunning = false;
  state.activeKeyHandlers = { UP: [], DOWN: [], LEFT: [], RIGHT: [] };
  updateRunButtonUI();
}
