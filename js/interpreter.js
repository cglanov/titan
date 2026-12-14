import { MAP_SIZE, STEP_POINTS, DIRS } from './config.js';
import { state } from './state.js';
import { revealFogAround, isLakeOrEdgeAhead } from './map.js';
import { updateHUD, updateRunButtonUI, triggerBugPopup } from './ui.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Abort-aware sleep so long "Wait # seconds" blocks stop immediately when STOP CODE is clicked
async function sleepAbortable(ms, signal) {
  const endTime = performance.now() + Math.max(0, ms);
  while (!signal.aborted) {
    const remaining = endTime - performance.now();
    if (remaining <= 0) return;
    await sleep(Math.min(50, remaining));
  }
}

function evaluateNumberBlock(block) {
  if (!block) return 0;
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
  return 0;
}

// Shared single-tile movement helper for Move Forward/Backward and Change X/Y
async function stepRover(dx, dy, signal) {
  if (signal.aborted) return false;

  const nx = state.rover.x + dx;
  const ny = state.rover.y + dy;

  if (nx < 0 || nx >= MAP_SIZE || ny < 0 || ny >= MAP_SIZE) {
    triggerBugPopup('Your code tried to drive the rover off the edge of the mapped Titan sector!');
    return false;
  }
  if (state.mapGrid[ny][nx].isLake) {
    triggerBugPopup('Your code was telling the rover to go into a liquid methane lake!');
    return false;
  }

  state.rover.x = nx;
  state.rover.y = ny;
  const newTiles = revealFogAround(state.rover.x, state.rover.y, true);
  state.totalScore += STEP_POINTS + (newTiles * 2);
  updateHUD();
  await sleepAbortable(140, signal);
  return !signal.aborted;
}

export function parseStatementChain(firstBlock) {
  const instructions = [];
  let curr = firstBlock;
  while (curr) {
    const type = curr.type;
    if (
      type === 'move_forward' ||
      type === 'move_backward' ||
      type === 'turn_left' ||
      type === 'turn_right'
    ) {
      instructions.push({ type });
    } else if (type === 'change_x_by' || type === 'change_y_by') {
      const deltaBlock = curr.getInputTargetBlock('DELTA');
      instructions.push({ type, deltaBlock });
    } else if (type === 'wait_seconds') {
      const secondsBlock = curr.getInputTargetBlock('SECONDS');
      instructions.push({ type: 'wait', secondsBlock });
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
    } else if (type === 'if_touching_lake_else') {
      const body = parseStatementChain(curr.getInputTargetBlock('DO'));
      const elseBody = parseStatementChain(curr.getInputTargetBlock('ELSE'));
      instructions.push({ type: 'if_lake_else', body, elseBody });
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
      const ok = await stepRover(d.dx * mult, d.dy * mult, signal);
      if (!ok) return;

    } else if (inst.type === 'change_x_by' || inst.type === 'change_y_by') {
      const rawVal = evaluateNumberBlock(inst.deltaBlock);
      const steps = Math.trunc(rawVal);
      const stepDir = Math.sign(steps);
      const dx = inst.type === 'change_x_by' ? stepDir : 0;
      const dy = inst.type === 'change_y_by' ? stepDir : 0;

      for (let i = 0; i < Math.abs(steps); i++) {
        const ok = await stepRover(dx, dy, signal);
        if (!ok) return;
      }

    } else if (inst.type === 'wait') {
      const seconds = Math.max(0, evaluateNumberBlock(inst.secondsBlock));
      await sleepAbortable(seconds * 1000, signal);

    } else if (inst.type === 'turn_left') {
      state.rover.dir = (state.rover.dir + 3) % 4;
      state.totalScore += 2;
      updateHUD();
      await sleepAbortable(100, signal);

    } else if (inst.type === 'turn_right') {
      state.rover.dir = (state.rover.dir + 1) % 4;
      state.totalScore += 2;
      updateHUD();
      await sleepAbortable(100, signal);

    } else if (inst.type === 'if_lake') {
      if (isLakeOrEdgeAhead()) {
        await executeInstructions(inst.body, signal);
      }

    } else if (inst.type === 'if_lake_else') {
      if (isLakeOrEdgeAhead()) {
        await executeInstructions(inst.body, signal);
      } else {
        await executeInstructions(inst.elseBody, signal);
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
          await sleepAbortable(100, signal);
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
