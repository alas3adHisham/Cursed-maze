// Secondary menus: level select, how to play, settings, high scores and the upgrade shop.
import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';
import { UPGRADES, ENEMY_TYPES, KING_UPGRADE_TEXT } from '../config/balance.js';
import { CHARACTER_LIST, currentCharacter, characterDef } from '../config/characters.js';
import { Layout } from '../ui/layout.js';
import { text, button, toggle, backdrop, header, coinBadge, menuNav, fadeTo } from '../ui/widgets.js';
import { Save } from '../storage/save.js';
import { Audio } from '../audio/audio.js';
import { getLevel, LEVEL_COUNT } from '../levels/levels.js';
import { openSavePanel } from '../ui/savePanel.js';

function backButton(scene, target = 'Menu', data) {
  const { W, H, safeBottom } = Layout;
  const b = button(scene, W / 2, H - safeBottom - 24, 120, 24, 'BACK', () => fadeTo(scene, target, data), { color: 0x8a84b0, icon: 'icon_arrow' });
  return b;
}

/* ------------------------------------------------------------------ LEVEL SELECT */
export class LevelSelectScene extends Phaser.Scene {
  constructor() { super('LevelSelect'); }
  create() {
    const { W, H, safeBottom } = Layout;
    this.cameras.main.fadeIn(200);
    backdrop(this, COLORS.turquoise);
    const top = header(this, 'LEVELS', COLORS.turquoise);
    const cols = 4, tw = 58, th = Math.min(50, (H - safeBottom - 60 - top - 20) / 5 - 6), gap = 6;
    const x0 = (W - (cols * tw + (cols - 1) * gap)) / 2 + tw / 2;
    const btns = [];
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const lv = getLevel(n);
      const i = n - 1, x = x0 + (i % cols) * (tw + gap), y = top + 18 + Math.floor(i / cols) * (th + gap) + th / 2;
      const locked = n > Save.data.unlocked;
      const b = button(this, x, y - 4, tw, th, locked ? '' : String(n), () => fadeTo(this, 'Game', { mode: 'campaign', level: n }), {
        color: locked ? 0x3a3550 : lv.theme.neon, scale: 2, enabled: !locked,
      });
      if (locked) this.add.image(x, y - 4, 'icon_lock');
      else {
        if (lv.boss) this.add.image(x + tw / 2 - 9, y - th / 2 + 5, 'icon_skull');
        if (Save.data.bestLevelScore[n]) this.add.image(x - tw / 2 + 8, y - th / 2 + 6, 'icon_star');
      }
      text(this, x, y + th / 2 - 11, lv.themeKey.toUpperCase(), { color: locked ? 0x4a4570 : lv.theme.neon });
      btns.push(b);
    }
    text(this, W / 2, top + 6, `${Save.data.unlocked - 1 >= LEVEL_COUNT ? LEVEL_COUNT : Math.min(LEVEL_COUNT, Save.data.unlocked)} / ${LEVEL_COUNT} UNLOCKED`, { color: 0x8a84b0 });
    btns.push(backButton(this));
    menuNav(this, btns, () => fadeTo(this, 'Menu'));
  }
}

