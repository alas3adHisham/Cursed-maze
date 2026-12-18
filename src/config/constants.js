// Global constants shared across modules.
export const TILE = 16;
export const MAZE_COLS = 17;
export const MAZE_ROWS = 19;
export const MAZE_W = MAZE_COLS * TILE; // 272
export const MAZE_H = MAZE_ROWS * TILE; // 304
export const GAME_W = 288;
export const HUD_H = 30;
export const CONTROLS_H = 146;
export const FONT = 'pixel';
export const SAVE_KEY = 'cursedmaze.save.v1';
export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
export const DIR_LIST = [DIRS.up, DIRS.left, DIRS.down, DIRS.right];
export const COLORS = {
  red: 0xff3b4e,
  blue: 0x3d8bff,
  purple: 0xa855ff,
  turquoise: 0x3ff5e0,
  gold: 0xffd24a,
  white: 0xffffff,
  dim: 0x8a84b0,
  bg: 0x05040c,
  danger: 0xff2a6d,
};
