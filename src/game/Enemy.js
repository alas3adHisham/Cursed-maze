// Curses: grid-based enemies with per-type AI using BFS distance fields.
import { GridMover } from './GridMover.js';
import { ENEMY_TYPES, BAL } from '../config/balance.js';
import { DIR_LIST, TILE } from '../config/constants.js';

export class Enemy {
  constructor(scene, type, tile, opts = {}) {
    this.scene = scene;
    this.type = type;
    this.cfg = ENEMY_TYPES[type];
    this.isBoss = type === 'boss';
    this.mover = new GridMover(scene.grid, tile.x, tile.y);
    this.maxHp = opts.hp || this.cfg.hp;
    this.hp = this.maxHp;
    this.speedFactor = opts.speedFactor || 1;
    this.randomness = opts.randomness ?? 0.1;
    this.state = 'spawning';
    this.stateT = 0;
    this.stun = 0;
    this.flash = 0;
    this.slow = 0;
    this.tint = opts.tint || 0xffffff;
    this.radius = this.cfg.radius;
    this.px = this.mover.x; this.py = this.mover.y;
    // shadow curse cycle
    this.phaseT = Math.random() * 2;
    this.invisible = false;
    // boss timers
    this.attackT = 3; this.summonT = 8;
    this.capturedBy = null;

    this.sprite = scene.add.sprite(this.px, this.py, type).play(type + '_move').setDepth(18);
    this.sprite.setOrigin(0.5, this.isBoss ? 0.6 : 0.55);
    if (this.isBoss) this.sprite.setTint(this.tint);
    if (type === 'shadow') this.outline = scene.add.sprite(this.px, this.py, 'shadow_outline').play('shadow_outline_move').setOrigin(0.5, 0.55).setDepth(18).setAlpha(0);
    if (this.isBoss) this.aura = scene.add.image(this.px, this.py, 'fx_glow').setBlendMode('ADD').setTint(0xff2a6d).setScale(2.6).setAlpha(0.35).setDepth(8);
    this.sprite.setScale(0.1).setAlpha(0);
  }

  get x() { return this.px; }
  get y() { return this.py; }
  get alive() { return this.state !== 'dead'; }
  get active() { return this.state !== 'dead' && this.state !== 'spawning'; }
  get targetable() { return this.active; }

  update(dt) {
    this.stateT += dt;
    if (this.flash > 0) { this.flash -= dt; if (this.flash <= 0) this.isBoss ? this.sprite.setTint(this.tint) : this.sprite.clearTint(); }
    if (this.stun > 0) this.stun -= dt;
    if (this.slow > 0) this.slow -= dt;

    if (this.state === 'spawning') {
      const k = Math.min(1, this.stateT / 0.8);
      this.sprite.setScale(k * (this.isBoss ? 1 : 1)).setAlpha(k);
      if (k >= 1) this.setState('move');
    } else if (this.state === 'knock') {
      const k = Math.min(1, this.stateT / 0.18);
      const e = 1 - (1 - k) * (1 - k);
      this.px = this.kFrom.x + (this.kTo.x - this.kFrom.x) * e;
      this.py = this.kFrom.y + (this.kTo.y - this.kFrom.y) * e;
      if (k >= 1) { this.mover.place(this.kTile.x, this.kTile.y); this.stun = 0.35; this.setState('move'); }
    } else if (this.state === 'pulled') {
      const v = this.capturedBy;
      this.holdT -= dt;
      if (!v || v.dead || this.holdT <= 0) {
        const t = v ? v.tile : this.scene.grid.nearestFloor((this.px - 8) / TILE, (this.py - 8) / TILE);
        this.mover.place(t.x, t.y);
        this.capturedBy = null;
        this.stun = 0.25;
        this.setState('move');
      } else {
        this.orbit += dt * 5;
        const r = Math.max(2, 10 * (1 - Math.min(1, this.stateT / 0.6)));
        const tx = v.x + Math.cos(this.orbit) * r, ty = v.y + Math.sin(this.orbit) * r;
        const f = 1 - Math.pow(0.0005, dt);
        this.px += (tx - this.px) * f;
        this.py += (ty - this.py) * f;
      }
    } else if (this.state === 'move') {
      if (this.stun <= 0) {
        const base = BAL.player.speed * this.cfg.speed * this.speedFactor * (this.slow > 0 ? 0.5 : 1);
        this.mover.advance(base * dt, (mv) => this.choose(mv));
      }
      this.px = this.mover.x; this.py = this.mover.y;
      if (this.isBoss) this.bossLogic(dt);
    }
    if (this.type === 'shadow') this.shadowLogic(dt);
    this.sync();
  }

  setState(s) { this.state = s; this.stateT = 0; }

  sync() {
    const x = Math.round(this.px), y = Math.round(this.py);
    this.sprite.setPosition(x, y).setDepth(18 + y / 1000);
    if (this.mover.dx) this.sprite.setFlipX(this.mover.dx < 0);
    if (this.outline) this.outline.setPosition(x, y).setFlipX(this.sprite.flipX);
    if (this.aura) this.aura.setPosition(x, y);
  }