/* ------------------------------------------------------------------ HOW TO PLAY */
const PAGES = [
  {
    title: 'THE MISSION',
    body: 'CURSES HAVE SEIZED THE MAZE. GUIDE YOUR HERO THROUGH EVERY CORRIDOR AND COLLECT ALL CURSED FRAGMENTS TO SEAL A LEVEL.\n\nEVERY 5TH LEVEL A SPECIAL GRADE CURSE APPEARS - DEFEAT IT TO WIN.\n\nYOU HAVE 3 LIVES. AFTER A HIT YOU ARE INVINCIBLE FOR A MOMENT.',
    art: (s, x, y) => { const k = currentCharacter().key; s.add.sprite(x - 40, y, k).setScale(2).play(k + '_walk_right'); s.add.sprite(x, y + 4, 'fragment').setScale(2).play('fragment_spin'); s.add.sprite(x + 40, y + 2, 'boss').play('boss_move'); },
  },
  {
    title: 'CONTROLS',
    body: 'LEFT THUMB: TOUCH ANYWHERE ON THE LEFT TO SPAWN THE JOYSTICK. HOLD A DIRECTION EARLY TO TURN AT THE NEXT CORNER.\n\nRIGHT THUMB: TAP AN ABILITY TO AUTO-AIM AT THE NEAREST CURSE. DRAG FROM A BUTTON AND RELEASE TO AIM BY HAND.\n\nKEYBOARD: WASD/ARROWS MOVE, J K L CAST, ESC PAUSES.',
    art: (s, x, y) => { s.add.image(x - 50, y, 'joy_base').setScale(0.6).setAlpha(0.7); s.add.image(x - 50, y, 'joy_knob').setScale(0.6); s.add.image(x + 20, y + 6, 'icon_red').setScale(1.2); s.add.image(x + 44, y - 8, 'icon_blue').setScale(1.2); s.add.image(x + 64, y + 8, 'icon_purple').setScale(1.6); },
  },
  {
    title: 'SORCERER SKILLS',
    body: 'RED - REPULSION (3S): EXPLOSIVE ORB THAT BLASTS AND PUSHES BACK ALL NEARBY CURSES.\n\nBLUE - ATTRACTION (7S): GRAVITY VORTEX THAT PULLS CURSES IN, HOLDS THEM AND DRAINS THEIR LIFE.\n\nPURPLE - ANNIHILATION (20S): CHARGE A SPHERE THAT TEARS THROUGH WALLS AND ERASES EVERYTHING IN ITS PATH.\n\nTIP: BLUE TO GROUP THEM, THEN RED OR PURPLE FOR HUGE COMBOS!',
    art: (s, x, y) => { s.add.sprite(x - 50, y, 'red_orb').setScale(2).play('red_orb_fly'); const v = s.add.image(x, y, 'vortex').setScale(0.7); s.tweens.add({ targets: v, angle: -360, duration: 1400, repeat: -1 }); s.add.sprite(x + 50, y, 'purple_orb').setScale(1.3).play('purple_orb_fly'); },
  },
  {
    title: 'CURSED KING SKILLS',
    body: 'CLEAVE (2.4S): A POINT-BLANK CRESCENT CUT. DEALS EXTRA DAMAGE THE TOUGHER THE CURSE - ONE SWING SPLITS ARMORED CURSES.\n\nSLICE (6S): A FAN OF INVISIBLE BLADES THAT CUT THROUGH WALLS AND EVERY CURSE IN THEIR PATH.\n\nDEMON SHRINE (22S): RAISE YOUR SHRINE. FOR 3.6S EVERYTHING INSIDE THE RED CIRCLE IS SLOWED AND CUT APART.\n\nTIP: GET CLOSE - THE KING HITS HARDEST UP CLOSE.',
    art: (s, x, y) => { const c = s.add.image(x - 54, y, 'fx_slash_arc').setScale(1.2); void c; s.add.image(x - 8, y, 'fx_slice').setScale(2); s.add.image(x + 50, y + 22, 'shrine').setOrigin(0.5, 1).setScale(0.75); },
  },
  {
    title: 'THE CURSES',
    body: 'LESSER - WANDERS AT RANDOM.\nHUNTER - CHASES YOU RELENTLESSLY.\nAMBUSH - PREDICTS YOUR PATH AND CUTS YOU OFF.\nSHADOW - FADES TO A FAINT OUTLINE. WATCH CLOSELY.\nARMORED - SLOW BUT TAKES SEVERAL HITS.\nSPECIAL GRADE - BOSS. FIRES CURSED ORBS AND SUMMONS MINIONS.',
    art: (s, x, y) => { ['lesser', 'hunter', 'ambush', 'shadow', 'armored'].forEach((k, i) => s.add.sprite(x - 64 + i * 32, y, k).setScale(2).play(k + '_move')); },
  },
  {
    title: 'POWER-UPS',
    body: 'HEART: +1 LIFE.\nLIGHTNING: SPEED BOOST.\nHOURGLASS: HALVES COOLDOWNS AND DOUBLES RECHARGE.\n\nCHAIN KILLS WITHIN 3 SECONDS FOR SCORE MULTIPLIERS UP TO X8.\n\nEARN COINS FROM LEVELS AND KILLS, THEN SPEND THEM ON UPGRADES.',
    art: (s, x, y) => { ['pickup_heart', 'pickup_speed', 'pickup_cooldown'].forEach((k, i) => s.add.sprite(x - 40 + i * 40, y, k).setScale(2).play(k + '_idle')); },
  },
];

