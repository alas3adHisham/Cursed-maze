// Smooth tile-to-tile movement on the maze grid. Position is always on a corridor centre line,
// which keeps collision trivial and movement crisp (classic maze-chase feel).
import { TILE } from '../config/constants.js';

export class GridMover {
  constructor(grid, tx, ty) {
    this.grid = grid;
    this.place(tx, ty);
  }
  place(tx, ty) {
    this.fx = this.tx = tx;
    this.fy = this.ty = ty;
    this.t = 1;
    this.dx = 0; this.dy = 0;
  }
  get moving() { return this.fx !== this.tx || this.fy !== this.ty; }
  get x() { return (this.fx + (this.tx - this.fx) * this.t) * TILE + TILE / 2; }
  get y() { return (this.fy + (this.ty - this.fy) * this.t) * TILE + TILE / 2; }
  // nearest tile to the current position
  get tileX() { return this.t < 0.5 ? this.fx : this.tx; }
  get tileY() { return this.t < 0.5 ? this.fy : this.ty; }
  reverse() {
    if (!this.moving) return;
    [this.fx, this.tx] = [this.tx, this.fx];
    [this.fy, this.ty] = [this.ty, this.fy];
    this.t = 1 - this.t;
    this.dx = -this.dx; this.dy = -this.dy;
  }
  // Advance `dist` pixels. `choose(mover)` is asked for a direction at every tile centre.
  advance(dist, choose) {
    let remaining = dist / TILE;
    let guard = 6;
    while (remaining > 1e-6 && guard-- > 0) {
      if (!this.moving) {
        const d = choose(this);
        if (!d || (d.x === 0 && d.y === 0) || !this.grid.passable(this.tx + d.x, this.ty + d.y)) return false;
        this.tx += d.x; this.ty += d.y; this.t = 0;
        this.dx = d.x; this.dy = d.y;
      }
      const step = Math.min(remaining, 1 - this.t);
      this.t += step;
      remaining -= step;
      if (this.t >= 1 - 1e-6) { this.t = 1; this.fx = this.tx; this.fy = this.ty; }
    }
    return true;
  }
}
