// Overlay scenes drawn above gameplay: pause menu and the result screens
// (level complete, game over, campaign victory).
import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { Layout } from '../ui/layout.js';
import { text, button, toggle, menuNav, coinBadge } from '../ui/widgets.js';
import { Save } from '../storage/save.js';
import { Audio } from '../audio/audio.js';
import { currentCharacter, characterDef } from '../config/characters.js';
import { LEVEL_COUNT } from '../levels/levels.js';

function dim(scene, alpha = 0.75) {
  const { W, H } = Layout;
  const g = scene.add.graphics();
  g.fillStyle(0x02010a, alpha).fillRect(0, 0, W, H);
  g.setAlpha(0);
  scene.tweens.add({ targets: g, alpha: 1, duration: 150 });
  return g;
}
function panel(scene, cx, cy, w, h, color) {
  return scene.add.nineslice(cx, cy, 'panel', undefined, w, h, 6, 6, 6, 6).setTint(color);
}

export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }
  create() {
    const { W, H } = Layout;
    const gs = this.scene.get('Game');
    dim(this);
    panel(this, W / 2, H / 2, 220, 300, COLORS.purple);
    text(this, W / 2, H / 2 - 128, 'PAUSED', { scale: 3, color: 0xe6c2ff });
    const y0 = H / 2 - 90, g = 30;
    const set = (k) => (v) => { Save.setSetting(k, v); if (k === 'music') v ? Audio.refreshMusic(gs.level?.boss ? 'boss' : 'game') : Audio.stopMusic(); };
    const btns = [
      button(this, W / 2, y0, 180, 24, 'RESUME', () => gs.resumeGame(), { color: COLORS.turquoise }),
      button(this, W / 2, y0 + g, 180, 24, 'RESTART LEVEL', () => gs.restartLevel(), { color: COLORS.gold }),
      toggle(this, W / 2, y0 + g * 2, 180, 'SOUND', () => Save.settings.sound, set('sound')),
      toggle(this, W / 2, y0 + g * 3, 180, 'MUSIC', () => Save.settings.music, set('music')),
      toggle(this, W / 2, y0 + g * 4, 180, 'VIBRATION', () => Save.settings.vibration, set('vibration')),
      toggle(this, W / 2, y0 + g * 5, 180, 'REDUCED SHAKE', () => Save.settings.reducedShake, set('reducedShake')),
      toggle(this, W / 2, y0 + g * 6, 180, 'DRAG TO AIM', () => Save.settings.dragAim, set('dragAim')),
      button(this, W / 2, y0 + g * 7, 180, 24, 'QUIT TO MENU', () => gs.quitToMenu(), { color: COLORS.danger }),
    ];
    menuNav(this, btns, () => gs.resumeGame());
  }
}