export class HowToScene extends Phaser.Scene {
  constructor() { super('HowTo'); }
  create() {
    this.cameras.main.fadeIn(200);
    backdrop(this, COLORS.blue);
    this.page = 0;
    this.top = header(this, 'HOW TO PLAY', COLORS.blue);
    this.layer = this.add.container(0, 0);
    const { W, H, safeBottom } = Layout;
    const prev = button(this, 50, H - safeBottom - 56, 70, 24, '<', () => this.show(this.page - 1), { color: COLORS.blue, scale: 2 });
    const next = button(this, W - 50, H - safeBottom - 56, 70, 24, '>', () => this.show(this.page + 1), { color: COLORS.blue, scale: 2 });
    this.pageT = text(this, W / 2, H - safeBottom - 56, '', { color: 0x8a84b0 });
    const back = backButton(this);
    menuNav(this, [prev, next, back], () => fadeTo(this, 'Menu'));
    this.show(0);
  }
  show(i) {
    const { W } = Layout;
    this.page = (i + PAGES.length) % PAGES.length;
    this.layer.removeAll(true);
    const p = PAGES[this.page];
    const add = this.add;
    const proxy = { add: { sprite: (...a) => this.layer.add(add.sprite(...a)) && this.layer.last, image: (...a) => this.layer.add(add.image(...a)) && this.layer.last }, tweens: this.tweens };
    this.layer.add(text(this, W / 2, this.top + 12, p.title, { scale: 2, color: 0xffffff }));
    p.art(proxy, W / 2, this.top + 50);
    this.layer.add(text(this, 18, this.top + 80, p.body, { ox: 0, oy: 0, maxWidth: W - 36, color: 0xd8d4f0 }));
    this.pageT.setText(`${this.page + 1} / ${PAGES.length}`);
  }
}

/* ------------------------------------------------------------------ SETTINGS */
export class SettingsScene extends Phaser.Scene {
  constructor() { super('Settings'); }
  create() {
    this.cameras.main.fadeIn(200);
    backdrop(this, 0x8a84b0);
    const { W } = Layout;
    const top = header(this, 'SETTINGS', 0xb0aad8);
    const s = Save.settings;
    const set = (k) => (v) => {
      Save.setSetting(k, v);
      if (k === 'music') v ? Audio.refreshMusic('menu') : Audio.stopMusic();
      if (k === 'vibration' && v && navigator.vibrate) navigator.vibrate(40);
    };
    const rows = [
      ['SOUND', 'sound'], ['MUSIC', 'music'], ['VIBRATION', 'vibration'],
      ['REDUCED SHAKE', 'reducedShake'], ['DRAG TO AIM', 'dragAim'], ['SHOW FPS', 'showFps'],
    ];
    const btns = rows.map(([label, k], i) => toggle(this, W / 2, top + 20 + i * 32, 200, label, () => s[k], set(k)));
    text(this, W / 2, top + 20 + rows.length * 32 - 6, 'AIM OFF: ABILITIES FIRE ON TOUCH', { color: 0x6a6490 });
    let confirm = false;
    const reset = button(this, W / 2, top + 30 + rows.length * 32 + 50, 200, 26, 'RESET PROGRESS', () => {
      if (!confirm) { confirm = true; reset.setLabel('TAP AGAIN TO CONFIRM'); this.time.delayedCall(2500, () => { confirm = false; reset.setLabel('RESET PROGRESS'); }); return; }
      Save.reset();
      reset.setLabel('PROGRESS RESET');
      confirm = false;
    }, { color: COLORS.danger });
    const backup = button(this, W / 2, top + 30 + rows.length * 32 + 16, 200, 26, 'BACKUP / RESTORE', () => {
      openSavePanel(this, () => this.scene.restart());
    }, { color: COLORS.turquoise });
    btns.push(backup, reset, backButton(this));
    menuNav(this, btns, () => fadeTo(this, 'Menu'));
    this.events.once('shutdown', () => document.querySelector('.cm-save')?.remove());
  }
}