  shadowLogic(dt) {
    this.phaseT += dt;
    const cycle = this.phaseT % 5.5;
    const inv = cycle > 2.5;
    let a = 1;
    if (cycle > 2.2 && cycle <= 2.5) a = 1 - (cycle - 2.2) / 0.3;
    else if (inv && cycle > 5.2) a = (cycle - 5.2) / 0.3;
    else if (inv) a = 0;
    this.invisible = a < 0.5;
    if (this.state !== 'spawning') {
      this.sprite.setAlpha(Math.max(0.06, a));
      this.outline.setAlpha((1 - a) * (0.3 + 0.15 * Math.sin(this.phaseT * 14)));
    }
  }

  // ---- AI --------------------------------------------------------------
  choose(mv) {
    const g = mv.grid;
    let opts = DIR_LIST.filter((d) => g.passable(mv.tx + d.x, mv.ty + d.y) && !(d.x === -mv.dx && d.y === -mv.dy && (mv.dx || mv.dy)));
    if (!opts.length) opts = DIR_LIST.filter((d) => g.passable(mv.tx + d.x, mv.ty + d.y));
    if (!opts.length) return null;
    if (opts.length === 1) return opts[0];
    const rnd = Math.random();
    let field = null;
    switch (this.type) {
      case 'lesser':
        if (rnd < 0.82) return opts[Math.floor(Math.random() * opts.length)];
        field = this.scene.playerField; break;
      case 'ambush': {
        const p = this.scene.player;
        const dist = Math.abs(p.tileX - mv.tx) + Math.abs(p.tileY - mv.ty);
        if (dist <= 3) { field = this.scene.playerField; break; }
        const t = g.nearestFloor(p.tileX + p.facing.x * 4, p.tileY + p.facing.y * 4);
        field = g.distanceField(t.x, t.y);
        break;
      }
      case 'shadow':
        if (rnd < 0.25) return opts[Math.floor(Math.random() * opts.length)];
        field = this.scene.playerField; break;
      default:
        if (rnd < this.randomness) return opts[Math.floor(Math.random() * opts.length)];
        field = this.scene.playerField;
    }
    let best = null, bd = Infinity;
    for (const d of opts) {
      const v = field[(mv.ty + d.y) * g.cols + (mv.tx + d.x)];
      const score = (v < 0 ? 999 : v) + Math.random() * 0.5;
      if (score < bd) { bd = score; best = d; }
    }
    return best;
  }

  bossLogic(dt) {
    const enraged = this.hp < this.maxHp * 0.5;
    this.attackT -= dt * (enraged ? 1.5 : 1);
    this.summonT -= dt;
    if (this.attackT <= 0) { this.attackT = 3.6; this.scene.bossShoot(this, enraged); }
    if (this.summonT <= 0) { this.summonT = enraged ? 7 : 10; this.scene.bossSummon(this); }
  }

  // ---- combat ----------------------------------------------------------
  damage(amount, flash = true) {
    if (!this.active) return false;
    this.hp -= amount;
    if (flash) { this.flash = 0.08; this.sprite.setTintFill(0xffffff); }
    if (this.type === 'armored' && this.hp <= this.maxHp / 2 && this.hp > 0 && this.sprite.anims.currentAnim?.key !== 'armored_cracked') this.sprite.play('armored_cracked');
    if (this.hp <= 0) { this.state = 'dead'; return true; }
    return false;
  }

  knockback(dirX, dirY, tiles) {
    if (!this.active || this.isBoss || this.state === 'pulled') return;
    let ax = 0, ay = 0;
    if (Math.abs(dirX) >= Math.abs(dirY)) ax = Math.sign(dirX) || 1; else ay = Math.sign(dirY) || 1;
    const g = this.scene.grid;
    let tx = this.mover.tileX, ty = this.mover.tileY;
    for (let i = 0; i < tiles; i++) {
      if (!g.passable(tx + ax, ty + ay)) break;
      tx += ax; ty += ay;
    }
    this.kFrom = { x: this.px, y: this.py };
    this.kTile = { x: tx, y: ty };
    this.kTo = { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
    this.mover.dx = -ax; this.mover.dy = -ay;
    this.setState('knock');
  }

  capture(vortex, hold) {
    if (!this.active || this.state === 'pulled') return false;
    if (this.isBoss) { this.slow = 0.5; return false; }
    this.capturedBy = vortex;
    this.holdT = hold;
    this.orbit = Math.atan2(this.py - vortex.y, this.px - vortex.x);
    this.setState('pulled');
    return true;
  }

  destroy() {
    this.state = 'dead';
    this.sprite.destroy();
    if (this.outline) this.outline.destroy();
    if (this.aura) this.aura.destroy();
  }
}
