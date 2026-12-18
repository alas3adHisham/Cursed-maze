// HUD (score, high score, lives, level, pause) + touch controls (joystick, ability buttons).
// Runs in parallel on top of the Game scene; supports full multitouch.
import Phaser from 'phaser';
import { FONT, COLORS, MAZE_W, MAZE_H } from '../config/constants.js';
import { Layout } from '../ui/layout.js';
import { Joystick } from '../controls/Joystick.js';
import { AbilityButton } from '../controls/AbilityButton.js';
import { Save } from '../storage/save.js';
import { Audio, vibrate } from '../audio/audio.js';

const pad = (n, l = 6) => String(Math.max(0, Math.floor(n))).padStart(l, '0');

export class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  create(data) {
    this.gs = data.gs;
    const L = Layout, W = L.W, gs = this.gs;
    const th = gs.level.theme;
    this.input.addPointer(4);

    // ---- HUD ----
    const hud = this.add.graphics();
    hud.fillStyle(0x05040c, 0.92).fillRect(0, 0, W, L.hudY + 30);
    hud.fillStyle(th.neon, 0.7).fillRect(0, L.hudY + 30, W, 1);
    hud.fillStyle(th.neon, 0.15).fillRect(0, L.hudY + 31, W, 2);
    const r1 = L.hudY + 8, r2 = L.hudY + 21;
    this.add.bitmapText(6, r1, FONT, 'SCORE').setOrigin(0, 0.5).setTint(0x8a84b0);
    this.scoreT = this.add.bitmapText(38, r1, FONT, '000000').setOrigin(0, 0.5);
    this.add.bitmapText(W / 2 + 6, r1, FONT, 'HI').setOrigin(0, 0.5).setTint(0x8a84b0);
    this.hiT = this.add.bitmapText(W / 2 + 22, r1, FONT, '000000').setOrigin(0, 0.5).setTint(COLORS.gold);
    this.hearts = [];
    for (let i = 0; i < 5; i++) this.hearts.push(this.add.image(10 + i * 10, r2, 'icon_heart'));
    const lvl = gs.mode === 'campaign' ? `LV ${gs.levelNum}` : `WAVE ${gs.levelNum}`;
    this.levelT = this.add.bitmapText(W / 2 - 8, r2, FONT, lvl).setOrigin(0.5).setTint(th.neon);
    this.fragIcon = this.add.sprite(W - 66, r2, 'fragment').play('fragment_spin');
    this.fragT = this.add.bitmapText(W - 59, r2, FONT, '0').setOrigin(0, 0.5).setTint(0xd29bff);
    this.comboT = this.add.bitmapText(W / 2 + 34, r2, FONT, '').setOrigin(0.5).setTint(COLORS.gold);
    this.pauseBtn = this.add.image(W - 14, L.hudY + 15, 'btn_base').setScale(0.55).setTint(0x8a84b0);
    this.add.image(W - 14, L.hudY + 15, 'icon_pause');
    this.fpsT = this.add.bitmapText(4, L.H - 10, FONT, '').setOrigin(0, 0.5).setTint(0x55ff88).setVisible(Save.settings.showFps);

    // boss health bar (over the maze's top border)
    this.bossGfx = this.add.graphics().setDepth(5);
    this.bossName = this.add.bitmapText(W / 2, L.mazeY - 1, FONT, '').setOrigin(0.5).setTint(COLORS.danger).setDepth(6);

    // ---- controls ----
    const cy = L.controlsY;
    const ctl = this.add.graphics();
    ctl.fillStyle(0x05040c, 0.55).fillRect(0, L.mazeBottom + 8, W, L.H - L.mazeBottom - 8);
    ctl.fillStyle(th.neon, 0.25).fillRect(0, L.mazeBottom + 8, W, 1);
    this.joy = new Joystick(this, 62, cy - 66, { x: 0, y: L.mazeBottom - 30, w: W * 0.5, h: L.H - (L.mazeBottom - 30) });
    this.buttons = [
      new AbilityButton(this, W - 116, cy - 40, 'red', gs.ch.slots.red.color, false, 'J', gs.ch.slots.red.icon),
      new AbilityButton(this, W - 104, cy - 108, 'blue', gs.ch.slots.blue.color, false, 'K', gs.ch.slots.blue.icon),
      new AbilityButton(this, W - 46, cy - 70, 'purple', gs.ch.slots.purple.color, true, 'L', gs.ch.slots.purple.icon),
    ];

    // ---- banners ----
    this.bannerBg = this.add.graphics().setDepth(20);
    this.bannerT = this.add.bitmapText(W / 2, L.mazeY + MAZE_H / 2 - 8, FONT, '').setOrigin(0.5).setDepth(21);
    this.bannerSub = this.add.bitmapText(W / 2, L.mazeY + MAZE_H / 2 + 14, FONT, '').setOrigin(0.5).setDepth(21);