export class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }
  init(d) { this.d = d; }
  create() {
    const { W, H } = Layout;
    const d = this.d;
    dim(this, 0.82);
    const color = d.type === 'over' ? COLORS.danger : d.type === 'victory' ? COLORS.gold : COLORS.turquoise;
    panel(this, W / 2, H / 2, 240, 330, color);
    const top = H / 2 - 150;
    const title = d.type === 'over' ? 'GAME OVER' : d.type === 'victory' ? 'CURSES SEALED' : (d.mode === 'endless' ? 'WAVE CLEAR' : 'STAGE CLEAR');
    const t = text(this, W / 2, top + 12, title, { scale: title.length > 10 ? 2 : 3, color });
    t.setScale(t.scaleX * 1.6);
    this.tweens.add({ targets: t, scale: title.length > 10 ? 2 : 3, duration: 300, ease: 'Back.easeOut' });

    const ch = currentCharacter();
    const hero = this.add.sprite(W / 2, top + 58, ch.key).setScale(2 * (characterDef(this, ch).scale || 1)).play(ch.key + (d.type === 'over' ? '_death' : '_victory'));
    if (d.type === 'over') hero.once('animationcomplete', () => hero.setAlpha(0.15));
    const rows = [];
    if (d.type === 'over') {
      rows.push(['SCORE', d.score], [d.mode === 'endless' ? 'WAVE REACHED' : 'LEVEL REACHED', d.level], ['CURSES EXORCISED', d.kills], ['BEST COMBO', 'X' + d.maxCombo], ['COINS EARNED', d.coins]);
    } else {
      rows.push(['FRAGMENTS', `${d.fragments}/${d.fragTotal}`], ['CURSES EXORCISED', d.kills], ['CLEAR BONUS', '+' + d.clearBonus], ['NO-HIT BONUS', d.noHitBonus ? '+' + d.noHitBonus : '-'], ['SCORE', d.score], ['COINS EARNED', '+' + d.coinsEarned]);
    }
    let y = top + 92;
    rows.forEach(([k, v], i) => {
      const a = text(this, W / 2 - 100, y, k, { ox: 0, color: 0x8a84b0 });
      const b = text(this, W / 2 + 100, y, v, { ox: 1, color: k === 'SCORE' ? COLORS.gold : 0xffffff });
      [a, b].forEach((o) => { o.setAlpha(0); this.tweens.add({ targets: o, alpha: 1, delay: 200 + i * 110, duration: 200 }); });
      y += 14;
    });
    if (d.newHigh) {
      const nh = text(this, W / 2, y + 6, 'NEW HIGH SCORE!', { scale: 1.5, color: COLORS.gold });
      this.tweens.add({ targets: nh, alpha: 0.3, duration: 300, yoyo: true, repeat: -1 });
      y += 18;
    }
    if (d.type === 'victory') {
      text(this, W / 2, y + 10, 'THE ENDLESS MAW IS SEALED.\nTHE MAZE SLEEPS... FOR NOW.\nENDLESS MODE AWAITS.', { color: 0xd8d4f0, maxWidth: 210 }).setCenterAlign();
      y += 36;
    }
    coinBadge(this, W / 2 - 24, y + 14, Save.data.coins).t.setText(`${Save.data.coins} TOTAL`);

    const by = H / 2 + 165 - 82, bg = 28;
    const btns = [];
    const gameData = (lvl, run) => ({ mode: d.mode, level: lvl, run });
    if (d.type === 'clear') {
      const nextLevel = d.level + 1;
      const label = d.mode === 'endless' ? 'NEXT WAVE' : 'NEXT LEVEL';
      const nextData = gameData(nextLevel, d.run);
      btns.push(button(this, W / 2, by, 190, 24, label, () => this.startGame(nextData), { color: COLORS.turquoise }));
      btns.push(button(this, W / 2, by + bg, 190, 24, 'UPGRADES', () => this.goScene('Shop', { back: 'Game', backData: nextData }), { color: COLORS.gold }));
    } else if (d.type === 'over') {
      btns.push(button(this, W / 2, by, 190, 24, d.mode === 'endless' ? 'TRY AGAIN' : 'RETRY LEVEL', () => this.startGame(gameData(d.mode === 'endless' ? 1 : d.level, null)), { color: COLORS.turquoise }));
      btns.push(button(this, W / 2, by + bg, 190, 24, 'UPGRADES', () => this.goScene('Shop', { back: 'Menu' }), { color: COLORS.gold }));
    } else {
      btns.push(button(this, W / 2, by, 190, 24, 'ENDLESS MODE', () => this.startGame({ mode: 'endless', level: 1 }), { color: COLORS.red }));
      btns.push(button(this, W / 2, by + bg, 190, 24, 'LEVEL SELECT', () => this.goScene('LevelSelect'), { color: COLORS.turquoise }));
    }
    btns.push(button(this, W / 2, by + bg * 2, 190, 24, 'MAIN MENU', () => this.goScene('Menu'), { color: 0x8a84b0 }));
    menuNav(this, btns);
    void LEVEL_COUNT;
  }
  startGame(data) {
    this.scene.stop('UI');
    this.scene.start('Game', data);
  }
  goScene(key, data) {
    this.scene.stop('UI');
    this.scene.stop('Game');
    this.scene.start(key, data);
  }
}
