// Seeded maze generator. Pure JS (no Phaser) so it can be unit tested in Node.
// Produces a braided (dead-end free) maze with 1-tile corridors, a central "curse gate"
// arena where enemies emerge, and a spawn point at the bottom centre.
import { makeRng } from './rng.js';
import { MAZE_COLS, MAZE_ROWS } from '../config/constants.js';

export class Grid {
  constructor(cols, rows, cells) {
    this.cols = cols;
    this.rows = rows;
    this.cells = cells || new Uint8Array(cols * rows).fill(1);
  }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; }
  isWall(x, y) { return !this.inside(x, y) || this.cells[y * this.cols + x] === 1; }
  passable(x, y) { return !this.isWall(x, y); }
  set(x, y, v) { if (this.inside(x, y)) this.cells[y * this.cols + x] = v; }
  floorTiles() {
    const out = [];
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.passable(x, y)) out.push({ x, y });
    return out;
  }
  // BFS distance field from (tx,ty). Returns Int16Array with -1 for unreachable.
  distanceField(tx, ty) {
    const dist = new Int16Array(this.cols * this.rows).fill(-1);
    if (this.isWall(tx, ty)) return dist;
    const qx = new Int16Array(this.cols * this.rows), qy = new Int16Array(this.cols * this.rows);
    let h = 0, t = 0;
    qx[t] = tx; qy[t++] = ty; dist[ty * this.cols + tx] = 0;
    while (h < t) {
      const x = qx[h], y = qy[h++], d = dist[y * this.cols + x];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (this.isWall(nx, ny) || dist[ny * this.cols + nx] !== -1) continue;
        dist[ny * this.cols + nx] = d + 1;
        qx[t] = nx; qy[t++] = ny;
      }
    }
    return dist;
  }
  // nearest floor tile to (x,y) (breadth search over all tiles)
  nearestFloor(x, y) {
    x = Math.max(0, Math.min(this.cols - 1, Math.round(x)));
    y = Math.max(0, Math.min(this.rows - 1, Math.round(y)));
    if (this.passable(x, y)) return { x, y };
    let best = null, bd = Infinity;
    for (let j = 0; j < this.rows; j++)
      for (let i = 0; i < this.cols; i++) {
        if (!this.passable(i, j)) continue;
        const d = (i - x) ** 2 + (j - y) ** 2;
        if (d < bd) { bd = d; best = { x: i, y: j }; }
      }
    return best;
  }
}

/**
 * @param {object} o
 * @param {number} o.seed
 * @param {boolean} [o.symmetric=true]
 * @param {number} [o.loops=0.12] probability of removing an extra internal wall
 */
