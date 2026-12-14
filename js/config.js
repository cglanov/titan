export const MAP_SIZE = 200;

// 512x512 source PNGs hold a 2:1 rhombus (512 wide x 256 tall) centered vertically.
// Scaling the 512x512 square to TILE_W x TILE_W (96x96) gives an exact 96x48 (2:1)
// diamond footprint so adjacent tiles sit completely flush edge-to-edge.
export const TILE_W = 96;
export const TILE_H = 48; // 2:1 isometric diamond height

// 1024x1024 rover.png scaled down to sit comfortably within a single 96x48 tile
export const ROVER_DRAW_SIZE = Math.round(TILE_W * 0.72); // 69x69px

export const VISION_RADIUS = 4;
export const LAKE_PENALTY = 150;
export const STEP_POINTS = 10;
export const ASSET_PATH = './'; // Resolves relative to index.html; change to './assets/' if PNGs are in a subfolder

// Directions: 0 = NE (x, y-1), 1 = SE (x+1, y), 2 = SW (x, y+1), 3 = NW (x-1, y)
export const DIRS = [
  { dx: 0, dy: -1, name: 'NE' },
  { dx: 1, dy: 0,  name: 'SE' },
  { dx: 0, dy: 1,  name: 'SW' },
  { dx: -1, dy: 0, name: 'NW' }
];
