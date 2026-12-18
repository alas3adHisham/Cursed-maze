// RED (repulsion), BLUE (attraction) and PURPLE (annihilation), plus all projectiles.
import Phaser from 'phaser';
import { TILE, COLORS } from '../config/constants.js';
import { Audio, vibrate } from '../audio/audio.js';

export class Abilities {
  constructor(scene) {
    this.scene = scene;
    this.cd = { red: 0, blue: 0, purple: 0 };
    this.cdBoost = 0;
    this.projectiles = [];
    this.vortices = [];
    this.charge = null;
  }
  get bal() { return this.scene.bal; }
  maxCd(k) {
    if (k === 'red') return this.bal.red.cooldown;
    if (k === 'blue') return this.bal.blue.cooldown;
    return this.scene.stats.purpleCooldown;
  }
  ready(k) { return this.cd[k] <= 0 && !this.charge; }
  boostCooldowns(time) {
    for (const k of Object.keys(this.cd)) this.cd[k] *= 0.5;
    this.cdBoost = time;
  }

  // ---- aiming ------------------------------------------------------------
  los(x0, y0, x1, y1) {
    const g = this.scene.grid;
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 4);
    for (let i = 1; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (g.isWall(Math.floor(x / TILE), Math.floor(y / TILE))) return false;
    }
    return true;
  }
  nearestEnemy(range, needLos) {
    const p = this.scene.player;
    let best = null, bd = range * range;
    for (const e of this.scene.enemies) {
      if (!e.targetable) continue;
      const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      if (d2 < bd && (!needLos || this.los(p.x, p.y, e.x, e.y))) { bd = d2; best = e; }
    }
    return best;
  }
  autoDir(range, needLos) {
    const p = this.scene.player;
    const e = this.nearestEnemy(range, needLos);
    if (e) { const v = new Phaser.Math.Vector2(e.x - p.x, e.y - p.y); if (v.lengthSq() > 0.01) return v.normalize(); }
    return new Phaser.Math.Vector2(p.facing.x, p.facing.y).normalize();
  }

  // ---- casting ------------------------------------------------------------
  cast(kind, aim) {
    const s = this.scene;
    if (s.state !== 'play' || s.player.dead) return false;
    if (!this.ready(kind)) { if (this.cd[kind] > 0) Audio.play('deny'); return false; }
    this.cd[kind] = this.maxCd(kind);
    if (kind === 'red') this.castRed(aim);
    else if (kind === 'blue') this.castBlue(aim);
    else this.startPurple(aim);
    s.events.emit('cast', kind);
    return true;
  }

  castRed(aim) {
    const s = this.scene, p = s.player, b = this.bal.red;
    const dir = aim ? aim.clone().normalize() : this.autoDir(b.range, true);
    p.playCast('red', 0.22);
    const x = p.x + dir.x * 8, y = p.y - 2 + dir.y * 8;
    const spr = s.add.sprite(x, y, 'red_orb').play('red_orb_fly').setDepth(30).setBlendMode('ADD');
    const glow = s.add.image(x, y, 'fx_glow').setTint(COLORS.red).setBlendMode('ADD').setAlpha(0.6).setDepth(29);
    this.projectiles.push({ kind: 'red', spr, glow, x, y, vx: dir.x * b.speed, vy: dir.y * b.speed, life: b.life, dir });
    s.fx.burst(x, y, COLORS.red, 8);
    s.fx.shake(0.003, 80);
    Audio.play('red');
    vibrate(15);
  }

  explodeRed(pr) {
    const s = this.scene, b = this.bal.red;
    const { x, y } = pr;
    s.fx.burst(x, y, COLORS.red, 26, 'big');
    s.fx.burst(x, y, 0xffd0d0, 10);
    s.fx.smoke(x, y, 0x801020, 6);
    s.fx.ring(x, y, COLORS.red, b.radius);
    s.fx.light(x, y, COLORS.red, 2.6, 260);
    s.fx.shake(0.006, 140);
    Audio.play('explode');
    vibrate(25);
    const dmg = s.stats.redDamage;
    for (const e of s.enemies) {
      if (!e.active) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy);
      if (d > b.radius + e.radius) continue;
      const killed = s.damageEnemy(e, dmg, 'red');
      if (!killed) {
        const kx = d > 1 ? dx : pr.dir.x, ky = d > 1 ? dy : pr.dir.y;
        e.knockback(kx, ky, b.knockTiles);
      }
    }
  }

  castBlue(aim) {
    const s = this.scene, p = s.player, b = this.bal.blue, g = s.grid;
    p.playCast('blue', 0.25);
    let tile;
    if (aim) {
      // drag-aimed: place up to 4 tiles along the aim direction
      const tx = p.x + aim.x * 4 * TILE, ty = p.y + aim.y * 4 * TILE;
      tile = g.nearestFloor((tx - TILE / 2) / TILE, (ty - TILE / 2) / TILE);
    } else {
      const e = this.nearestEnemy(b.range, false);
      if (e) tile = g.nearestFloor(e.mover.tileX, e.mover.tileY);
      else {
        tile = { x: p.tileX, y: p.tileY };
        for (let i = 0; i < 3; i++) {
          if (!g.passable(tile.x + p.facing.x, tile.y + p.facing.y)) break;
          tile = { x: tile.x + p.facing.x, y: tile.y + p.facing.y };
        }
      }
    }
    const x = tile.x * TILE + TILE / 2, y = tile.y * TILE + TILE / 2;
    const r = s.stats.blueRadius;
    const spr = s.add.image(x, y, 'vortex').setDepth(12).setBlendMode('ADD').setScale(0.1).setAlpha(0.9);
    const glow = s.add.image(x, y, 'fx_glow').setTint(COLORS.blue).setBlendMode('ADD').setAlpha(0.5).setDepth(11).setScale(r / 12);
    const swirl = s.add.particles(x, y, 'fx_dot', {
      emitZone: { type: 'edge', source: new Phaser.Geom.Circle(0, 0, r), quantity: 40 },
      moveToX: 0, moveToY: 0, lifespan: 520, frequency: 30, quantity: 2,
      scale: { start: 1.6, end: 0.4 }, alpha: { start: 0, end: 1 },
      tint: [0x3d7bff, 0x9fd0ff, 0xffffff], blendMode: 'ADD',
    }).setDepth(13);
    s.tweens.add({ targets: spr, scale: (r * 1.1) / 24, duration: 260, ease: 'Back.easeOut' });
    const v = { x, y, tile, r, t: b.duration, spr, glow, swirl, captured: new Set(), hum: 0 };
    this.vortices.push(v);
    s.fx.ring(x, y, COLORS.blue, r, 400);
    s.fx.shake(0.004, 200);
    Audio.play('blue');
    vibrate(20);
  }

  startPurple(aim) {
    const s = this.scene, p = s.player, b = this.bal.purple;
    p.playCast('purple', b.charge + 0.15);
    p.frozen = true;
    const em = s.add.particles(p.x, p.y - 12, 'fx_dot', {
      emitZone: { type: 'edge', source: new Phaser.Geom.Circle(0, 0, 40), quantity: 48 },
      moveToX: 0, moveToY: 0, lifespan: 380, frequency: 12, quantity: 3,
      scale: { start: 2, end: 0.5 }, tint: [COLORS.red, COLORS.blue, COLORS.purple, 0xffffff], blendMode: 'ADD',
    }).setDepth(41);
    const core = s.add.image(p.x, p.y - 12, 'fx_glow').setTint(COLORS.purple).setBlendMode('ADD').setScale(0.2).setDepth(42);
    s.tweens.add({ targets: core, scale: 2.2, duration: b.charge * 1000, ease: 'Quad.easeIn' });
    this.charge = { t: b.charge, aim, em, core };
    s.fx.slowmo(0.25, b.charge * 1000);
    s.fx.shake(0.003, b.charge * 1000);
    s.cameras.main.zoomTo(1.06, b.charge * 1000, 'Quad.easeIn');
    Audio.play('charge');
    vibrate([10, 40, 10, 40, 10]);
  }

  firePurple() {
    const s = this.scene, p = s.player, b = this.bal.purple, c = this.charge;
    this.charge = null;
    c.em.destroy();
    c.core.destroy();
    p.frozen = false;
    s.cameras.main.zoomTo(1, 250);
    const dir = c.aim ? c.aim.clone().normalize() : this.autoDir(b.range, false);
    const x = p.x + dir.x * 10, y = p.y - 6 + dir.y * 10;
    const spr = s.add.sprite(x, y, 'purple_orb').play('purple_orb_fly').setDepth(31).setBlendMode('ADD').setScale(1.15);
    const glow = s.add.image(x, y, 'fx_glow').setTint(COLORS.purple).setBlendMode('ADD').setAlpha(0.9).setScale(2.4).setDepth(30);
    const trail = s.add.particles(0, 0, 'fx_spark', {
      follow: spr, frequency: 14, quantity: 2, lifespan: { min: 300, max: 650 }, speed: { min: 5, max: 40 },
      scale: { start: 1.4, end: 0 }, alpha: { start: 1, end: 0 },
      tint: [COLORS.purple, 0xd38cff, COLORS.red, COLORS.blue], blendMode: 'ADD',
    }).setDepth(29);
    this.projectiles.push({ kind: 'purple', spr, glow, trail, x, y, vx: dir.x * b.speed, vy: dir.y * b.speed, life: 3, hit: new Set(), dir });
    s.fx.flash(COLORS.purple, 220, 0.7);
    s.fx.shake(0.016, 450);
    s.fx.slowmo(0.35, 420);
    s.fx.ring(x, y, COLORS.purple, 60, 500);
    s.fx.burst(x, y, COLORS.purple, 30, 'big');
    Audio.play('purple');
    vibrate([60, 30, 90]);
  }

  // ---- per-frame update ---------------------------------------------------
  update(dt, realDt) {
    const s = this.scene;
    const rate = this.cdBoost > 0 ? 2 : 1;
    if (this.cdBoost > 0) this.cdBoost -= dt;
    for (const k of Object.keys(this.cd)) if (this.cd[k] > 0) this.cd[k] = Math.max(0, this.cd[k] - dt * rate);

    if (this.charge) {
      this.charge.t -= realDt;
      const p = s.player;
      this.charge.em.setPosition(p.x, p.y - 12);
      this.charge.core.setPosition(p.x, p.y - 12);
      if (this.charge.t <= 0) this.firePurple();
    }

    // projectiles
    const W = s.grid.cols * TILE, H = s.grid.rows * TILE;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      pr.spr.setPosition(pr.x, pr.y);
      if (pr.glow) pr.glow.setPosition(pr.x, pr.y);
      let done = pr.life <= 0;
      if (pr.kind === 'red') {
        let boom = pr.life <= 0;
        if (s.grid.isWall(Math.floor(pr.x / TILE), Math.floor(pr.y / TILE))) { pr.x -= pr.vx * dt; pr.y -= pr.vy * dt; boom = true; }
        else for (const e of s.enemies) {
          if (e.active && Math.hypot(e.x - pr.x, e.y - pr.y) < e.radius + 4) { boom = true; break; }
        }
        if (boom) { this.explodeRed(pr); done = true; }
        else if (Math.random() < 0.5) s.fx.burst(pr.x, pr.y, COLORS.red, 1);
      } else if (pr.kind === 'purple') {
        for (const e of s.enemies) {
          if (!e.active || pr.hit.has(e)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) < this.bal.purple.hitRadius + e.radius) {
            pr.hit.add(e);
            if (e.isBoss) { s.damageEnemy(e, this.bal.purple.bossDamage, 'purple'); s.fx.shake(0.012, 250); }
            else s.damageEnemy(e, 9999, 'purple');
          }
        }
        if (pr.x < -40 || pr.y < -40 || pr.x > W + 40 || pr.y > H + 40) done = true;
      } else if (pr.kind === 'boss') {
        if (s.grid.isWall(Math.floor(pr.x / TILE), Math.floor(pr.y / TILE))) { s.fx.burst(pr.x, pr.y, COLORS.danger, 5); done = true; }
        else if (s.player && !s.player.dead && Math.hypot(s.player.x - pr.x, s.player.y - 4 - pr.y) < 8) { s.hurtPlayer(); done = true; }
      }
      if (done) {
        pr.spr.destroy();
        if (pr.glow) pr.glow.destroy();
        if (pr.trail) { pr.trail.stop(); s.time.delayedCall(700, () => pr.trail.destroy()); }
        this.projectiles.splice(i, 1);
      }
    }

    // vortices
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      v.t -= dt;
      v.spr.rotation -= dt * 7;
      v.glow.setAlpha(0.35 + 0.15 * Math.sin(v.t * 20));
      v.hum -= dt;
      if (v.hum <= 0) { v.hum = 0.5; Audio.play('vortexHum'); }
      for (const e of s.enemies) {
        if (!e.active) continue;
        const d = Math.hypot(e.x - v.x, e.y - v.y);
        if (d > v.r + e.radius) continue;
        if (!v.captured.has(e) && e.capture(v, this.bal.blue.hold)) v.captured.add(e);
        if (e.isBoss) e.slow = 0.3;
        s.damageEnemy(e, this.bal.blue.dps * dt, 'blue', true);
      }
      if (v.t <= 0) {
        v.dead = true;
        v.swirl.stop();
        s.tweens.add({ targets: [v.spr, v.glow], alpha: 0, scale: 0.1, duration: 250, onComplete: () => { v.spr.destroy(); v.glow.destroy(); } });
        s.time.delayedCall(600, () => v.swirl.destroy());
        s.fx.burst(v.x, v.y, COLORS.blue, 16, 'big');
        this.vortices.splice(i, 1);
      }
    }
  }

  spawnBossOrb(x, y, vx, vy) {
    const spr = this.scene.add.sprite(x, y, 'boss_orb').play('boss_orb_fly').setDepth(30);
    this.projectiles.push({ kind: 'boss', spr, x, y, vx, vy, life: 4 });
  }

  destroy() {
    this.projectiles.forEach((p) => { p.spr.destroy(); p.glow?.destroy(); p.trail?.destroy(); });
    this.vortices.forEach((v) => { v.spr.destroy(); v.glow.destroy(); v.swirl.destroy(); });
    if (this.charge) { this.charge.em.destroy(); this.charge.core.destroy(); }
    this.projectiles = []; this.vortices = []; this.charge = null;
  }
}
