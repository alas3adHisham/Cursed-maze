// Core gameplay scene: maze, fragments, player, curses, combat, pickups, scoring and flow.
import Phaser from 'phaser';
import { TILE, MAZE_W, MAZE_H, COLORS } from '../config/constants.js';
import { BAL, stats as calcStats } from '../config/balance.js';
import { getLevel, getEndlessWave, buildMaze, LEVEL_COUNT } from '../levels/levels.js';
import { Player } from '../game/Player.js';
import { Enemy } from '../game/Enemy.js';
import { Abilities } from '../game/Abilities.js';
import { Effects } from '../render/Effects.js';
import { renderMaze, makeOverlayTextures } from '../render/mazeRenderer.js';
import { Layout } from '../ui/layout.js';
import { Save } from '../storage/save.js';
import { Audio, vibrate } from '../audio/audio.js';
import { currentCharacter, characterDef } from '../config/characters.js';

const DEATH_COLORS = { lesser: 0xb48ce0, hunter: 0xff4060, ambush: 0x7ce07a, shadow: 0x9a6fff, armored: 0x9fb6d6, boss: 0xff2a6d };

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  init(data) {
    this.mode = data.mode || 'campaign';
    this.levelNum = data.level || 1;
    const fresh = { score: 0, lives: null, kills: 0, coins: 0, seed: (Math.random() * 1e9) | 0, maxCombo: 0 };
    this.run = data.run ? { ...data.run } : fresh;
    this.startRun = { ...this.run };
  }

  create() {
    const L = Layout;
    this.bal = BAL;
    this.ch = currentCharacter();
    this.stats = calcStats(Save.data.upgrades);
    this.level = this.mode === 'campaign' ? getLevel(this.levelNum) : getEndlessWave(this.levelNum, this.run.seed);
    if (this.run.lives == null) this.run.lives = this.stats.maxLives;
    this.startRun.lives = this.run.lives;
    this.maze = buildMaze(this.level);
    this.grid = this.maze.grid;
    this.state = 'intro';
    this.hitThisLevel = false;
    this.levelCoins = 0;
    this.levelKills = 0;
    this.fragTotal = this.maze.fragments.length;
    this.combo = { count: 0, t: 0 };
    this.pickupT = BAL.pickups.firstAt;
    this.pickups = [];
    this.enemies = [];
    this.spawnQueue = [];
    this.gateIdx = 0;
    this.boss = null;
    this.touchDir = null;

    const cam = this.cameras.main;
    cam.setBackgroundColor(this.level.theme.bg);
    cam.setScroll(-L.mazeX, -L.mazeY);
    this.camHome = { x: -L.mazeX + L.W / 2, y: -L.mazeY + L.H / 2 };

    this.fx = new Effects(this);
    makeOverlayTextures(this, L.W, L.H);
    this.buildBackdrop();
    const mt = renderMaze(this, this.grid, this.level.themeKey, this.level.theme);
    this.add.image(-mt.pad, -mt.pad, mt.key).setOrigin(0).setDepth(1);

    // curse gate (enemy spawn portal)
    const gx = this.maze.gates[0].x * TILE + TILE / 2, gy = this.maze.gates[0].y * TILE + TILE / 2;
    this.gateGlow = this.add.image(gx, gy, 'fx_glow').setTint(this.level.theme.neon).setBlendMode('ADD').setScale(3.2, 1.8).setAlpha(0.25).setDepth(2);
    this.tweens.add({ targets: this.gateGlow, alpha: 0.45, duration: 900, yoyo: true, repeat: -1 });
    this.gateRing = this.add.image(gx, gy, 'vortex').setTint(this.level.theme.neon).setAlpha(0.18).setScale(1.2, 0.7).setDepth(2);

    // fragments
    this.frags = new Map();
    for (const f of this.maze.fragments) {
      const s = this.add.sprite(f.x * TILE + TILE / 2, f.y * TILE + TILE / 2, 'fragment').setDepth(5);
      s.play({ key: 'fragment_spin', startFrame: (f.x + f.y) % 4 });
      this.frags.set(f.y * this.grid.cols + f.x, s);
    }

    this.player = new Player(this, this.grid, this.maze.spawn, characterDef(this, this.ch), this.ch);
    this.lastPT = -1;
    this.updatePlayerField();
    this.abilities = new Abilities(this);
    this.aimGfx = this.add.graphics().setDepth(45);

    this.level.enemies.forEach((type, i) => this.spawnQueue.push({ type, t: 1.2 + i * this.level.spawnInterval }));

    // atmosphere overlays (screen-space)
    this.add.image(L.W / 2, L.H / 2, 'vignette').setScrollFactor(0).setDisplaySize(L.W * 1.1, L.H * 1.05).setDepth(100).setAlpha(0.9);
    this.add.tileSprite(0, 0, L.W, L.H, 'scanlines').setOrigin(0).setScrollFactor(0).setDepth(101).setAlpha(0.6);

    this.setupKeyboard();
    this.scene.launch('UI', { gs: this });
    this.ui = this.scene.get('UI');
    this.events.once('shutdown', () => this.cleanup());
    this.ready = false;
    this.events.once('ui-ready', () => this.beginLevel());
  }

  buildBackdrop() {
    const L = Layout, th = this.level.theme;
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x000000, 0.5).fillRect(-6, -6, MAZE_W + 12, MAZE_H + 12);
    g.lineStyle(1, th.neon, 0.35).strokeRect(-5.5, -5.5, MAZE_W + 11, MAZE_H + 11);
    g.lineStyle(1, th.neon, 0.12).strokeRect(-8.5, -8.5, MAZE_W + 17, MAZE_H + 17);
    this.motes = this.add.particles(0, 0, 'fx_dot', {
      x: { min: -L.mazeX, max: L.W - L.mazeX }, y: { min: -L.mazeY, max: L.H - L.mazeY },
      lifespan: 4000, speedY: { min: -14, max: -4 }, speedX: { min: -5, max: 5 },
      scale: { min: 0.4, max: 1 }, alpha: { start: 0, end: 0.7, ease: 'Sine.easeInOut' }, frequency: 120,
      tint: [th.mote, COLORS.purple], blendMode: 'ADD',
    }).setDepth(3);
  }

  setupKeyboard() {
    const kb = this.input.keyboard;
    if (!kb) return;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,J,K,L,ESC,P');
    kb.on('keydown-J', () => this.castKey('red'));
    kb.on('keydown-K', () => this.castKey('blue'));
    kb.on('keydown-L', () => this.castKey('purple'));
    kb.on('keydown-ESC', () => this.pauseGame());
    kb.on('keydown-P', () => this.pauseGame());
  }
  castKey(kind) { Audio.unlock(); this.abilities.cast(kind, null); }
  keyboardDir() {
    const k = this.keys;
    if (!k) return null;
    if (k.LEFT.isDown || k.A.isDown) return { x: -1, y: 0 };
    if (k.RIGHT.isDown || k.D.isDown) return { x: 1, y: 0 };
    if (k.UP.isDown || k.W.isDown) return { x: 0, y: -1 };
    if (k.DOWN.isDown || k.S.isDown) return { x: 0, y: 1 };
    return null;
  }

  // ---- level flow ------------------------------------------------------------
  beginLevel() {
    if (this.level.boss) {
      Audio.playMusic('boss');
      this.bossIntro();
    } else {
      Audio.playMusic('game');
      this.readyGo();
    }
  }
  readyGo() {
    this.state = 'intro';
    this.ui.banner(this.mode === 'campaign' ? `LEVEL ${this.levelNum}` : `WAVE ${this.levelNum}`, this.level.name, this.level.theme.neon, 1100);
    Audio.play('ready');
    this.time.delayedCall(1150, () => {
      this.ui.banner('GO!', '', COLORS.turquoise, 500, 3);
      Audio.play('pickup');
      this.state = 'play';
    });
  }
  bossIntro() {
    const b = this.level.boss;
    const gate = this.maze.gates[0];
    this.boss = this.spawnEnemy('boss', gate, { hp: b.hp, tint: b.tint, silent: true });
    this.boss.attackT = 4;
    const cam = this.cameras.main;
    cam.pan(this.boss.x, this.boss.y, 600, 'Sine.easeInOut');
    cam.zoomTo(1.6, 600, 'Sine.easeInOut');
    this.time.delayedCall(450, () => {
      Audio.play('boss');
      vibrate([100, 60, 200]);
      this.fx.shake(0.012, 900);
      this.fx.flash(COLORS.danger, 300, 0.6);
      this.fx.ring(this.boss.x, this.boss.y, COLORS.danger, 70, 700);
      this.ui.bossBanner('SPECIAL GRADE CURSE', b.name);
    });
    this.time.delayedCall(2500, () => {
      cam.pan(this.camHome.x, this.camHome.y, 500, 'Sine.easeInOut');
      cam.zoomTo(1, 500, 'Sine.easeInOut');
    });
    this.time.delayedCall(3050, () => this.readyGo());
  }

  // ---- main loop ---------------------------------------------------------------
  update(time, delta) {
    const realDt = Math.min(delta, 50) / 1000;
    this.fx.update(time);
    const dt = realDt * this.fx.timeScale;
    // read the joystick directly: the UI scene updates after this one, so its copy is a frame old
    this.player.desired = this.keyboardDir() || (this.ui?.joy ? this.ui.joy.dir : this.touchDir);

    if (this.state === 'intro') {
      for (const e of this.enemies) if (e.state === 'spawning') e.update(dt);
      this.player.sync();
      this.player.animate();
      return;
    }
    if (this.state === 'dying' || this.state === 'cleared' || this.state === 'over') {
      this.abilities.update(dt, realDt);
      return;
    }

    this.player.update(dt, this.stats.speed);
    this.player.glow.setTint(this.player.speedBuff > 0 ? 0xfff36a : this.abilities.cdBoost > 0 ? COLORS.purple : this.ch.glow);
    this.updatePlayerField();
    this.collectAt(this.player.tileX, this.player.tileY);

    // spawning
    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      const q = this.spawnQueue[i];
      q.t -= dt;
      if (q.t <= 0) {
        this.spawnQueue.splice(i, 1);
        this.spawnEnemy(q.type, this.nextGate());
      }
    }

    // enemies + contact damage
    const p = this.player;
    for (const e of this.enemies) {
      e.update(dt);
      if (e.state === 'move' && !p.dead && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + 5) this.hurtPlayer();
    }
    if (this.enemies.some((e) => e.state === 'dead')) this.enemies = this.enemies.filter((e) => e.state !== 'dead');

    this.abilities.update(dt, realDt);
    this.updatePickups(dt);

    if (this.combo.t > 0) { this.combo.t -= dt; if (this.combo.t <= 0) this.combo.count = 0; }
  }

  updatePlayerField() {
    const k = this.player.tileY * this.grid.cols + this.player.tileX;
    if (k !== this.lastPT) { this.lastPT = k; this.playerField = this.grid.distanceField(this.player.tileX, this.player.tileY); }
  }

  collectAt(tx, ty) {
    const k = ty * this.grid.cols + tx;
    const s = this.frags.get(k);
    if (!s) return;
    this.frags.delete(k);
    this.fx.burst(s.x, s.y, 0xc79cff, 3);
    s.destroy();
    this.addScore(BAL.fragmentScore);
    Save.data.stats.fragments++;
    Audio.play('collect');
    if (this.frags.size === 0) {
      if (!this.level.boss) this.levelClear();
      else { this.addScore(2000); this.fx.text(this.player.x, this.player.y - 20, 'ALL FRAGMENTS +2000', COLORS.gold, 1, 24, 1200); Audio.play('pickup'); }
    }
  }

  addScore(n) { this.run.score += Math.round(n); }

  nextGate() { const g = this.maze.gates[this.gateIdx++ % this.maze.gates.length]; return g; }

  spawnEnemy(type, tile, o = {}) {
    const e = new Enemy(this, type, tile, {
      speedFactor: this.level.speedFactor,
      randomness: this.mode === 'campaign' ? Math.max(0.03, 0.22 - this.levelNum * 0.01) : Math.max(0.03, 0.15 - this.levelNum * 0.01),
      hp: o.hp, tint: o.tint,
    });
    e.summoned = !!o.summoned;
    if (type === 'armored') e.maxHp = e.hp = e.cfg.hp + Math.floor(this.levelNum / 8);
    this.enemies.push(e);
    this.fx.ring(e.x, e.y, COLORS.purple, 18, 500);
    this.fx.burst(e.x, e.y, COLORS.purple, 10);
    if (!o.silent) Audio.play('spawn');
    return e;
  }

  // ---- combat callbacks -------------------------------------------------------
  damageEnemy(e, amount, source, continuous = false) {
    const killed = e.damage(amount, !continuous);
    if (killed) { this.killEnemy(e, source); return true; }
    if (!continuous) {
      Audio.play(e.type === 'armored' || e.isBoss ? 'armor' : 'hit');
      this.fx.burst(e.x, e.y, 0xffffff, 4);
      this.fx.text(e.x, e.y - 10, Math.round(amount * 10) / 10 + '', 0xffffff, 1, 10, 450);
    } else if (Math.random() < 0.15) this.fx.burst(e.x, e.y, COLORS.blue, 1);
    return false;
  }

  killEnemy(e, source) {
    this.combo.count = this.combo.t > 0 ? this.combo.count + 1 : 1;
    this.combo.t = BAL.combo.window;
    const mult = Math.min(BAL.combo.max, this.combo.count);
    this.run.maxCombo = Math.max(this.run.maxCombo, mult);
    const pts = e.cfg.score * mult;
    this.addScore(pts);
    this.levelCoins += e.cfg.coins;
    this.levelKills++;
    this.run.kills++;
    Save.data.stats.kills++;
    const col = DEATH_COLORS[e.type];
    this.fx.burst(e.x, e.y, col, e.isBoss ? 60 : 18, 'big');
    this.fx.burst(e.x, e.y, 0xffffff, 6);
    this.fx.smoke(e.x, e.y, col, e.isBoss ? 16 : 5);
    this.fx.ring(e.x, e.y, col, e.isBoss ? 90 : 22, e.isBoss ? 800 : 300);
    this.fx.light(e.x, e.y, col, e.isBoss ? 5 : 1.6, 350);
    this.fx.text(e.x, e.y - 8, '+' + pts, mult > 1 ? COLORS.gold : 0xffffff, 1, 16, 800);
    if (mult > 1) {
      this.fx.text(e.x, e.y - 18, `COMBO X${mult}`, COLORS.turquoise, mult >= 4 ? 2 : 1, 22, 900);
      Audio.play('combo', { combo: mult });
      this.ui?.comboPulse(mult);
    }
    Audio.play('kill', { combo: mult });
    vibrate(e.isBoss ? [80, 40, 160] : 20);
    if (source !== 'purple') this.fx.shake(0.004, 90);
    e.destroy();

    if (e.isBoss) return this.bossDefeated(e);
    if (Math.random() < BAL.pickups.dropChance) this.spawnPickup({ x: e.mover.tileX, y: e.mover.tileY });
    if (this.level.respawn && !e.summoned) this.spawnQueue.push({ type: e.type, t: BAL.respawnDelay(this.levelNum) });
  }

  bossDefeated(b) {
    Save.data.stats.bossesDefeated++;
    this.fx.slowmo(0.2, 1200);
    this.fx.flash(0xffffff, 500, 0.9);
    this.fx.shake(0.02, 900);
    Audio.play('explode');
    Audio.play('purple');
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 140, () => {
      this.fx.burst(b.x + Phaser.Math.Between(-20, 20), b.y + Phaser.Math.Between(-20, 20), [COLORS.danger, COLORS.purple, 0xffffff][i % 3], 24, 'big');
    });
    // the curse's domain collapses: minions dissolve
    for (const e of this.enemies) if (e.active && e !== b) { this.fx.burst(e.x, e.y, DEATH_COLORS[e.type], 14, 'big'); this.addScore(e.cfg.score); e.destroy(); }
    this.spawnQueue = [];
    this.boss = null;
    this.time.delayedCall(900, () => this.levelClear());
  }

  bossShoot(boss, enraged) {
    const n = enraged ? 8 : 4, off = enraged ? 0 : (Math.random() < 0.5 ? 0 : Math.PI / 4);
    for (let i = 0; i < n; i++) {
      const a = off + (i * Math.PI * 2) / n;
      this.abilities.spawnBossOrb(boss.x, boss.y, Math.cos(a) * 72, Math.sin(a) * 72);
    }
    this.fx.ring(boss.x, boss.y, COLORS.danger, 30, 300);
    Audio.play('bossShot');
  }
  bossSummon(boss) {
    if (this.enemies.length >= 7) return;
    for (let i = 0; i < 2; i++) this.spawnEnemy('lesser', { x: boss.mover.tileX, y: boss.mover.tileY }, { summoned: true });
  }

  hurtPlayer() {
    const p = this.player;
    if (p.invuln > 0 || p.dead || this.abilities.charge || this.state !== 'play') return;
    this.run.lives--;
    this.hitThisLevel = true;
    this.combo.count = 0; this.combo.t = 0;
    Audio.play('hurt');
    vibrate([120]);
    this.fx.shake(0.012, 260);
    this.fx.flash(COLORS.red, 200, 0.6);
    this.fx.burst(p.x, p.y - 6, 0x62fff2, 14);
    if (this.run.lives <= 0) this.playerDeath();
    else p.hurt();
  }

  playerDeath() {
    this.state = 'dying';
    this.player.die();
    Audio.stopMusic();
    Audio.play('death');
    this.fx.slowmo(0.4, 900);
    this.cameras.main.zoomTo(1.25, 900, 'Sine.easeInOut');
    this.cameras.main.pan(this.player.x, this.player.y, 900, 'Sine.easeInOut');
    this.time.delayedCall(1800, () => this.gameOver());
  }

  gameOver() {
    this.state = 'over';
    Save.addCoins(this.levelCoins);
    this.run.coins += this.levelCoins;
    const rank = Save.submitScore(this.mode, { score: this.run.score, reached: this.levelNum });
    Audio.play('gameOver');
    this.scene.pause();
    this.scene.launch('Result', {
      type: 'over', mode: this.mode, level: this.levelNum, score: this.run.score, kills: this.run.kills,
      coins: this.run.coins, newHigh: rank === 0 && this.run.score > 0, rank, maxCombo: this.run.maxCombo,
    });
  }

  levelClear() {
    if (this.state !== 'play') return;
    this.state = 'cleared';
    this.player.victory();
    Audio.stopMusic();
    Audio.play('levelComplete');
    vibrate([40, 40, 40]);
    for (const e of this.enemies) if (e.active) { this.fx.burst(e.x, e.y, DEATH_COLORS[e.type], 12); e.destroy(); }
    this.enemies = [];
    this.spawnQueue = [];
    const clearBonus = (this.mode === 'campaign' ? 1000 + this.levelNum * 100 : 800 + this.levelNum * 120);
    const noHitBonus = this.hitThisLevel ? 0 : 1500;
    this.addScore(clearBonus + noHitBonus);
    const coinBonus = this.mode === 'campaign' ? 10 + this.levelNum * 2 : 8 + this.levelNum;
    this.levelCoins += coinBonus + (this.hitThisLevel ? 0 : 5);
    Save.addCoins(this.levelCoins);
    this.run.coins += this.levelCoins;
    if (this.mode === 'campaign') {
      Save.unlock(Math.min(LEVEL_COUNT, this.levelNum + 1));
      const best = Save.data.bestLevelScore[this.levelNum] || 0;
      if (this.run.score > best) Save.data.bestLevelScore[this.levelNum] = this.run.score;
      if (this.levelNum === LEVEL_COUNT) Save.data.campaignComplete = true;
    }
    Save.persist();
    this.fx.ring(this.player.x, this.player.y, COLORS.turquoise, 80, 900);
    this.fx.burst(this.player.x, this.player.y, COLORS.turquoise, 30, 'big');
    this.ui.banner(this.level.boss ? 'CURSE EXORCISED' : 'STAGE CLEAR', '', COLORS.turquoise, 1500, 2);
    const finalCampaign = this.mode === 'campaign' && this.levelNum === LEVEL_COUNT;
    if (finalCampaign) Save.submitScore('campaign', { score: this.run.score, reached: LEVEL_COUNT + 1 });
    this.time.delayedCall(1700, () => {
      this.scene.pause();
      this.scene.launch('Result', {
        type: finalCampaign ? 'victory' : 'clear', mode: this.mode, level: this.levelNum, score: this.run.score,
        kills: this.levelKills, coinsEarned: this.levelCoins, clearBonus, noHitBonus, maxCombo: this.run.maxCombo,
        fragments: this.fragTotal - this.frags.size, fragTotal: this.fragTotal, run: { ...this.run },
      });
    });
  }

  // ---- pickups ------------------------------------------------------------------
  updatePickups(dt) {
    this.pickupT -= dt;
    if (this.pickupT <= 0) {
      this.pickupT = BAL.pickups.every;
      const p = this.player;
      const cands = this.grid.floorTiles().filter((t) => Math.abs(t.x - p.tileX) + Math.abs(t.y - p.tileY) >= 6 && !(t.x >= 6 && t.x <= 10 && t.y >= 8 && t.y <= 10));
      if (cands.length) this.spawnPickup(cands[Math.floor(Math.random() * cands.length)]);
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      k.life -= dt;
      k.spr.y = k.baseY + Math.sin(k.life * 5) * 1.5;
      if (k.life < 3) k.spr.setAlpha(Math.floor(k.life * 8) % 2 ? 0.3 : 1);
      if (this.player.tileX === k.tx && this.player.tileY === k.ty) { this.applyPickup(k); k.life = 0; }
      if (k.life <= 0) { k.spr.destroy(); k.glow.destroy(); this.pickups.splice(i, 1); }
    }
  }
  spawnPickup(tile) {
    if (this.pickups.length >= 3 || this.pickups.some((k) => k.tx === tile.x && k.ty === tile.y)) return;
    const types = ['speed', 'cooldown'];
    if (this.run.lives < this.stats.maxLives) types.push('heart', 'heart');
    const type = types[Math.floor(Math.random() * types.length)];
    const x = tile.x * TILE + TILE / 2, y = tile.y * TILE + TILE / 2;
    const color = type === 'heart' ? 0xff2d55 : type === 'speed' ? COLORS.turquoise : COLORS.purple;
    const glow = this.add.image(x, y, 'fx_glow').setTint(color).setBlendMode('ADD').setAlpha(0.5).setDepth(6);
    const spr = this.add.sprite(x, y, 'pickup_' + type).play('pickup_' + type + '_idle').setDepth(7);
    this.fx.ring(x, y, color, 14, 400);
    this.pickups.push({ type, tx: tile.x, ty: tile.y, spr, glow, baseY: y, life: BAL.pickups.life });
  }
  applyPickup(k) {
    const p = this.player;
    Audio.play('pickup');
    vibrate(30);
    if (k.type === 'heart') {
      if (this.run.lives < this.stats.maxLives) { this.run.lives++; this.fx.text(p.x, p.y - 16, '+1 LIFE', 0xff6a8a); }
      else { this.addScore(500); this.fx.text(p.x, p.y - 16, '+500', COLORS.gold); }
    } else if (k.type === 'speed') {
      p.speedBuff = BAL.pickups.speedTime;
      this.fx.text(p.x, p.y - 16, 'SPEED UP!', COLORS.turquoise);
    } else {
      this.abilities.boostCooldowns(BAL.pickups.cdTime);
      this.fx.text(p.x, p.y - 16, 'COOLDOWN RUSH!', 0xd79bff);
    }
    this.fx.burst(k.spr.x, k.spr.y, 0xffffff, 12);
  }

  // ---- aim indicator for drag-to-aim -------------------------------------------
  showAim(kind, dir) {
    const g = this.aimGfx;
    g.clear();
    if (!dir) return;
    const color = this.ch.slots[kind].color;
    const p = this.player;
    const king = this.ch.id === 'king';
    const len = kind === 'blue' && !king ? 4 * TILE : kind === 'red' && king ? 36 : 70;
    for (let i = 1; i <= 8; i++) {
      const t = (i / 8) * len;
      g.fillStyle(color, 1 - i / 10).fillRect(p.x + dir.x * t - 1, p.y - 4 + dir.y * t - 1, 3, 3);
    }
    if (kind === 'blue' && !king) g.lineStyle(1, color, 0.6).strokeCircle(p.x + dir.x * len, p.y + dir.y * len, this.stats.blueRadius);
  }

  // ---- pause / restart / quit -----------------------------------------------------
  pauseGame() {
    if (!this.scene.isActive() || this.state === 'over' || this.state === 'cleared' || this.state === 'dying') return;
    if (this.scene.isActive('Pause') || this.scene.isActive('Result')) return;
    this.ui?.releaseAll();
    this.scene.pause();
    this.scene.pause('UI');
    this.scene.launch('Pause');
    Audio.play('click');
  }
  resumeGame() {
    this.scene.stop('Pause');
    this.scene.resume('UI');
    this.scene.resume();
    this.ui?.releaseAll();
  }
  restartLevel() {
    this.scene.stop('Pause');
    this.scene.stop('Result');
    this.scene.stop('UI');
    this.scene.start('Game', { mode: this.mode, level: this.levelNum, run: this.mode === 'campaign' ? { ...this.startRun, lives: null } : null });
  }
  quitToMenu() {
    this.scene.stop('Pause');
    this.scene.stop('Result');
    this.scene.stop('UI');
    this.scene.start('Menu');
  }
  cleanup() {
    this.abilities?.destroy();
    this.input.keyboard?.removeAllListeners();
    this.tweens.timeScale = 1;
  }
}