/* ------------------------------------------------------------------ HIGH SCORES */
export class HighScoresScene extends Phaser.Scene {
  constructor() { super('HighScores'); }
  create() {
    this.cameras.main.fadeIn(200);
    backdrop(this, 0xff3f8e);
    const { W } = Layout;
    let y = header(this, 'HIGH SCORES', 0xff3f8e) + 10;
    const table = (title, list, prefix, color) => {
      text(this, W / 2, y, title, { color, scale: 1.5 });
      y += 16;
      if (!list.length) { text(this, W / 2, y + 4, 'NO RECORDS YET', { color: 0x6a6490 }); y += 22; }
      list.slice(0, 5).forEach((e, i) => {
        const reached = prefix === 'LV' && e.reached > LEVEL_COUNT ? 'CLEAR!' : `${prefix} ${e.reached}`;
        text(this, 22, y, `${i + 1}.`, { ox: 0, color: i === 0 ? COLORS.gold : 0x8a84b0 });
        text(this, 44, y, String(e.score).padStart(7, '0'), { ox: 0, color: i === 0 ? COLORS.gold : 0xffffff });
        text(this, 140, y, reached, { ox: 0, color });
        text(this, W - 14, y, (e.date || '').slice(5), { ox: 1, color: 0x6a6490 });
        y += 13;
      });
      y += 14;
    };
    table('CAMPAIGN', Save.data.highscores.campaign, 'LV', COLORS.purple);
    table('ENDLESS', Save.data.highscores.endless, 'WAVE', COLORS.red);
    const st = Save.data.stats;
    text(this, W / 2, y, `CURSES EXORCISED: ${st.kills}`, { color: 0x8a84b0 });
    text(this, W / 2, y + 12, `SPECIAL GRADES DEFEATED: ${st.bossesDefeated}`, { color: 0x8a84b0 });
    text(this, W / 2, y + 24, `FRAGMENTS COLLECTED: ${st.fragments}`, { color: 0x8a84b0 });
    const b = backButton(this);
    menuNav(this, [b], () => fadeTo(this, 'Menu'));
  }
}

/* ------------------------------------------------------------------ UPGRADE SHOP */
export class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }
  init(data) { this.back = data?.back || 'Menu'; this.backData = data?.backData; }
  create() {
    this.cameras.main.fadeIn(200);
    backdrop(this, COLORS.gold);
    const { W, H, safeBottom } = Layout;
    const top = header(this, 'UPGRADES', COLORS.gold);
    this.badge = coinBadge(this, W / 2 - 16, top + 6, Save.data.coins);
    const keys = Object.keys(UPGRADES);
    const rowH = Math.min(56, (H - safeBottom - 60 - top - 20) / keys.length);
    const btns = [];
    this.rows = keys.map((k, i) => {
      const kingTxt = currentCharacter().id === 'king' ? KING_UPGRADE_TEXT[k] : null;
      const u = { ...UPGRADES[k], ...(kingTxt || {}) }, y = top + 24 + i * rowH + rowH / 2;
      const g = this.add.graphics();
      g.fillStyle(0x120f28, 0.85).fillRect(10, y - rowH / 2 + 2, W - 20, rowH - 4);
      g.lineStyle(1, COLORS.gold, 0.3).strokeRect(10.5, y - rowH / 2 + 2.5, W - 21, rowH - 5);
      this.add.image(28, y, u.icon).setScale(kingTxt ? 1 : 1.5);
      text(this, 46, y - 12, u.name, { ox: 0, color: 0xffffff });
      text(this, 46, y - 1, u.desc, { ox: 0, color: 0x8a84b0 });
      const pips = this.add.graphics();
      const btn = button(this, W - 50, y + 4, 70, 22, '', () => this.buy(k), { color: COLORS.gold });
      btns.push(btn);
      return { k, pips, btn, y, u };
    });
    btns.push(backButton(this, this.back, this.backData));
    if (this.back !== 'Menu') btns[btns.length - 1].setLabel('CONTINUE');
    menuNav(this, btns, () => fadeTo(this, this.back, this.backData));
    this.refresh();
  }
  buy(k) {
    if (Save.buyUpgrade(k)) {
      Audio.play('buy');
      const r = this.rows.find((x) => x.k === k);
      const burst = this.add.particles(28, r.y, 'fx_spark', { speed: { min: 30, max: 90 }, lifespan: 500, scale: { start: 1, end: 0 }, tint: COLORS.gold, blendMode: 'ADD', emitting: false });
      burst.explode(16);
    } else Audio.play('deny');
    this.refresh();
  }
  refresh() {
    this.badge.set(Save.data.coins);
    for (const r of this.rows) {
      const lv = Save.data.upgrades[r.k], cost = Save.upgradeCost(r.k);
      r.pips.clear();
      for (let i = 0; i < r.u.max; i++) {
        r.pips.fillStyle(i < lv ? COLORS.gold : 0x3a3550, 1).fillRect(46 + i * 10, r.y + 9, 8, 4);
      }
      if (cost == null) { r.btn.setLabel('MAX'); r.btn.setEnabled(false); }
      else { r.btn.setLabel(`${cost} C`); r.btn.setEnabled(Save.data.coins >= cost); }
    }
  }
}

