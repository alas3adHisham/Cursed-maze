// Renders the maze once into a canvas texture: themed floor tiles, carved wall blocks and
// glowing neon edges (canvas shadowBlur gives a real bloom at zero runtime cost).
import { TILE } from '../config/constants.js';

export function renderMaze(scene, grid, themeKey, theme, key = 'maze_tex') {
  const w = grid.cols * TILE, h = grid.rows * TILE;
  const pad = 8;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w + pad * 2, h + pad * 2);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  const floorImg = scene.textures.get('floor_' + themeKey).getSourceImage();
  const wallImg = scene.textures.get('wall_' + themeKey).getSourceImage();
  let seed = grid.cols * 31 + themeKey.length;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  for (let y = 0; y < grid.rows; y++)
    for (let x = 0; x < grid.cols; x++) {
      const px = pad + x * TILE, py = pad + y * TILE;
      if (grid.passable(x, y)) {
        const r = rnd();
        const v = r < 0.7 ? 0 : r < 0.8 ? 1 : r < 0.9 ? 2 : 3;
        ctx.drawImage(floorImg, v * TILE, 0, TILE, TILE, px, py, TILE, TILE);
      } else {
        ctx.drawImage(wallImg, 0, 0, TILE, TILE, px, py, TILE, TILE);
      }
    }
  // soft shadow cast by walls onto the floor (depth)
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let y = 0; y < grid.rows; y++)
    for (let x = 0; x < grid.cols; x++)
      if (grid.passable(x, y) && grid.isWall(x, y - 1)) ctx.fillRect(pad + x * TILE, pad + y * TILE, TILE, 3);

  const edges = [];
  const I = 3; // inset of the neon line inside a wall tile
  for (let y = 0; y < grid.rows; y++)
    for (let x = 0; x < grid.cols; x++) {
      if (!grid.isWall(x, y)) continue;
      const px = pad + x * TILE, py = pad + y * TILE;
      const W = (dx, dy) => grid.isWall(x + dx, y + dy);
      const top = !W(0, -1), bot = !W(0, 1), left = !W(-1, 0), right = !W(1, 0);
      if (top) edges.push([px + (left ? I : 0), py + I, (right ? TILE - I : TILE) - (left ? I : 0), 2]);
      if (bot) edges.push([px + (left ? I : 0), py + TILE - I - 2, (right ? TILE - I : TILE) - (left ? I : 0), 2]);
      if (left) edges.push([px + I, py + (top ? I : 0), 2, (bot ? TILE - I : TILE) - (top ? I : 0)]);
      if (right) edges.push([px + TILE - I - 2, py + (top ? I : 0), 2, (bot ? TILE - I : TILE) - (top ? I : 0)]);
      // concave corners
      if (!top && !left && !W(-1, -1)) { edges.push([px + I, py, 2, I + 2]); edges.push([px, py + I, I + 2, 2]); }
      if (!top && !right && !W(1, -1)) { edges.push([px + TILE - I - 2, py, 2, I + 2]); edges.push([px + TILE - I - 2, py + I, I + 2, 2]); }
      if (!bot && !left && !W(-1, 1)) { edges.push([px + I, py + TILE - I - 2, 2, I + 2]); edges.push([px, py + TILE - I - 2, I + 2, 2]); }
      if (!bot && !right && !W(1, 1)) { edges.push([px + TILE - I - 2, py + TILE - I - 2, 2, I + 2]); edges.push([px + TILE - I - 2, py + TILE - I - 2, I + 2, 2]); }
    }
  // glow passes then a crisp core
  ctx.fillStyle = theme.neonCss;
  ctx.shadowColor = theme.neonCss;
  for (const blur of [10, 5]) {
    ctx.shadowBlur = blur;
    ctx.globalAlpha = 0.6;
    edges.forEach((e) => ctx.fillRect(...e));
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  edges.forEach((e) => ctx.fillRect(...e));
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  edges.forEach(([x, y, ew, eh]) => ctx.fillRect(x, y, ew > eh ? ew : 1, ew > eh ? 1 : eh));
  tex.refresh();
  return { key, pad };
}

// Vignette + scanline overlay texture for the atmospheric screen effect.
export function makeOverlayTextures(scene, w, h) {
  if (!scene.textures.exists('vignette')) {
    const t = scene.textures.createCanvas('vignette', 128, 128);
    const c = t.getContext();
    const g = c.createRadialGradient(64, 64, 30, 64, 64, 92);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.85)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    t.refresh();
  }
  if (!scene.textures.exists('scanlines')) {
    const t = scene.textures.createCanvas('scanlines', 4, 4);
    const c = t.getContext();
    c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(0, 0, 4, 1); c.fillRect(0, 2, 4, 1);
    t.refresh();
  }
  void w; void h;
}
