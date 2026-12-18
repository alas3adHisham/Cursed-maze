// Animated main menu.
import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { Layout } from '../ui/layout.js';
import { text, button, backdrop, coinBadge, menuNav, fadeTo } from '../ui/widgets.js';
import { Save } from '../storage/save.js';
import { Audio } from '../audio/audio.js';
import { LEVEL_COUNT } from '../levels/levels.js';
import { currentCharacter, characterDef } from '../config/characters.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }
  create() {
    const { W, H, safeTop, safeBottom } = Layout;
    this.cameras.main.fadeIn(250);
    backdrop(this, COLORS.purple);
    Audio.playMusic('menu');

    coinBadge(this, 12, safeTop + 12, Save.data.coins);

    // title with layered neon glow
    const ty = safeTop + 44;
    const glow1 = text(this, W / 2 + 1, ty + 1, 'CURSED', { scale: 5, color: 0x5a12a8 });
    const t1 = text(this, W / 2, ty, 'CURSED', { scale: 5, color: 0xe6c2ff });
    const glow2 = text(this, W / 2 + 1, ty + 45, 'MAZE', { scale: 5, color: 0x0a6a62 });
    const t2 = text(this, W / 2, ty + 44, 'MAZE', { scale: 5, color: COLORS.turquoise });
    const halo = this.add.image(W / 2, ty + 20, 'fx_glow').setTint(COLORS.purple).setBlendMode('ADD').setDisplaySize(W * 1.1, 120).setAlpha(0.35);
    this.tweens.add({ targets: [t1, t2, glow1, glow2], y: '-=3', duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: halo, alpha: 0.18, duration: 1100, yoyo: true, repeat: -1 });
    this.time.addEvent({ delay: 2600, loop: true, callback: () => {
      // occasional glitch flicker
      this.tweens.add({ targets: [t1, t2], alpha: 0.3, x: '+=2', duration: 40, yoyo: true, repeat: 2 });
    } });
    const ch = currentCharacter();
    text(this, W / 2, ty + 76, ch.id === 'king' ? 'THE KING OF CURSES ENTERS THE MAZE' : 'A SORCERER AGAINST THE CURSES', { color: 0x8a84b0 });

    // animated sorcerer
    const sy = ty + 132;
    const aura = this.add.image(W / 2, sy - 6, 'fx_glow').setTint(ch.glow).setBlendMode('ADD').setScale(3).setAlpha(0.3);
    this.tweens.add({ targets: aura, scale: 3.6, alpha: 0.15, duration: 1400, yoyo: true, repeat: -1 });
    const orbit = this.add.particles(W / 2, sy - 10, 'fx_dot', {
      emitZone: { type: 'edge', source: new Phaser.Geom.Circle(0, 0, 40), quantity: 60 },
      lifespan: 1400, speed: { min: 4, max: 16 }, scale: { start: 1.5, end: 0 }, frequency: 60,
      tint: ch.id === 'king' ? [0xff2a3d, 0xb3001b, 0xffffff] : [COLORS.purple, COLORS.turquoise, COLORS.red, COLORS.blue], blendMode: 'ADD',
    });
    void orbit;
    const hk = ch.key;
    const hero = this.add.sprite(W / 2, sy, hk).setScale(3 * (characterDef(this, ch).scale || 1)).play(hk + '_idle_down');
    hero.setInteractive({ useHandCursor: true }).on('pointerup', () => this.go('Character'));
    const casts = ['red', 'blue', 'purple'];
    let ci = 0;
    this.time.addEvent({ delay: 3200, loop: true, callback: () => {
      const k = casts[ci++ % 3];
      hero.play(hk + '_cast_' + k);
      hero.once('animationcomplete', () => hero.play(hk + '_idle_down'));
      const col = ch.slots[k].color;
      const burst = this.add.particles(W / 2, sy - 10, 'fx_spark', { speed: { min: 40, max: 140 }, lifespan: 600, scale: { start: 1.4, end: 0 }, tint: col, blendMode: 'ADD', emitting: false });
      this.time.delayedCall(k === 'purple' ? 450 : 120, () => burst.explode(24));
      this.time.delayedCall(1400, () => burst.destroy());
    } });

    // buttons
    const lvl = Math.min(Save.data.unlocked, LEVEL_COUNT);
    const items = [
      ['PLAY  LV ' + lvl, () => this.go('Game', { mode: 'campaign', level: lvl }), COLORS.purple],
      ['ENDLESS MODE', () => this.go('Game', { mode: 'endless', level: 1 }), COLORS.red],
      ['CHARACTER', () => this.go('Character'), 0xff3b4e],
      ['LEVEL SELECT', () => this.go('LevelSelect'), COLORS.turquoise],
      ['UPGRADES', () => this.go('Shop', { back: 'Menu' }), COLORS.gold],
      ['HOW TO PLAY', () => this.go('HowTo'), COLORS.blue],
      ['SETTINGS', () => this.go('Settings'), 0x8a84b0],
      ['HIGH SCORES', () => this.go('HighScores'), 0xff3f8e],
    ];
    const areaTop = sy + 50, areaBot = H - safeBottom - 20;
    const gap = Math.min(36, (areaBot - areaTop) / (items.length - 0.5));
    const y0 = areaTop + Math.max(0, (areaBot - areaTop - gap * (items.length - 1)) / 2 - 8);
    const btns = items.map(([label, fn, c], i) => {
      const b = button(this, W / 2, y0 + i * gap, 176, Math.min(26, gap - 5), label, fn, { color: c });
      b.items.filter((it) => it !== b.glow).forEach((it) => { it.setAlpha(0); this.tweens.add({ targets: it, alpha: 1, delay: 120 + i * 60, duration: 250 }); });
      return b;
    });
    menuNav(this, btns);
    text(this, W - 4, H - safeBottom - 5, 'V1.0', { ox: 1, color: 0x4a4570 });
    this.input.once('pointerdown', () => Audio.unlock());
    this.input.keyboard?.once('keydown', () => Audio.unlock());
  }
  go(key, data) { fadeTo(this, key, data); }
}