    // ---- input routing ----
    this.input.on('pointerdown', (p) => this.onDown(p));
    this.input.on('pointermove', (p) => this.onMove(p));
    this.input.on('pointerup', (p) => this.onUp(p));
    this.input.on('pointerupoutside', (p) => this.onUp(p));
    gs.events.emit('ui-ready');
  }

  onDown(p) {
    Audio.unlock();
    if (Math.hypot(p.x - this.pauseBtn.x, p.y - this.pauseBtn.y) < 18) { this.gs.pauseGame(); return; }
    for (const b of this.buttons) {
      if (b.pointerId == null && b.hit(p)) {
        b.pointerId = p.id;
        b.start = { x: p.x, y: p.y };
        b.dragDir = null;
        b.pressFx();
        vibrate(8);
        if (!Save.settings.dragAim) { this.gs.abilities.cast(b.kind, null); b.pointerId = null; }
        return;
      }
    }
    if (this.joy.pointerId == null && this.joy.zoneContains(p)) this.joy.start(p);
  }
  onMove(p) {
    this.joy.move(p);
    for (const b of this.buttons) {
      if (b.pointerId !== p.id) continue;
      const dx = p.x - b.start.x, dy = p.y - b.start.y;
      if (Math.hypot(dx, dy) > 16) {
        b.dragDir = new Phaser.Math.Vector2(dx, dy).normalize();
        this.gs.showAim(b.kind, b.dragDir);
      } else if (b.dragDir) { b.dragDir = null; this.gs.showAim(b.kind, null); }
    }
  }
  onUp(p) {
    this.joy.end(p);
    for (const b of this.buttons) {
      if (b.pointerId !== p.id) continue;
      b.pointerId = null;
      this.gs.showAim(b.kind, null);
      this.gs.abilities.cast(b.kind, b.dragDir || null);
      b.dragDir = null;
    }
  }
  releaseAll() {
    this.joy?.end();
    this.buttons?.forEach((b) => { b.pointerId = null; b.dragDir = null; });
    if (this.gs) { this.gs.touchDir = null; this.gs.showAim('red', null); }
  }

  banner(title, sub, color, ms, scale = 3) {
    const L = Layout, y = L.mazeY + MAZE_H / 2;
    this.tweens.killTweensOf([this.bannerT, this.bannerSub, this.bannerBg]);
    this.bannerBg.clear().fillStyle(0x000000, 0.65).fillRect(0, y - 26, L.W, sub ? 52 : 40);
    this.bannerBg.fillStyle(color, 0.8).fillRect(0, y - 26, L.W, 1).fillRect(0, y + (sub ? 25 : 13), L.W, 1);
    this.bannerT.setText(title).setTint(color).setScale(scale).setY(sub ? y - 8 : y - 6).setAlpha(1);
    this.bannerSub.setText(sub || '').setTint(0xffffff).setAlpha(1);
    this.bannerBg.setAlpha(1);
    this.bannerT.setScale(scale * 1.6);
    this.tweens.add({ targets: this.bannerT, scale, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: [this.bannerT, this.bannerSub, this.bannerBg], alpha: 0, delay: ms, duration: 250 });
  }
  bossBanner(title, name) {
    this.banner(title, name, COLORS.danger, 1900, 2);
    this.tweens.add({ targets: this.bannerT, alpha: 0.4, duration: 120, yoyo: true, repeat: 5 });
  }
  comboPulse(mult) {
    this.comboT.setText(`X${mult}`).setScale(2).setAlpha(1);
    this.tweens.killTweensOf(this.comboT);
    this.tweens.add({ targets: this.comboT, scale: 1, duration: 200, ease: 'Back.easeOut' });
  }

  update(time, delta) {
    const gs = this.gs;
    if (!gs || !gs.player) return;
    const dt = delta / 1000;
    gs.touchDir = this.joy.dir;
    const run = gs.run;
    this.scoreT.setText(pad(run.score));
    this.hiT.setText(pad(Math.max(Save.topScore(gs.mode), run.score)));
    const maxL = gs.stats.maxLives;
    this.hearts.forEach((h, i) => h.setVisible(i < Math.max(maxL, run.lives)).setTexture(i < run.lives ? 'icon_heart' : 'icon_heart_empty'));
    this.fragT.setText(String(gs.frags.size));
    if (gs.combo.t <= 0 && this.comboT.text) this.comboT.setAlpha(Math.max(0, this.comboT.alpha - dt * 3));
    const ab = gs.abilities;
    for (const b of this.buttons) b.update(dt, ab.cd[b.kind], ab.maxCd(b.kind), !!ab.charge || gs.state !== 'play');
    if (this.fpsT.visible) this.fpsT.setText(Math.round(this.game.loop.actualFps) + ' FPS');

    // boss bar
    const g = this.bossGfx;
    g.clear();
    const boss = gs.boss;
    if (boss && boss.alive && gs.state !== 'intro') {
      const L = Layout, x = L.mazeX + 50, w = MAZE_W - 100, y = L.mazeY + 10;
      const f = Math.max(0, boss.hp / boss.maxHp);
      g.fillStyle(0x000000, 0.8).fillRect(x - 1, y - 1, w + 2, 6);
      g.fillStyle(0x3a0010, 1).fillRect(x, y, w, 4);
      g.fillStyle(f < 0.5 ? 0xff7a2a : COLORS.danger, 1).fillRect(x, y, Math.round(w * f), 4);
      g.fillStyle(0xffffff, 0.5).fillRect(x, y, Math.round(w * f), 1);
      this.bossName.setText(gs.level.boss.name).setY(y - 5);
    } else this.bossName.setText('');
  }
}