/* ------------------------------------------------------------------ CHARACTER SELECT */
export class CharacterScene extends Phaser.Scene {
  constructor() { super('Character'); }
  create() {
    const { W, H, safeBottom } = Layout;
    this.cameras.main.fadeIn(200);
    backdrop(this, 0xff2a3d);
    const top = header(this, 'CHOOSE YOUR HERO', 0xff5a6a);
    const cw = 128, ch = Math.min(132, (H - top) * 0.3), cy = top + 14 + ch / 2;
    this.cards = CHARACTER_LIST.map((c, i) => {
      const x = W / 2 + (i === 0 ? -1 : 1) * (cw / 2 + 6);
      const bg = this.add.nineslice(x, cy, 'panel', undefined, cw, ch, 6, 6, 6, 6).setTint(c.glow).setInteractive({ useHandCursor: true });
      const glow = this.add.image(x, cy - 8, 'fx_glow').setTint(c.glow).setBlendMode('ADD').setScale(3).setAlpha(0.25);
      const def = characterDef(this, c);
      const spr = this.add.sprite(x, cy + 10, c.key).setScale(3 * (def.scale || 1)).play(c.key + '_idle_down');
      const name = text(this, x, cy + ch / 2 - 22, c.name, { color: 0xffffff });
      const tag = text(this, x, cy + ch / 2 - 11, c.tagline, { color: 0x8a84b0 });
      const check = this.add.image(x + cw / 2 - 12, cy - ch / 2 + 12, 'icon_star').setVisible(false);
      bg.on('pointerup', () => this.select(c.id, true));
      return { c, bg, glow, spr, name, tag, check, x };
    });
    this.info = this.add.container(0, 0);
    this.infoY = cy + ch / 2 + 12;
    const play = button(this, W / 2, H - safeBottom - 56, 180, 26, 'CONFIRM', () => fadeTo(this, 'Menu'), { color: 0xff3b4e });
    const back = backButton(this);
    menuNav(this, [play, back], () => fadeTo(this, 'Menu'));
    this.input.keyboard?.on('keydown', (ev) => {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') this.select(CHARACTER_LIST[0].id, true);
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') this.select(CHARACTER_LIST[1].id, true);
    });
    this.select(currentCharacter().id, false);
    this.time.addEvent({ delay: 2600, loop: true, callback: () => {
      const card = this.cards.find((k) => k.c.id === Save.data.character);
      if (!card) return;
      const kind = ['red', 'blue', 'purple'][Phaser.Math.Between(0, 2)];
      card.spr.play(card.c.key + '_cast_' + kind);
      card.spr.once('animationcomplete', () => card.spr.play(card.c.key + '_idle_down'));
    } });
  }
  select(id, sound) {
    if (Save.data.character !== id) { Save.data.character = id; Save.persist(); }
    if (sound) { Audio.unlock(); Audio.play('click'); }
    for (const k of this.cards) {
      const on = k.c.id === id;
      k.bg.setAlpha(on ? 1 : 0.4);
      k.spr.setAlpha(on ? 1 : 0.45);
      k.glow.setAlpha(on ? 0.35 : 0);
      k.name.setTint(on ? 0xfff6a0 : 0x8a84b0);
      k.check.setVisible(on);
      if (on && sound) { this.tweens.add({ targets: k.spr, y: '-=6', duration: 90, yoyo: true }); k.spr.play(k.c.key + '_victory'); k.spr.once('animationcomplete', () => k.spr.play(k.c.key + '_idle_down')); }
    }
    const { W } = Layout;
    const c = CHARACTERS_BY_ID(id);
    this.info.removeAll(true);
    let y = this.infoY;
    ['red', 'blue', 'purple'].forEach((slot, i) => {
      const s = c.slots[slot];
      const g = this.add.graphics();
      g.fillStyle(0x120f28, 0.85).fillRect(10, y, W - 20, 40);
      g.lineStyle(1, s.color, 0.5).strokeRect(10.5, y + 0.5, W - 21, 39);
      this.info.add(g);
      this.info.add(this.add.image(30, y + 20, s.icon).setScale(slot === 'purple' ? 1.3 : 1.1));
      this.info.add(text(this, 50, y + 8, `${'JKL'[i]}  ${s.full}`, { ox: 0, oy: 0, color: s.color === 0xb3001b ? 0xff5a6a : s.color }));
      this.info.add(text(this, 50, y + 19, s.desc, { ox: 0, oy: 0, maxWidth: W - 66, color: 0xd8d4f0 }));
      y += 44;
    });
  }
}
const CHARACTERS_BY_ID = (id) => CHARACTER_LIST.find((c) => c.id === id) || CHARACTER_LIST[0];

export { ENEMY_TYPES };