export function generateMaze(o) {
  const cols = MAZE_COLS, rows = MAZE_ROWS;
  const rng = makeRng(o.seed);
  const symmetric = o.symmetric !== false;
  const loops = o.loops ?? 0.12;
  const g = new Grid(cols, rows);
  const mid = (cols - 1) / 2; // 8
  const carve = (x, y) => {
    g.set(x, y, 0);
    if (symmetric) g.set(cols - 1 - x, y, 0);
  };
  const maxCellX = symmetric ? mid - 1 : cols - 2;
  const isCell = (x, y) => x % 2 === 1 && y % 2 === 1 && x >= 1 && y >= 1 && x <= maxCellX && y <= rows - 2;

  // 1. Recursive backtracker spanning tree over cells.
  const visited = new Set();
  const stack = [[1, 1]];
  visited.add('1,1');
  carve(1, 1);
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const nbs = rng.shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]])
      .map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => isCell(nx, ny) && !visited.has(nx + ',' + ny));
    if (!nbs.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = nbs[0];
    carve(x + dx / 2, y + dy / 2);
    carve(nx, ny);
    visited.add(nx + ',' + ny);
    stack.push([nx, ny]);
  }

  // 2. Connect the mirrored halves through the centre column.
  if (symmetric) {
    const rowsOdd = [];
    for (let y = 1; y < rows - 1; y += 2) rowsOdd.push(y);
    let opened = 0;
    for (const y of rowsOdd) if (rng() < 0.3) { g.set(mid, y, 0); opened++; }
    while (opened < 2) { g.set(mid, rng.pick(rowsOdd), 0); opened++; }
  }

  // 3. Extra loops: remove some internal walls between two cells.
  for (let y = 1; y < rows - 1; y++)
    for (let x = 1; x <= (symmetric ? mid - 1 : cols - 2); x++) {
      if (!g.isWall(x, y)) continue;
      const horiz = x % 2 === 0 && y % 2 === 1; // between left/right cells
      const vert = x % 2 === 1 && y % 2 === 0; // between up/down cells
      if (!horiz && !vert) continue;
      if (rng() < loops) carve(x, y);
    }

  // 4. Central curse-gate arena and the spawn corridor.
  for (let y = 8; y <= 10; y++) for (let x = 6; x <= 10; x++) g.set(x, y, 0);
  for (let x = 7; x <= 9; x++) g.set(x, rows - 2, 0);

  // 5. Braid: remove every dead end so enemies cannot trap the player.
  const openCount = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => g.passable(x + dx, y + dy)).length;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 1; y < rows - 1; y++)
      for (let x = 1; x < cols - 1; x++) {
        if (!g.passable(x, y) || openCount(x, y) > 1) continue;
        const opts = rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]).filter(([dx, dy]) => {
          const wx = x + dx, wy = y + dy, bx = x + dx * 2, by = y + dy * 2;
          return g.isWall(wx, wy) && wx > 0 && wy > 0 && wx < cols - 1 && wy < rows - 1 && g.passable(bx, by);
        });
        // prefer joining another dead end
        opts.sort((a, b) => openCount(x + b[0] * 2, y + b[1] * 2) - openCount(x + a[0] * 2, y + a[1] * 2));
        opts.reverse();
        if (opts.length) carve(x + opts[0][0], y + opts[0][1]);
      }
  }

  // 6. Validate connectivity from spawn; seal any unreachable floor.
  const spawn = { x: mid, y: rows - 2 };
  const dist = g.distanceField(spawn.x, spawn.y);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++)
      if (g.passable(x, y) && dist[y * cols + x] < 0) g.set(x, y, 1);

  const gates = [{ x: mid, y: 9 }, { x: mid - 1, y: 9 }, { x: mid + 1, y: 9 }, { x: mid - 2, y: 9 }, { x: mid + 2, y: 9 }];
  const isArena = (x, y) => x >= 6 && x <= 10 && y >= 8 && y <= 10;
  const isSpawnZone = (x, y) => y === rows - 2 && Math.abs(x - mid) <= 1;
  const fragments = g.floorTiles().filter((t) => !isArena(t.x, t.y) && !isSpawnZone(t.x, t.y));
  return { grid: g, spawn, gates, fragments, seed: o.seed };
}

// Used by tests: is every floor tile reachable from spawn, with no dead ends?
export function validateMaze(m) {
  const g = m.grid;
  const dist = g.distanceField(m.spawn.x, m.spawn.y);
  const problems = [];
  for (const t of g.floorTiles()) if (dist[t.y * g.cols + t.x] < 0) problems.push(`unreachable ${t.x},${t.y}`);
  for (const f of m.fragments) if (dist[f.y * g.cols + f.x] < 0) problems.push(`fragment unreachable ${f.x},${f.y}`);
  for (const gt of m.gates) if (dist[gt.y * g.cols + gt.x] < 0) problems.push(`gate unreachable ${gt.x},${gt.y}`);
  for (const t of g.floorTiles()) {
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => g.passable(t.x + dx, t.y + dy)).length;
    if (n < 2) problems.push(`dead end ${t.x},${t.y}`);
  }
  if (m.fragments.length < 60) problems.push('too few fragments ' + m.fragments.length);
  return problems;
}
