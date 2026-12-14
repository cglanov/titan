export const state = {
  mapGrid: [],
  startPos: { x: 100, y: 100 },

  rover: {
    x: 100,
    y: 100,
    dir: 0 // 0=NE, 1=SE, 2=SW, 3=NW
  },

  totalScore: 0,
  runStartScore: 0,
  runStartRover: { x: 100, y: 100, dir: 0 },
  runNewlyExplored: [],

  isRunning: false,
  abortSignal: { aborted: false },
  activeKeyHandlers: { UP: [], DOWN: [], LEFT: [], RIGHT: [] },
  savedSequences: []
};
