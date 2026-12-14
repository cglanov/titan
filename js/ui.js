import { LAKE_PENALTY } from './config.js';
import { state } from './state.js';
import { calculateExploredPercent } from './map.js';
import { workspace } from './blocks.js';

export function updateHUD() {
  document.getElementById('hud-coords').textContent = `${state.rover.x}, ${state.rover.y}`;
  const pct = calculateExploredPercent();
  document.getElementById('hud-explored').textContent = `${pct.toFixed(2)}%`;
  document.getElementById('hud-score').textContent = Math.max(0, Math.floor(state.totalScore)).toLocaleString();
}

export function updateRunButtonUI() {
  const btn = document.getElementById('btn-run');
  const txt = document.getElementById('btn-run-text');
  if (state.isRunning) {
    btn.classList.add('running');
    txt.textContent = 'STOP CODE';
  } else {
    btn.classList.remove('running');
    txt.textContent = 'RUN CODE';
  }
}

export function triggerBugPopup(reasonText) {
  state.abortSignal.aborted = true;
  state.isRunning = false;
  updateRunButtonUI();

  state.rover.x = state.runStartRover.x;
  state.rover.y = state.runStartRover.y;
  state.rover.dir = state.runStartRover.dir;

  state.totalScore = Math.max(0, state.runStartScore - LAKE_PENALTY);
  updateHUD();

  document.getElementById('bug-message').textContent =
    `${reasonText} The rover has been returned to its starting location (${state.rover.x}, ${state.rover.y}) from before your last run.`;
  document.getElementById('bug-penalty').textContent =
    `All points earned on this attempt were forfeited, plus a ${LAKE_PENALTY}-point recovery penalty.`;
  document.getElementById('bug-modal').style.display = 'flex';
}

export function closeBugModal() {
  document.getElementById('bug-modal').style.display = 'none';
}

export function saveCodeToHistory(onStopExecution) {
  const topBlocks = workspace.getTopBlocks(true);
  if (topBlocks.length === 0) return;

  const xmlDom = Blockly.Xml.workspaceToDom(workspace);
  const xmlText = Blockly.Xml.domToText(xmlDom);

  if (
    state.savedSequences.length > 0 &&
    state.savedSequences[state.savedSequences.length - 1].xmlText === xmlText
  ) {
    return;
  }

  const letterIndex = state.savedSequences.length;
  const label = `Code ${String.fromCharCode(65 + (letterIndex % 26))}${letterIndex >= 26 ? Math.floor(letterIndex / 26) : ''}`;
  state.savedSequences.push({ label, xmlText });

  const emptyMsg = document.getElementById('history-empty');
  if (emptyMsg) emptyMsg.remove();

  const btn = document.createElement('button');
  btn.className = 'btn-code-history';
  btn.textContent = label;
  btn.title = 'Click to restore this block sequence to the workspace';
  btn.addEventListener('click', () => {
    if (state.isRunning && onStopExecution) onStopExecution();
    workspace.clear();
    const dom = Blockly.utils.xml.textToDom(xmlText);
    Blockly.Xml.domToWorkspace(dom, workspace);
  });

  document.getElementById('history-bar').appendChild(btn);
}
