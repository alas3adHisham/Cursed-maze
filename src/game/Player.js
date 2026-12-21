// The sorcerer: movement, facing, animation state and damage handling.
import { GridMover } from './GridMover.js';

const DIR_NAME = (dx, dy) => (dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down');

export class Player {
  constructor(scene, grid, spawn, def, ch) {
    this.ch = ch;
    this.k = ch.key;
    this.scene = scene;
    this.def = def; // player.json
    this.mover = new GridMover(grid, spawn.x, spawn.y);
    this.facing = { x: 0, y: -1 };
    this.desired = null;
    this.invuln = 0;
    this.castLock = 0;
    this.frozen = false;
    this.dead = false;
    this.speedBuff = 0;
    this.offX = 0; this.offY = 0; // visual offset left over from a corner snap, eased out
    this.glow = scene.add.image(0, 0, 'fx_glow').setBlendMode('ADD').setTint(ch.glow).setAlpha(0.35).setScale(1.4).setDepth(9);
    this.sprite = scene.add.sprite(0, 0, this.k).setOrigin(def.origin[0], def.origin[1]).setScale(def.scale || 1).setDepth(20);
    this.sprite.play(this.k + '_idle_up');
    this.sync();
  }
  get x() { return this.mover.x; }
  get y() { return this.mover.y; }
  get tileX() { return this.mover.tileX; }
  get tileY() { return this.mover.tileY; }

  update(dt, baseSpeed) {
    const m = this.mover;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.castLock > 0) this.castLock -= dt;
    if (this.speedBuff > 0) this.speedBuff -= dt;
    const d = this.desired;
    if (!this.frozen && !this.dead) {
      // instant reversal mid-corridor
      if (d && m.moving && d.x === -m.dx && d.y === -m.dy) m.reverse();
      // cornering: a turn pressed just after passing an opening still takes it
      else if (d && m.moving && d.x !== m.dx && d.y !== m.dy && m.t <= Player.CORNER && m.grid.passable(m.fx + d.x, m.fy + d.y)) {
        const ox = m.x, oy = m.y, t = m.t;
        m.tx = m.fx + d.x; m.ty = m.fy + d.y; m.dx = d.x; m.dy = d.y; m.t = t;
        this.offX += ox - m.x; this.offY += oy - m.y;
      }
      const speed = baseSpeed * (this.speedBuff > 0 ? this.scene.bal.pickups.speedMul : 1);
      const held = !!d;
      m.advance(speed * dt, (mv) => {
        if (!held) return null;
        if (mv.grid.passable(mv.tx + d.x, mv.ty + d.y)) return d;
        // buffered turn: keep going straight until the requested turn opens up
        if ((mv.dx || mv.dy) && mv.grid.passable(mv.tx + mv.dx, mv.ty + mv.dy)) return { x: mv.dx, y: mv.dy };
        return null;
      });
      if (m.moving) this.facing = { x: m.dx, y: m.dy };
      else if (d) this.facing = { x: d.x, y: d.y };
    }
    this.animate();
    this.sync(dt);
  }
  animate() {
    if (this.dead || this.castLock > 0 || this.hurtLock > 0) return;
    const dir = DIR_NAME(this.facing.x, this.facing.y);
    const key = this.mover.moving ? `${this.k}_walk_${dir}` : `${this.k}_idle_${dir}`;
    if (this.sprite.anims.currentAnim?.key !== key) this.sprite.play(key, true);
  }
  playCast(kind, lock) {
    this.castLock = lock;
    this.sprite.play(this.k + '_cast_' + kind, true);
  }
  hurt() {
    this.invuln = this.scene.bal.player.invuln;
    this.hurtLock = 0.35;
    this.sprite.play(this.k + '_hurt', true);
    this.scene.time.delayedCall(350, () => { this.hurtLock = 0; });
  }
  die() {
    this.dead = true;
    this.sprite.play(this.k + '_death', true);
    this.sprite.setAlpha(1);
  }
  victory() { this.sprite.play(this.k + '_victory', true); this.frozen = true; }
  sync(dt = 0) {
    if (this.offX || this.offY) {
      const k = Math.exp(-dt * 30);
      this.offX *= k; this.offY *= k;
      if (Math.abs(this.offX) < 0.3 && Math.abs(this.offY) < 0.3) { this.offX = 0; this.offY = 0; }
    }
    const x = Math.round(this.x + this.offX), y = Math.round(this.y + this.offY);
    this.sprite.setPosition(x, y);
    this.glow.setPosition(x, y - 2);
    if (this.invuln > 0 && !this.dead) this.sprite.setAlpha(Math.floor(this.invuln * 12) % 2 ? 0.35 : 1);
    else this.sprite.setAlpha(1);
    this.sprite.setDepth(20 + y / 1000);
  }
  destroy() { this.sprite.destroy(); this.glow.destroy(); }
}
// how far past a tile centre (fraction of a tile) a late turn is still accepted
Player.CORNER = 0.4;
