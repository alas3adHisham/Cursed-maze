// Small reusable UI kit: pixel text, nine-slice buttons, toggles, backdrops, keyboard menu nav.
import Phaser from 'phaser';
import { FONT, COLORS } from '../config/constants.js';
import { Audio } from '../audio/audio.js';
import { Layout } from './layout.js';

export function text(scene, x, y, str, o = {}) {
  const t = scene.add.bitmapText(x, y, FONT, String(str).toUpperCase())
    .setScale(o.scale || 1)
    .setOrigin(o.ox ?? 0.5, o.oy ?? 0.5)
    .setTint(o.color ?? 0xffffff);
  if (o.align != null) t.setCenterAlign?.();
  if (o.depth) t.setDepth(o.depth);
  if (o.maxWidth) t.setMaxWidth(o.maxWidth);
  return t;
}

export function button(scene, x, y, w, h, label, onClick, o = {}) {
  const color = o.color ?? COLORS.purple;
  const bg = scene.add.nineslice(x, y, 'panel', undefined, w, h, 6, 6, 6, 6).setTint(color);
  const lbl = text(scene, x + (o.icon ? 6 : 0), y, label, { scale: o.scale || 1, color: o.textColor ?? 0xffffff });
  let icon = null;
  if (o.icon) icon = scene.add.image(x - w / 2 + 14, y, o.icon).setScale(o.iconScale || 1);
  const glow = scene.add.image(x, y, 'fx_glow').setTint(color).setBlendMode('ADD').setAlpha(0).setDisplaySize(w * 1.2, h * 2.2);
  const btn = { bg, lbl, icon, glow, enabled: o.enabled !== false, x, y, w, h, onClick, focused: false };
  const items = [glow, bg, lbl, icon].filter(Boolean);
  if (o.depth) items.forEach((i) => i.setDepth(o.depth));
  bg.setInteractive({ useHandCursor: true });
  btn.setEnabled = (v) => { btn.enabled = v; bg.setAlpha(v ? 1 : 0.45); lbl.setAlpha(v ? 1 : 0.5); if (icon) icon.setAlpha(v ? 1 : 0.5); };
  btn.setFocus = (v) => { btn.focused = v; glow.setAlpha(v ? 0.25 : 0); lbl.setTint(v ? 0xfff6a0 : (o.textColor ?? 0xffffff)); };
  btn.setLabel = (s) => lbl.setText(String(s).toUpperCase());
  btn.destroy = () => items.forEach((i) => i.destroy());
  btn.items = items;
  btn.fire = () => {
    if (!btn.enabled) { Audio.play('deny'); return; }
    Audio.unlock();
    Audio.play('click');
    scene.tweens.add({ targets: [bg, lbl, icon].filter(Boolean), scaleX: '*=0.94', scaleY: '*=0.94', duration: 60, yoyo: true });
    scene.time.delayedCall(90, () => onClick && onClick());
  };
  let downInside = false;
  bg.on('pointerdown', () => { downInside = true; bg.setTint(0xffffff); });
  bg.on('pointerout', () => { downInside = false; bg.setTint(color); });
  bg.on('pointerup', () => { bg.setTint(color); if (downInside) btn.fire(); downInside = false; });
  btn.setEnabled(btn.enabled);
  return btn;
}

export function toggle(scene, x, y, w, label, get, set, color = COLORS.turquoise) {
  const b = button(scene, x, y, w, 26, '', () => { set(!get()); refresh(); }, { color });
  const refresh = () => b.setLabel(`${label}: ${get() ? 'ON' : 'OFF'}`);
  refresh();
  return b;
}

// Keyboard navigation for vertical menus (arrows/WASD + Enter/Space, Esc = back).
export function menuNav(scene, buttons, onBack) {
  let idx = -1;
  const focus = (i) => {
    const list = buttons.filter(Boolean);
    if (!list.length) return;
    idx = (i + list.length) % list.length;
    list.forEach((b, j) => b.setFocus(j === idx));
  };
  const kb = scene.input.keyboard;
  if (!kb) return;
  const handler = (ev) => {
    const list = buttons.filter(Boolean);
    if (['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'].includes(ev.code)) { focus(idx + 1); Audio.play('click'); }
    else if (['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'].includes(ev.code)) { focus(idx < 0 ? 0 : idx - 1); Audio.play('click'); }
    else if ((ev.code === 'Enter' || ev.code === 'Space') && idx >= 0) list[idx].fire();
    else if (ev.code === 'Escape' && onBack) onBack();
  };
  kb.on('keydown', handler);
  scene.events.once('shutdown', () => kb.off('keydown', handler));
}

export function backdrop(scene, color = COLORS.purple, opts = {}) {
  const { W, H } = Layout;
  const g = scene.add.graphics();
  g.fillGradientStyle(0x05040c, 0x05040c, 0x120a2a, 0x0a0618, 1);
  g.fillRect(0, 0, W, H);
  g.lineStyle(1, color, 0.07);
  for (let x = 0; x < W; x += 16) g.lineBetween(x, 0, x, H);
  for (let y = 0; y < H; y += 16) g.lineBetween(0, y, W, y);
  const motes = scene.add.particles(0, 0, 'fx_dot', {
    x: { min: 0, max: W }, y: H + 4, lifespan: 7000, speedY: { min: -40, max: -14 }, speedX: { min: -6, max: 6 },
    scale: { min: 0.5, max: 1.5 }, alpha: { start: 0.9, end: 0 }, frequency: opts.frequency || 140,
    tint: [COLORS.purple, COLORS.turquoise, 0x7a5cff], blendMode: 'ADD',
  });
  motes.fastForward(6000);
  const vig = scene.add.image(W / 2, H / 2, 'vignette').setDisplaySize(W, H).setAlpha(0.8);
  return { g, motes, vig };
}

export function header(scene, title, color = COLORS.purple) {
  const y = Layout.safeTop + 22;
  text(scene, Layout.W / 2, y, title, { scale: 2, color });
  const g = scene.add.graphics();
  g.fillStyle(color, 0.8).fillRect(24, y + 14, Layout.W - 48, 1);
  return y + 24;
}

export function coinBadge(scene, x, y, amount) {
  const c = scene.add.sprite(x, y, 'coin').play('coin_spin');
  const t = text(scene, x + 8, y + 1, amount, { ox: 0, color: COLORS.gold });
  return { c, t, set: (v) => t.setText(String(v)) };
}

export function fadeTo(scene, key, data) {
  scene.cameras.main.fadeOut(160, 0, 0, 0);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(key, data));
}
