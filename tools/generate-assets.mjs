// CURSED MAZE - original pixel-art asset generator.
// Every sprite, tile, icon and the bitmap font in the game are drawn here, pixel by pixel,
// and written as PNG spritesheets + JSON manifests into public/assets.
// Run: node tools/generate-assets.mjs [--preview <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Img, sheet, mulberry32 } from './pixel.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'assets');
const previewIdx = process.argv.indexOf('--preview');
const PREVIEW = previewIdx > 0 ? process.argv[previewIdx + 1] : null;
const previews = [];

function writeJSON(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2));
}
function save(img, rel, scale = 4) {
  img.save(path.join(OUT, rel));
  previews.push({ img, rel, scale });
}

/* =====================================================================
 * PLAYER: the sorcerer (24x24 frames)
 * ===================================================================== */
const SORC_PAL = {
  H: '#f0f4ff', h: '#b3bdd6', d: '#6f7894', S: '#f6d0a8', s: '#cf9b78', E: '#62fff2', M: '#22e3cf',
  k: '#170c22', R: '#1b1533', r: '#2b2456', L: '#463c86', P: '#9a5cff', p: '#5e35c4', n: '#241c40', B: '#0c0916',
};
const OUTLINE = '#05020a';
const HEAD_DOWN = [
  '..........H.',
  '......H..HHH',
  '.....hHHHHHH',
  '....hHHHHHHH',
  '...dhHHHhHHH',
  '....hhHhSShH',
  '....dhhSSSSd',
  '.....hSkkSSS',
  '.....hSEESSS',
  '.....dSMsSSS',
  '......SMSSSS',
  '.......sSSSk',
  '........ssSS',
];
const HEAD_UP = [
  '..........H.',
  '......H..HHH',
  '.....hHHHHHH',
  '....hHHHHHHH',
  '...dhHHHHHHH',
  '....hHHhHHHH',
  '....dhHHHhHH',
  '.....hhHHHHh',
  '.....dhhHhHH',
  '.....dhhhhhh',
  '......dhdhhd',
  '.......sdsss',
  '........ssss',
];
const HEAD_SIDE = [
  '...........H............',
  '......H...HHH..H........',
  '.....hHHHHHHHHHH........',
  '....hHHHHHHHHHHHh.......',
  '...dhHHHHhHHHHHHHh......',
  '..dhhHHHhHHHHhSShHh.....',
  '...dhhHHHhhSSSSSSdh.....',
  '....dhhhhhSSSSkSSS......',
  '....dhhhhSSSSSSESS......',
  '.....dhhhSSSSSMsSS......',
  '......dhhSSSSSMSSs......',
  '.......dhsSSSSSkS.......',
  '........ssSSSSs.........',
];
// The character being drawn: palette, head templates and hand-energy colours.
let SP = SORC_PAL;
let HEADS = { down: HEAD_DOWN, up: HEAD_UP, side: HEAD_SIDE };
let GLOW = ['#62fff2', '#b47cff'];

const TORSO_DOWN = [
  '........RPSS',
  '........RRPk',
  '........RRRP',
  '........PPPP',
  '........RRRL',
  '.......RRRRL',
  '.......RRRRL',
];
const TORSO_UP = [
  '........RRRR',
  '........RRRP',
  '........RRPM',
  '........PPPP',
  '........RRRR',
  '.......RRRRR',
  '.......RRRRR',
];
const TORSO_SIDE = [
  '.........RRRRPS.........',
  '.........RRRRRP.........',
  '.........RRRRRP.........',
  '.........PPPPPP.........',
  '........RRRRRRL.........',
  '........RRRRRRL.........',
  '.......RRRRRRRL.........',
];

function drawArm(img, sx, sy, hx, hy) {
  img.line(sx, sy, hx, hy - 1, SP.r, 2);
  const cx = Math.round(sx + (hx - sx) * 0.78), cy = Math.round(sy + (hy - 1 - sy) * 0.78);
  img.set(cx, cy, SP.P); img.set(cx + 1, cy, SP.P);
  img.rect(hx, hy, 2, 2, SP.S);
  img.set(hx, hy + 1, SP.s);
}

function drawLegs(img, dir, step) {
  if (dir === 'side') {
    const back = 11 - step, front = 12 + step;
    img.rect(back, 21, 2, 2, SP.k); img.rect(back, 23, 2, 1, SP.B);
    img.rect(front, 21, 2, 2, SP.n); img.rect(front, 23, 3, 1, SP.B);
    return;
  }
  const leg = (x, lift, toe) => {
    img.rect(x, 21, 2, 2 - lift, SP.n);
    img.rect(x, 23 - lift, 2, 1, SP.B);
    if (dir === 'down') img.set(toe, 23 - lift, SP.B);
  };
  leg(9, step > 0 ? 1 : 0, 8);
  leg(13, step < 0 ? 1 : 0, 15);
}

function drawHem(img, dir, y, hem) {
  if (dir === 'side') { img.rect(6 + hem, y, 1, 1, SP.p); img.rect(7 + hem, y, 8, 1, SP.P); return; }
  img.set(6 + hem, y, SP.p); img.rect(7 + hem, y, 10, 1, SP.P); img.set(17 + hem, y, SP.p);
}

function glowPx(img, x, y, c, a = 'cc') { img.set(x, y, c + a); }

// Generic sorcerer frame composer.
function sorcerer(o) {
  const dir = o.dir || 'down';
  const b = o.bob || 0, step = o.step || 0;
  const img = new Img(24, 24);
  const sdir = dir === 'right' ? 'side' : dir;
  drawLegs(img, sdir, step);
  if (sdir === 'side') {
    img.stamp(TORSO_SIDE, 0, 13 + b, SP);
    // flowing robe behind
    img.rect(7 - Math.max(0, step), 17 + b, 2, 3, SP.R);
    drawHem(img, 'side', 20 + b, -step);
  } else {
    img.stamp(sdir === 'down' ? TORSO_DOWN : TORSO_UP, 0, 13 + b, SP, true);
    drawHem(img, sdir, 20 + b, o.hem || 0);
  }
  const arms = o.arms || defaultArms(sdir, step, b);
  const low = arms.filter((a) => a[3] >= 12 + b);
  const high = arms.filter((a) => a[3] < 12 + b);
  low.forEach((a) => drawArm(img, ...a));
  const head = sdir === 'down' ? HEADS.down : sdir === 'up' ? HEADS.up : HEADS.side;
  img.stamp(head, 0, b, SP, sdir !== 'side');
  if (o.eyes === 'closed') img.replace(SP.E, SP.k);
  high.forEach((a) => drawArm(img, ...a));
  if (o.shiftX) { const s = img.shifted(o.shiftX, 0); img.d.set(s.d); }
  img.outline(OUTLINE);
  // supernatural energy around the hands
  if (o.handGlow !== false) {
    const ph = o.phase || 0;
    arms.forEach((a, i) => {
      const hx = a[2], hy = a[3];
      const c1 = (ph + i) % 2 ? GLOW[0] : GLOW[1];
      const c2 = (ph + i) % 2 ? GLOW[1] : GLOW[0];
      glowPx(img, hx - 1, hy + 2 + ((ph + i) % 2), c1, 'aa');
      glowPx(img, hx + 2, hy + 1 - ((ph + i) % 2), c2, 'aa');
      glowPx(img, hx + (ph % 2), hy - 1, c1, '66');
    });
  }
  if (o.fx) o.fx(img);
  return img;
}

function defaultArms(dir, step, b) {
  if (dir === 'side') return [[12, 13 + b, 13 + step, 18 + b]];
  const sw = dir === 'down' || dir === 'up' ? step : 0;
  return [[7, 13 + b, 6, 18 + b - (sw > 0 ? 1 : 0)], [15, 13 + b, 16, 18 + b - (sw < 0 ? 1 : 0)]];
}

function orb(img, cx, cy, r, cols) {
  cols.forEach((c, i) => img.disc(cx, cy, r * (1 - i / cols.length), c));
}
function sparks(img, cx, cy, n, c, rng, spread) {
  for (let i = 0; i < n; i++) img.set(cx + (rng() * 2 - 1) * spread, cy + (rng() * 2 - 1) * spread, c);
}

function buildPlayer(kind = 'sorcerer') {
  const frames = [];
  const anims = {};
  const add = (name, list, frameRate, repeat = -1) => {
    anims[name] = { frames: list.map((f) => { frames.push(f); return frames.length - 1; }), frameRate, repeat };
  };
  const rng = mulberry32(77);
  const mk = (dir, extra = {}) => {
    const f = sorcerer({ ...extra, dir: dir === 'left' ? 'right' : dir });
    return dir === 'left' ? f.flipped() : f;
  };
  add('idle_down', [0, 1, 2, 3].map((i) => mk('down', { bob: i >= 2 ? 1 : 0, phase: i })), 5);
  add('idle_up', [0, 1].map((i) => mk('up', { bob: i, phase: i })), 3);
  add('idle_left', [0, 1].map((i) => mk('left', { bob: i, phase: i })), 3);
  add('idle_right', [0, 1].map((i) => mk('right', { bob: i, phase: i })), 3);
  const steps = [1, 0, -1, 0];
  for (const d of ['down', 'up', 'left', 'right'])
    add('walk_' + d, steps.map((s, i) => mk(d, { step: s, bob: i % 2, hem: -s, phase: i })), 10);
  if (kind === 'king') kingCasts(add, rng);
  else {
  // RED: wind-up, thrust, release
  add('cast_red', [
    sorcerer({ arms: [[7, 13, 6, 18], [15, 13, 14, 15]], phase: 0, fx: (im) => orb(im, 15.5, 15.5, 2, ['#ff3b4ecc', '#ffd0d0']) }),
    sorcerer({ arms: [[7, 13, 6, 18], [15, 13, 19, 14]], phase: 1, fx: (im) => { orb(im, 21, 14.5, 3.2, ['#ff1f3dcc', '#ff6a6a', '#fff0f0']); sparks(im, 21, 14, 5, '#ffb0b0', rng, 4); } }),
    sorcerer({ arms: [[7, 13, 6, 18], [15, 13, 19, 14]], phase: 0, fx: (im) => { im.ring(21, 14.5, 3.5, 1, '#ff3b4e99'); sparks(im, 21, 14, 8, '#ff6a6a', rng, 4); } }),
  ], 14, 0);
  // BLUE: both hands forward, gravity swirl between them
  add('cast_blue', [0, 1, 2].map((i) => sorcerer({
    arms: [[7, 13, 9, 15], [15, 13, 13, 15]], phase: i,
    fx: (im) => {
      orb(im, 12, 15.5, 2 + i * 0.6, ['#1d4dff99', '#5fb6ff', '#e0f4ff']);
      for (let a = 0; a < 6; a++) {
        const ang = a * Math.PI / 3 + i * 0.6, r = 4 + i;
        im.set(12 + Math.cos(ang) * r, 15.5 + Math.sin(ang) * r * 0.7, '#7ac8ffcc');
      }
    },
  })), 12, 0);
  // PURPLE: red + blue merge above the head into annihilation sphere
  add('cast_purple', [
    sorcerer({ arms: [[7, 13, 3, 13], [15, 13, 19, 13]], phase: 0, fx: (im) => { orb(im, 3.5, 12.5, 2, ['#ff2a3d', '#ffd0d0']); orb(im, 20.5, 12.5, 2, ['#2a6bff', '#d0e8ff']); } }),
    sorcerer({ arms: [[7, 13, 7, 9], [15, 13, 15, 9]], phase: 1, fx: (im) => { orb(im, 8, 8.5, 2, ['#ff2a3d', '#ffd0d0']); orb(im, 16, 8.5, 2, ['#2a6bff', '#d0e8ff']); } }),
    sorcerer({ arms: [[7, 13, 10, 6], [15, 13, 12, 6]], phase: 0, eyes: 'open', fx: (im) => { orb(im, 12, 3.5, 3.5, ['#7a1fe0cc', '#c070ff', '#ffffff']); sparks(im, 12, 4, 6, '#e3b8ff', rng, 5); } }),
    sorcerer({ arms: [[7, 13, 10, 6], [15, 13, 12, 6]], phase: 1, fx: (im) => { im.ring(12, 4, 5.5, 1, '#d79bff'); orb(im, 12, 4, 3.8, ['#9b30ff', '#e6c2ff', '#ffffff']); sparks(im, 12, 4, 10, '#ffffff', rng, 7); } }),
  ], 6.5, 0);
  }
  const hurtArms = [[7, 13, 4, 10], [15, 13, 18, 10]];
  add('hurt', [
    sorcerer({ arms: hurtArms, eyes: 'closed', shiftX: -1, handGlow: false }),
    sorcerer({ arms: hurtArms, eyes: 'closed', shiftX: 1, handGlow: false }).lighten(0.65),
  ], 12, 0);
  // DEATH: stagger, kneel, dissolve into cursed energy
  const base = sorcerer({ arms: hurtArms, eyes: 'closed', handGlow: false });
  const kneel1 = sorcerer({ eyes: 'closed', handGlow: false, arms: [[7, 13, 5, 17], [15, 13, 17, 17]] }).shifted(0, 2);
  const kneel2 = kneel1.shifted(0, 3);
  const dissolve = (src, frac, seed) => {
    const r = mulberry32(seed);
    const o = src.clone();
    const out = new Img(24, 24);
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        if (!o.alpha(x, y)) continue;
        if (r() < frac) {
          o.clear(x, y);
          if (r() < 0.25) out.set(x + Math.round(r() * 2 - 1), y - 1 - Math.floor(r() * 5), r() < 0.5 ? GLOW[1] + 'dd' : GLOW[0] + 'dd');
        }
      }
    o.blit(out, 0, 0);
    return o;
  };
  add('death', [base, kneel1, kneel2, dissolve(kneel2, 0.35, 1), dissolve(kneel2, 0.7, 2), dissolve(kneel2, 0.95, 3)], 7, 0);
  // VICTORY: arm raised, energy flare
  add('victory', [0, 1, 2, 3].map((i) => sorcerer({
    arms: [[7, 13, 6, 18], [15, 13, 18, 6]], bob: i % 2 ? 0 : 0, phase: i,
    fx: (im) => {
      orb(im, 19, 4.5, 1.5 + (i % 2), [GLOW[0] + 'cc', '#ffffff']);
      sparks(im, 19, 5, 3 + i, i % 2 ? GLOW[1] : GLOW[0], rng, 4 + i);
    },
  })), 6, -1);
  return { frames, anims };
}

/* =====================================================================
 * SECOND CHARACTER: the Cursed King (original design)
 * crimson swept-back hair, black demon markings, white kimono with black trim
 * ===================================================================== */
const KING_PAL = {
  H: '#f0485c', h: '#b01e3a', d: '#5e0f22', S: '#f2c4a0', s: '#c98d6e', E: '#ff2a3d', M: '#140a12',
  k: '#170c22', R: '#e6e1ec', r: '#b9b0c8', L: '#ffffff', P: '#1a1020', p: '#3a2438', n: '#2a1e30', B: '#0c0916',
};
const KING_HEAD_DOWN = [
  '..........H.',
  '....H...HH.H',
  '...hHH.HHHHH',
  '...hHHHHHHHH',
  '..dhHHHHHHHH',
  '...dhhHHHhHH',
  '....dhSSMSSS',
  '.....hSkkSSS',
  '.....hSEESSS',
  '.....dSMSSSS',
  '......SMMSSS',
  '.......sSSkk',
  '........ssSS',
];
const KING_GLOW = ['#ff2a3d', '#ff9a9a'];

function withKing(fn) {
  const prev = [SP, HEADS, GLOW];
  SP = KING_PAL;
  HEADS = { down: KING_HEAD_DOWN, up: HEAD_UP, side: HEAD_SIDE };
  GLOW = KING_GLOW;
  try { return fn(); } finally { [SP, HEADS, GLOW] = prev; }
}

// crescent slash: centre (cx,cy), radius r, facing angle a (rad), half-span (rad)
function crescent(im, cx, cy, r, a, span, cols, thick = 2) {
  for (let t = -span; t <= span; t += 0.02) {
    const k = 1 - Math.abs(t) / span; // thickest in the middle
    for (let w = 0; w < Math.max(1, Math.round(thick * k + 0.4)); w++) {
      const rr = r - w;
      im.set(cx + Math.cos(a + t) * rr, cy + Math.sin(a + t) * rr, cols[Math.min(cols.length - 1, w)]);
    }
  }
}
function flames(im, n, rng, cols) {
  const pts = [];
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.alpha(x, y) > 200 && (im.alpha(x - 1, y) < 40 || im.alpha(x + 1, y) < 40 || im.alpha(x, y - 1) < 40)) pts.push([x, y]);
  for (let i = 0; i < n && pts.length; i++) {
    const [x, y] = pts[Math.floor(rng() * pts.length)];
    const len = 1 + Math.floor(rng() * 3);
    for (let j = 1; j <= len; j++) im.set(x + Math.round(rng() * 2 - 1), y - j, cols[Math.min(cols.length - 1, j - 1)]);
  }
}

function kingCasts(add, rng) {
  // CLEAVE: arm drawn back over the shoulder, then a wide crimson crescent swipe
  add('cast_red', [
    sorcerer({ arms: [[7, 13, 6, 18], [15, 13, 17, 8]], phase: 0 }),
    sorcerer({ arms: [[7, 13, 6, 18], [15, 13, 19, 16]], phase: 1, fx: (im) => crescent(im, 13, 13, 10, 0, 1.2, ['#ffffff', '#ff6a7a', '#b3001b'], 3) }),
    sorcerer({ arms: [[7, 13, 6, 18], [15, 13, 19, 16]], phase: 0, fx: (im) => { crescent(im, 13, 13, 11, 0.2, 1.0, ['#ff6a7aaa', '#b3001b88'], 2); sparks(im, 21, 14, 6, '#ff9a9a', rng, 4); } }),
  ], 14, 0);
  // SLICE: hands cross at the chest, then a flick that throws invisible blades
  add('cast_blue', [
    sorcerer({ arms: [[7, 13, 13, 15], [15, 13, 9, 15]], phase: 0 }),
    sorcerer({ arms: [[7, 13, 6, 18], [15, 13, 19, 13]], phase: 1, fx: (im) => { [10, 13, 16].forEach((y) => im.line(19, y, 23, y - 3, '#ffffff')); } }),
    sorcerer({ arms: [[7, 13, 6, 18], [15, 13, 19, 13]], phase: 0, fx: (im) => { [9, 13, 17].forEach((y) => im.line(20, y, 23, y - 2, '#ffd0e0aa')); } }),
  ], 12, 0);
  // DEMON SHRINE: hands joined in a seal, dark crimson flames rise around him
  const seal = [[7, 13, 10, 14], [15, 13, 12, 14]];
  add('cast_purple', [0, 1, 2, 3].map((i) => sorcerer({
    arms: seal, phase: i,
    fx: (im) => {
      flames(im, 6 + i * 8, rng, ['#ff2a3d', '#b3001b', '#3a0010']);
      if (i >= 2) { im.set(9, 8, '#ffffff'); im.set(14, 8, '#ffffff'); }
      if (i === 3) im.ring(12, 13, 11, 1, '#ff2a3d88');
    },
  })), 5, 0);
}

function slashArc() {
  const im = new Img(32, 32);
  crescent(im, 10, 16, 14, 0, 1.25, ['#ffffff', '#ffd0d8', '#ff3b4e', '#b3001b'], 4);
  crescent(im, 10, 16, 9, 0, 0.9, ['#ff6a7a99'], 1);
  return im;
}
function sliceBlade() {
  const im = new Img(12, 14);
  crescent(im, -1, 7, 11, 0, 0.62, ['#ffffff', '#ffb0c8', '#ff3b6e'], 3);
  return im.outline('#3a0010');
  return im;
}
function cutLine() {
  const im = new Img(22, 3);
  im.rect(2, 1, 18, 1, '#ffffff');
  im.rect(0, 1, 2, 1, '#ff3b4e'); im.rect(20, 1, 2, 1, '#ff3b4e');
  im.rect(6, 0, 10, 1, '#ff9aa888'); im.rect(6, 2, 10, 1, '#ff9aa888');
  return im;
}
function shrine() {
  const im = new Img(56, 60);
  const dark = '#1a0608', wood = '#5a0a14', woodL = '#8a1a28', black = '#0a0003';
  // skull pile at the base
  for (let i = 0; i < 9; i++) {
    const x = 5 + i * 5.6, y = 55 - (i % 2) * 2;
    im.disc(x, y, 2.8, '#e8e0d0');
    im.set(x - 1, y - 0.5, black); im.set(x + 0.6, y - 0.5, black);
  }
  im.rect(6, 44, 44, 6, '#2a0a10');
  im.rect(6, 44, 44, 1, '#4a1420');
  // pillars
  im.rect(11, 20, 4, 24, wood); im.rect(11, 20, 1, 24, woodL);
  im.rect(41, 20, 4, 24, wood); im.rect(41, 20, 1, 24, woodL);
  // the maw inside the shrine
  im.rect(16, 22, 24, 22, black);
  for (let y = 26; y < 44; y++) for (let x = 18; x < 38; x++) {
    const d = Math.hypot(x - 28, y - 35) / 12;
    if (d < 1) im.set(x, y, `#ff2a3d${Math.round((1 - d) * 200).toString(16).padStart(2, '0')}`);
  }
  for (let x = 17; x < 39; x += 3) { im.set(x, 23, '#f0f0f0'); im.set(x + 1, 24, '#f0f0f0'); im.set(x, 43, '#f0f0f0'); im.set(x + 1, 42, '#f0f0f0'); }
  im.set(24, 31, '#ffffff'); im.set(32, 31, '#ffffff');
  // two-tier curved roof with horns
  const roof = (y, x0, x1, h) => {
    for (let x = x0; x <= x1; x++) {
      const e = Math.min(x - x0, x1 - x) ;
      const lift = e < 4 ? 4 - e : 0;
      im.rect(x, y - lift, 1, h, dark);
      im.set(x, y - lift, '#3a0c14');
      im.set(x, y - lift + h - 1, '#ff2a3d');
    }
  };
  roof(15, 1, 54, 5);
  im.rect(14, 11, 28, 4, wood);
  roof(7, 9, 46, 4);
  im.line(20, 4, 16, 0, '#e8e0d0'); im.line(36, 4, 40, 0, '#e8e0d0');
  im.rect(26, 2, 4, 4, '#ff2a3d'); im.set(27, 3, '#ffffff');
  return im.outline('#000000');
}
function iconCleave() {
  const im = new Img(20, 20);
  crescent(im, 5, 10, 11, 0, 1.15, ['#ffffff', '#ff6a7a', '#b3001b'], 4);
  return im.outline(EO);
}
function iconSlice() {
  const im = new Img(20, 20);
  [[3, 14, 14, 3], [6, 17, 17, 6], [3, 8, 9, 2]].forEach(([a, b, c, d], i) => { im.line(a, b, c, d, i === 1 ? '#ffffff' : '#ffb0c8', 2); });
  return im.outline(EO);
}
function iconShrine() {
  const full = shrine();
  const im = new Img(20, 20);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
    const p = full.get(Math.floor(x * 2.8), Math.floor(y * 3));
    if (p && p[3] > 100) im.set(x, y, p);
  }
  return im;
}

/* =====================================================================
 * ENEMIES (16x16, boss 32x32)
 * ===================================================================== */
const EO = '#0a0410';
function lesser(f) {
  const im = new Img(16, 16);
  im.ellipse(8, 7.5, 6.2, 6, '#6b4a8f');
  for (let x = 2; x < 14; x++) {
    const h = 12 + Math.round(Math.sin(x * 1.3 + f * 1.6) * 1.2);
    if ((x + f) % 4 === 0) continue;
    im.rect(x, 9, 1, h - 9 + 1, '#6b4a8f');
  }
  im.ellipse(6, 4.5, 3, 2, '#9a76c2');
  im.set(4, 4, '#c7a8ec'); im.set(5, 3, '#c7a8ec');
  for (let x = 3; x < 13; x++) im.set(x, 12 + Math.round(Math.sin(x * 1.3 + f * 1.6)), '#4a3166');
  // eye
  im.rect(6, 5, 4, 3, '#fff2b0');
  im.rect(6, 4, 4, 1, '#2b1838');
  const px = 7 + [0, 1, 0, -1][f];
  im.rect(px, 5, 2, 2, '#e0204a');
  im.set(px, 5, '#ff8090');
  // mouth
  im.rect(5, 9, 6, 2, '#1a0b22');
  im.set(6, 9, '#f2f2f2'); im.set(9, 9, '#f2f2f2'); im.set(7, 10, '#f2f2f2');
  return im.outline(EO);
}
function hunter(f) {
  const im = new Img(16, 16);
  // tattered cloak
  for (let y = 8; y < 15; y++) {
    const w = 3 + Math.floor((y - 8) * 0.8);
    im.rect(8 - w, y, w * 2, 1, y > 12 ? '#7a1530' : '#b3263e');
  }
  for (let x = 2; x < 14; x += 2) im.clear(x + (f % 2), 14);
  // skull head
  im.ellipse(8, 5.5, 4.5, 4, '#b3263e');
  im.rect(5, 3, 6, 2, '#e0485a');
  // horns
  im.set(3, 3, '#e8dcc0'); im.set(3, 2, '#e8dcc0'); im.set(2, 1, '#e8dcc0'); im.set(4, 2, '#cbbd9c');
  im.set(12, 3, '#e8dcc0'); im.set(12, 2, '#e8dcc0'); im.set(13, 1, '#e8dcc0'); im.set(11, 2, '#cbbd9c');
  // eyes (slanted, glowing)
  im.set(5, 5, '#ffe066'); im.set(6, 6, '#ffe066'); im.set(5, 6, '#ff9d00');
  im.set(10, 5, '#ffe066'); im.set(9, 6, '#ffe066'); im.set(10, 6, '#ff9d00');
  // jaw
  im.rect(6, 8, 4, 1, '#2a0610');
  im.set(6, 8, '#f0e8d8'); im.set(8, 8, '#f0e8d8');
  // claws
  const cy = 10 + (f % 2);
  im.set(2, cy, '#e8dcc0'); im.set(1, cy + 1, '#e8dcc0'); im.set(13, cy, '#e8dcc0'); im.set(14, cy + 1, '#e8dcc0');
  return im.outline(EO);
}
function ambush(f) {
  const im = new Img(16, 16);
  const lift = f % 2;
  // legs
  const legs = [[5, 8, 1, 6 - lift], [5, 10, 0, 12 + lift], [6, 11, 2, 14 - lift], [10, 8, 14, 6 + lift - 1], [10, 10, 15, 12 - lift + 1], [9, 11, 13, 14 + lift - 1]];
  legs.forEach(([a, b, c, d]) => im.line(a, b, c, d, '#22562e'));
  im.ellipse(8, 8.5, 5, 4.3, '#3e8a4a');
  im.ellipse(8, 6.5, 3.5, 1.6, '#6cc46a');
  im.rect(5, 10, 6, 1, '#22562e');
  // eyes
  im.rect(6, 7, 2, 2, '#f6ff7a'); im.rect(9, 7, 2, 2, '#f6ff7a');
  im.set(4, 8, '#7affef'); im.set(12, 8, '#7affef');
  im.set(6 + (f >> 1), 7, '#1a2a10'); im.set(9 + (f >> 1), 7, '#1a2a10');
  // fangs
  im.set(7, 12, '#f2f2f2'); im.set(9, 12, '#f2f2f2');
  return im.outline(EO);
}
function shadow(f) {
  const im = new Img(16, 16);
  im.disc(8, 4.5, 3.2, '#1a1424');
  for (let y = 7; y < 15; y++) {
    const w = Math.max(1, 4 - Math.floor((y - 7) / 2));
    const sway = Math.round(Math.sin(y * 0.8 + f * 1.5));
    im.rect(8 - w + sway, y, w * 2, 1, '#1a1424');
  }
  // arms
  im.line(5, 8, 2, 11 + (f % 2), '#1a1424'); im.line(10, 8, 13, 11 + ((f + 1) % 2), '#1a1424');
  // wisps
  im.set(3 + f, 14, '#2c2240'); im.set(12 - f, 13, '#2c2240');
  // edge glow
  const e = im.edgeOnly('#5a3f8f');
  im.blit(e, 0, 0);
  im.set(6, 4, '#ffffff'); im.set(7, 4, '#dcd0ff'); im.set(9, 4, '#ffffff'); im.set(10, 4, '#dcd0ff');
  im.set(8, 6, '#7d5bd6');
  return im.outline(EO);
}
function armored(f, cracked) {
  const im = new Img(16, 16);
  const lift = f % 2;
  im.rect(3, 13 - lift, 2, 2, '#39445a'); im.rect(11, 13 - lift, 2, 2, '#39445a');
  im.rect(6, 13 - (1 - lift), 1, 2, '#39445a'); im.rect(9, 13 - (1 - lift), 1, 2, '#39445a');
  im.ellipse(8, 8, 7, 6.2, '#5b6b82');
  im.ellipse(7, 5.5, 4.5, 2.5, '#8fa3bf');
  im.rect(2, 8, 12, 1, '#39445a');
  im.rect(7, 2, 2, 6, '#39445a');
  [[4, 6], [11, 6], [4, 10], [11, 10], [8, 11]].forEach(([x, y]) => im.set(x, y, '#c5d3e6'));
  im.rect(4, 10, 8, 2, '#141822');
  const ex = 6 + [0, 1, 2, 1][f];
  im.rect(ex, 10, 3, 1, '#ff8a2a'); im.set(ex + 1, 11, '#ffd08a');
  if (cracked) {
    im.line(3, 5, 6, 8, '#1a1f2a'); im.line(6, 8, 5, 11, '#1a1f2a');
    im.line(12, 4, 10, 7, '#ff6a1a'); im.line(10, 7, 12, 9, '#ff6a1a');
    im.set(9, 4, '#ff6a1a');
  }
  return im.outline(EO);
}
function boss(f) {
  const im = new Img(32, 32);
  const open = [1, 3, 5, 3][f];
  // claws/arms
  im.line(5, 18, 1, 26 - (f % 2), '#24082f', 2); im.line(26, 18, 30, 26 - ((f + 1) % 2), '#24082f', 2);
  im.set(0, 27, '#e8e0d0'); im.set(2, 28, '#e8e0d0'); im.set(31, 27, '#e8e0d0'); im.set(29, 28, '#e8e0d0');
  im.ellipse(16, 17, 13, 12, '#3a0f4f');
  im.ellipse(14, 11, 8, 5, '#6b2a8a');
  // crown of horns
  [[6, 7, 3, 0], [10, 6, 8, 0], [16, 5, 16, 0], [22, 6, 24, 0], [26, 7, 29, 0]].forEach(([a, b, c, d]) => {
    im.line(a, b, c, d + 1, '#e8e0d0', 2); im.set(c, d + 1, '#ffffff');
  });
  // runes
  [[5, 16], [6, 18], [26, 16], [25, 18], [8, 23], [23, 23]].forEach(([x, y]) => im.set(x, y, '#ff4fd8'));
  // eyes
  const blink = f === 3;
  im.disc(16, 12, 3.5, blink ? '#24082f' : '#ff2a6d');
  if (!blink) { im.rect(15, 10, 2, 5, '#12020a'); im.set(15, 10, '#ffd0e0'); }
  im.disc(9, 14, 2, '#ff2a6d'); im.set(9, 14, '#12020a');
  im.disc(23, 14, 2, '#ff2a6d'); im.set(22, 14, '#12020a');
  // maw
  im.ellipse(16, 22, 9, 1.5 + open / 2, '#12020a');
  for (let x = 9; x <= 23; x += 2) {
    im.set(x, Math.round(22 - (1.5 + open / 2) + 1), '#f0f0f0');
    im.set(x + 1, Math.round(22 + (1.5 + open / 2) - 1), '#f0f0f0');
  }
  if (open > 3) im.rect(14, 22, 4, 2, '#ff2a6d');
  return im.outline(EO);
}

/* =====================================================================
 * ITEMS, PROJECTILES, FX
 * ===================================================================== */
function fragment(f) {
  const im = new Img(10, 10);
  const w = [3, 2, 1, 2][f];
  for (let y = 0; y < 9; y++) {
    const half = Math.max(0, Math.round(w * (1 - Math.abs(y - 4) / 4.5)));
    for (let x = -half; x <= half; x++) {
      const c = x < 0 ? '#d29bff' : x === 0 ? '#9b5cff' : '#5b2bb0';
      im.set(5 + x, y + 0.5, f === 2 ? '#c79cff' : f === 3 ? (x < 0 ? '#5b2bb0' : x === 0 ? '#9b5cff' : '#d29bff') : c);
    }
  }
  im.set(5 - (f === 0 ? 1 : 0), 2, '#ffffff');
  return im;
}
function heartImg(w = 14) {
  const im = new Img(w, w);
  const rows = ['.RR..RR.', 'RHRRRRRR', 'RHRRRRRR', 'RRRRRRRR', '.RRRRRR.', '..RRRR..', '...RR...'];
  im.stamp(rows, Math.floor((w - 8) / 2), Math.floor((w - 7) / 2), { R: '#ff2d55', H: '#ffc2cf' });
  return im;
}
function pickup(kind, f) {
  const im = new Img(14, 14);
  if (kind === 'heart') {
    im.blit(heartImg(14), 0, f ? -1 : 0);
  } else if (kind === 'speed') {
    im.disc(7, 7, 6, '#0e3a44');
    im.ring(7, 7, 6, 1, f ? '#62fff2' : '#22e3cf');
    im.stamp(['...YY', '..YY.', '.YYYY', '...Y.', '..Y..', '.Y...'], 4, 4, { Y: f ? '#ffffff' : '#fff36a' });
  } else {
    im.disc(7, 7, 6, '#2a124a');
    im.ring(7, 7, 6, 1, f ? '#d79bff' : '#9b5cff');
    im.stamp(['GGGGG', '.TTT.', '..T..', '.T.T.', 'GGGGG'], 5, 4, { G: '#f0e0b0', T: f ? '#ffffff' : '#62fff2' });
  }
  return im.outline(EO);
}
function coin(f) {
  const im = new Img(10, 10);
  const rx = [4, 3, 1, 3][f];
  im.ellipse(5, 5, rx + 0.5, 4.5, '#c98a1a');
  im.ellipse(5, 5, Math.max(0.6, rx - 0.5), 3.5, '#ffd24a');
  if (rx > 2) { im.set(5, 5, '#9b5cff'); im.set(4, 5, '#9b5cff'); }
  im.set(5 - Math.floor(rx / 2), 3, '#fff6c8');
  return im;
}
function redOrb(f) {
  const im = new Img(12, 12);
  const r = mulberry32(10 + f);
  orb(im, 6, 6, 4.2 + (f % 2) * 0.5, ['#a8102acc', '#ff3b4e', '#ff9a9a', '#ffffff']);
  for (let i = 0; i < 4; i++) { const a = r() * 6.28; im.set(6 + Math.cos(a) * 5.4, 6 + Math.sin(a) * 5.4, '#ff6a6a'); }
  return im;
}
function purpleOrb(f) {
  const im = new Img(24, 24);
  im.disc(12, 12, 11, '#3a0a7a55');
  orb(im, 12, 12, 9, ['#5a12a8', '#9b30ff', '#d38cff', '#f4e2ff', '#ffffff']);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + f * 0.26;
    im.line(12 + Math.cos(a) * 8, 12 + Math.sin(a) * 8, 12 + Math.cos(a) * 11.5, 12 + Math.sin(a) * 11.5, i % 2 ? '#ff4a6a' : '#4a8cff');
  }
  return im;
}
function bossOrb(f) {
  const im = new Img(10, 10);
  orb(im, 5, 5, 4 + f * 0.4, ['#3a0010', '#ff2a6d', '#ffc0d8']);
  return im.outline('#12020a');
}
function vortex() {
  const im = new Img(48, 48);
  const cols = ['#0b1e66', '#1f47c9', '#3d7bff', '#7ab8ff', '#d6ecff'];
  for (let arm = 0; arm < 3; arm++)
    for (let t = 0; t < 1; t += 0.004) {
      const ang = arm * (Math.PI * 2 / 3) + t * Math.PI * 3.2;
      const rad = 22 * (1 - t);
      const c = cols[Math.min(cols.length - 1, Math.floor(t * cols.length))];
      im.set(24 + Math.cos(ang) * rad, 24 + Math.sin(ang) * rad, c);
      if (t > 0.3) im.set(24 + Math.cos(ang) * (rad + 1), 24 + Math.sin(ang) * (rad + 1), c + '88');
    }
  im.disc(24, 24, 3, '#e8f6ff');
  im.disc(24, 24, 1.5, '#ffffff');
  return im;
}
function glowTex(size, falloff = 2) {
  const im = new Img(size, size);
  const c = size / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / c;
      if (d >= 1) continue;
      const a = Math.pow(1 - d, falloff);
      // quantise for a retro banded look
      const q = Math.round(a * 6) / 6;
      if (q > 0) im.set(x, y, [255, 255, 255, Math.round(q * 255)]);
    }
  return im;
}

/* =====================================================================
 * UI
 * ===================================================================== */
function iconRed() {
  const im = new Img(20, 20);
  orb(im, 10, 10, 5, ['#a8102a', '#ff3b4e', '#ffb0b0', '#ffffff']);
  [[0, -1], [1, 0], [0, 1], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].forEach(([dx, dy], i) => {
    const r0 = 6.5, r1 = i < 4 ? 9.5 : 8.5;
    im.line(10 + dx * r0, 10 + dy * r0, 10 + dx * r1, 10 + dy * r1, '#ff6a6a');
  });
  return im.outline(EO);
}
function iconBlue() {
  const im = new Img(20, 20);
  for (let t = 0; t < 1; t += 0.01) {
    const ang = t * Math.PI * 4.5, rad = 1 + t * 8;
    im.set(10 + Math.cos(ang) * rad, 10 + Math.sin(ang) * rad, t > 0.5 ? '#3d7bff' : '#9fd0ff');
    im.set(10 + Math.cos(ang) * rad + 0.6, 10 + Math.sin(ang) * rad, t > 0.5 ? '#1f47c9' : '#d6ecff');
  }
  im.disc(10, 10, 1.6, '#ffffff');
  return im.outline(EO);
}
function iconPurple() {
  const im = new Img(20, 20);
  im.ring(10, 10, 9.5, 1, '#ff4a6a');
  im.ring(10, 10, 8.3, 1, '#4a8cff');
  orb(im, 10, 10, 6.5, ['#5a12a8', '#9b30ff', '#d38cff', '#ffffff']);
  im.set(7, 7, '#ffffff'); im.set(8, 6, '#ffffff');
  return im.outline(EO);
}
function iconPause() {
  const im = new Img(12, 12);
  im.rect(2, 1, 3, 10, '#e8e6ff'); im.rect(7, 1, 3, 10, '#e8e6ff');
  return im.outline(EO);
}
function iconSkull() {
  const im = new Img(10, 10);
  im.stamp(['.WWWWWW.', 'WWWWWWWW', 'WKKWWKKW', 'WKKWWKKW', 'WWWKKWWW', '.WWWWWW.', '.W.WW.W.'], 1, 1, { W: '#f0e6ff', K: '#ff2a6d' });
  return im.outline(EO);
}
function iconLock() {
  const im = new Img(10, 12);
  im.ring(5, 4.5, 3.5, 1, '#a9a3c9');
  im.rect(1, 5, 8, 6, '#6a6390'); im.rect(1, 5, 8, 1, '#a9a3c9');
  im.rect(4, 7, 2, 2, '#1a1430');
  return im.outline(EO);
}
function iconStar() {
  const im = new Img(9, 9);
  im.stamp(['....Y....', '...YYY...', 'YYYYYYYYY', '.YYYYYYY.', '..YYYYY..', '.YYY.YYY.', '.YY...YY.'], 0, 1, { Y: '#ffd24a' });
  return im.outline(EO);
}
function iconArrow() {
  const im = new Img(9, 9);
  im.stamp(['...W', '..WW', '.WWW', 'WWWW', '.WWW', '..WW', '...W'], 2, 1, { W: '#ffffff' });
  return im;
}
function upgradeIcon(kind) {
  const im = new Img(16, 16);
  if (kind === 'speed') { im.stamp(['....YYY', '...YYY.', '..YYYYY', '....YY.', '...YY..', '..YY...', '.Y.....'], 4, 4, { Y: '#62fff2' }); }
  if (kind === 'red') orb(im, 8, 8, 5, ['#a8102a', '#ff3b4e', '#ffb0b0', '#ffffff']);
  if (kind === 'blue') { const v = vortex(); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const p = v.get(x * 3, y * 3); if (p[3]) im.set(x, y, p); } }
  if (kind === 'purple') orb(im, 8, 8, 6, ['#5a12a8', '#9b30ff', '#d38cff', '#ffffff']);
  if (kind === 'lives') im.blit(heartImg(16), 0, 1);
  return im.outline(EO);
}
function joyBase() {
  const im = new Img(72, 72);
  im.disc(36, 36, 35, '#ffffff18');
  im.ring(36, 36, 35, 2, '#ffffffcc');
  im.ring(36, 36, 24, 1, '#ffffff40');
  const tri = (cx, cy, dx, dy) => {
    for (let i = 0; i < 4; i++) for (let j = -i; j <= i; j++) im.set(cx + dx * (3 - i) + dy * j, cy + dy * (3 - i) + dx * j, '#ffffffcc');
  };
  tri(36, 5, 0, -1); tri(36, 67, 0, 1); tri(5, 36, -1, 0); tri(67, 36, 1, 0);
  return im;
}
function joyKnob() {
  const im = new Img(30, 30);
  im.disc(15, 15, 14, '#3b2a6e');
  im.disc(15, 15, 12, '#6a4fc0');
  im.disc(13, 12, 7, '#9a82ff');
  im.disc(12, 10, 3, '#d8ccff');
  im.ring(15, 15, 14, 1.5, '#e8e0ff');
  return im;
}
function btnBase(size) {
  const im = new Img(size, size);
  const c = size / 2;
  im.disc(c, c, c - 1, '#0c0a1ee6');
  im.disc(c, c, c - 4, '#ffffff10');
  im.ring(c, c, c - 1, 2, '#ffffff');
  im.ring(c, c, c - 4, 1, '#ffffff55');
  return im;
}
function panel() {
  const im = new Img(24, 24);
  im.rect(1, 1, 22, 22, '#120f28ee');
  im.rect(2, 0, 20, 1, '#ffffff'); im.rect(2, 23, 20, 1, '#ffffff');
  im.rect(0, 2, 1, 20, '#ffffff'); im.rect(23, 2, 1, 20, '#ffffff');
  im.set(1, 1, '#ffffff'); im.set(22, 1, '#ffffff'); im.set(1, 22, '#ffffff'); im.set(22, 22, '#ffffff');
  im.rect(2, 2, 20, 1, '#ffffff22');
  return im;
}

/* =====================================================================
 * TILES (16x16) per theme: floor variants + wall fill
 * ===================================================================== */
const THEMES = {
  temple: { floor: ['#10141f', '#0a0d16', '#161c2b', '#13261f'], wall: ['#070910', '#0c1418', '#0f2a2a'] },
  city: { floor: ['#121019', '#0c0b12', '#1a1724', '#2a2233'], wall: ['#08060c', '#120a16', '#3a1438'] },
  shrine: { floor: ['#1a0f12', '#120a0c', '#24151a', '#3a1a14'], wall: ['#0a0506', '#160a0b', '#3a0f0a'] },
  void: { floor: ['#0b0718', '#06040e', '#16102c', '#6a4fbf'], wall: ['#040209', '#0d0820', '#2a1660'] },
};
function floorTile(theme, v) {
  const [base, dark, light, acc] = THEMES[theme].floor;
  const r = mulberry32(theme.length * 100 + v * 7);
  const im = new Img(16, 16);
  im.rect(0, 0, 16, 16, base);
  if (theme === 'temple') {
    const off = v % 2 ? 4 : 0;
    for (let y = 0; y < 16; y += 8) {
      im.rect(0, y, 16, 1, dark);
      const o = (y / 8) % 2 ? off + 8 : off;
      im.rect(o % 16, y, 1, 8, dark);
      im.rect(((o % 16) + 1) % 16, y + 1, 6, 1, light);
    }
    if (v === 2) for (let i = 0; i < 6; i++) im.set(r() * 16, 10 + r() * 6, acc);
    if (v === 3) { im.line(3, 3, 7, 6, dark); im.line(7, 6, 6, 9, dark); }
  } else if (theme === 'city') {
    for (let i = 0; i < 26; i++) im.set(r() * 16, r() * 16, r() < 0.5 ? dark : light);
    if (v === 1) im.rect(0, 7, 16, 1, acc);
    if (v === 2) { im.line(2, 14, 9, 8, dark); im.line(9, 8, 13, 9, dark); }
    if (v === 3) { im.ring(8, 8, 5, 1, dark); im.rect(5, 8, 6, 1, dark); }
  } else if (theme === 'shrine') {
    for (let x = 0; x < 16; x += 4) im.rect(x, 0, 1, 16, dark);
    for (let x = 1; x < 16; x += 4) im.rect(x, 0, 1, 16, light);
    im.rect((v * 4 + 2) % 16, (v * 5) % 16, 1, 3, dark);
    if (v === 3) { im.rect(5, 5, 5, 7, '#d8c9a0'); im.rect(6, 6, 3, 1, acc); im.rect(7, 8, 1, 3, acc); }
  } else {
    for (let i = 0; i < 4; i++) im.set(r() * 16, r() * 16, light);
    if (v % 2) im.set(r() * 16, r() * 16, acc);
    if (v === 2) { im.rect(0, 15, 16, 1, '#120c26'); im.rect(15, 0, 1, 16, '#120c26'); }
  }
  return im;
}
function wallTile(theme) {
  const [base, mid, acc] = THEMES[theme].wall;
  const r = mulberry32(theme.length * 31);
  const im = new Img(16, 16);
  im.rect(0, 0, 16, 16, base);
  if (theme === 'temple') { im.rect(4, 4, 8, 8, mid); im.stamp(['.A.', 'AAA', '.A.'], 6, 6, { A: acc }); }
  else if (theme === 'city') { for (let y = 3; y < 14; y += 4) for (let x = 3; x < 14; x += 4) im.rect(x, y, 2, 2, r() < 0.35 ? acc : mid); }
  else if (theme === 'shrine') { im.rect(2, 2, 12, 12, mid); im.rect(7, 3, 2, 10, acc); im.rect(3, 7, 10, 2, acc); }
  else { for (let i = 0; i < 18; i++) im.set(r() * 16, r() * 16, r() < 0.3 ? acc : mid); }
  return im;
}

/* =====================================================================
 * BITMAP FONT (5x7 glyphs, baked 1px outline)
 * ===================================================================== */
const GLYPHS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
  ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
  ';': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.#...'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '[': ['.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'],
  ']': ['.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '^': ['..#..', '.#.#.', '#...#', '.....', '.....', '.....', '.....'],
};
function buildFont() {
  const chars = Object.keys(GLYPHS);
  const cw = 7, ch = 9, cols = 16;
  const im = new Img(cols * cw, Math.ceil(chars.length / cols) * ch);
  const xml = [];
  chars.forEach((c, i) => {
    const gx = (i % cols) * cw, gy = Math.floor(i / cols) * ch;
    const g = new Img(cw, ch);
    GLYPHS[c].forEach((row, y) => [...row].forEach((p, x) => { if (p === '#') g.set(x + 1, y + 1, '#ffffff'); }));
    g.outline('#000000', true);
    im.blit(g, gx, gy);
    xml.push(`    <char id="${c.charCodeAt(0)}" x="${gx}" y="${gy}" width="${cw}" height="${ch}" xoffset="0" yoffset="0" xadvance="6" page="0" chnl="15"/>`);
  });
  const doc = `<?xml version="1.0"?>\n<font>\n  <info face="cursed-pixel" size="8" bold="0" italic="0" charset="" unicode="1" stretchH="100" smooth="0" aa="0" padding="0,0,0,0" spacing="0,0"/>\n  <common lineHeight="10" base="8" scaleW="${im.w}" scaleH="${im.h}" pages="1" packed="0"/>\n  <pages>\n    <page id="0" file="pixel.png"/>\n  </pages>\n  <chars count="${chars.length}">\n${xml.join('\n')}\n  </chars>\n</font>\n`;
  return { im, doc };
}

/* =====================================================================
 * APP ICONS
 * ===================================================================== */
function appIcon(size, maskable) {
  const s = 32;
  const im = new Img(s, s);
  im.rect(0, 0, s, s, '#07051a');
  for (let r = 16; r > 0; r -= 2) im.disc(16, 17, r, `#5a12a8${Math.round((1 - r / 16) * 120).toString(16).padStart(2, '0')}`);
  const pad = maskable ? 6 : 4;
  const head = sorcerer({ dir: 'down', arms: [[7, 13, 6, 18], [15, 13, 16, 18]], phase: 1 });
  const crop = new Img(24, 24);
  crop.blit(head, 0, 0);
  const tmp = new Img(s, s);
  tmp.blit(crop, 4, pad + 1);
  im.blit(tmp, 0, 0);
  if (!maskable) { im.ring(16, 16, 16, 1, '#9b5cff'); }
  return im.scaled(size / s);
}

/* =====================================================================
 * BUILD
 * ===================================================================== */
function anim(frames, frameRate, repeat = -1) { return { frames, frameRate, repeat }; }

function main() {
  // ---- player (skipped when player.json is marked "custom": true, so your own art is never overwritten)
  const pl = buildPlayer();
  const playerSheet = sheet(pl.frames, 8);
  const pjPath = path.join(OUT, 'sprites/player/player.json');
  const custom = fs.existsSync(pjPath) && JSON.parse(fs.readFileSync(pjPath, 'utf8')).custom === true;
  if (custom) console.log('player.json is marked custom - keeping your player sprites.');
  else save(playerSheet, 'sprites/player/player.png', 3);
  if (!custom) writeJSON(pjPath, {
    _comment: 'Player sprite definition. Replace player.png with your own sheet and update frameWidth/frameHeight/animations. Frame indices are row-major.',
    key: 'player', image: 'player.png', frameWidth: 24, frameHeight: 24,
    origin: [0.5, 0.72], scale: 1, hitRadius: 6, animations: pl.anims,
  });

  // ---- second character: the Cursed King
  const kg = withKing(() => buildPlayer('king'));
  const kingSheet = sheet(kg.frames, 8);
  const kjPath = path.join(OUT, 'sprites/king/king.json');
  const kCustom = fs.existsSync(kjPath) && JSON.parse(fs.readFileSync(kjPath, 'utf8')).custom === true;
  if (!kCustom) {
    save(kingSheet, 'sprites/king/king.png', 3);
    writeJSON(kjPath, {
      _comment: 'Cursed King sprite definition (same format as player.json). cast_red = CLEAVE, cast_blue = SLICE, cast_purple = DEMON SHRINE.',
      key: 'king', image: 'king.png', frameWidth: 24, frameHeight: 24,
      origin: [0.5, 0.72], scale: 1, hitRadius: 6, animations: kg.anims,
    });
  }

  // ---- enemies
  const four = [0, 1, 2, 3];
  const enemies = [];
  const enemy = (key, frames, fw, fh, anims, extra = {}) => {
    save(sheet(frames, 8), `sprites/enemies/${key}.png`);
    enemies.push({ key, file: `sprites/enemies/${key}.png`, frameWidth: fw, frameHeight: fh, anims, ...extra });
  };
  enemy('lesser', four.map(lesser), 16, 16, { move: anim([0, 1, 2, 3], 6) });
  enemy('hunter', four.map(hunter), 16, 16, { move: anim([0, 1, 2, 3], 8) });
  enemy('ambush', four.map(ambush), 16, 16, { move: anim([0, 1, 2, 3], 10) });
  const sh = four.map(shadow);
  enemy('shadow', sh, 16, 16, { move: anim([0, 1, 2, 3], 6) });
  enemy('shadow_outline', sh.map((f) => f.edgeOnly('#c9a4ff')), 16, 16, { move: anim([0, 1, 2, 3], 6) });
  enemy('armored', [...four.map((f) => armored(f, false)), ...four.map((f) => armored(f, true))], 16, 16,
    { move: anim([0, 1, 2, 3], 6), cracked: anim([4, 5, 6, 7], 6) });
  enemy('boss', four.map(boss), 32, 32, { move: anim([0, 1, 2, 3], 5) });

  // ---- items / fx
  const items = [];
  const item = (key, frames, anims, dir = 'items') => {
    save(sheet(frames, 8), `sprites/${dir}/${key}.png`);
    items.push({ key, file: `sprites/${dir}/${key}.png`, frameWidth: frames[0].w, frameHeight: frames[0].h, anims });
  };
  item('fragment', four.map(fragment), { spin: anim([0, 1, 2, 3], 8) });
  item('pickup_heart', [0, 1].map((f) => pickup('heart', f)), { idle: anim([0, 1], 3) });
  item('pickup_speed', [0, 1].map((f) => pickup('speed', f)), { idle: anim([0, 1], 4) });
  item('pickup_cooldown', [0, 1].map((f) => pickup('cooldown', f)), { idle: anim([0, 1], 4) });
  item('coin', four.map(coin), { spin: anim([0, 1, 2, 3], 8) });
  item('red_orb', four.map(redOrb), { fly: anim([0, 1, 2, 3], 16) }, 'fx');
  item('purple_orb', four.map(purpleOrb), { fly: anim([0, 1, 2, 3], 14) }, 'fx');
  item('boss_orb', [0, 1].map(bossOrb), { fly: anim([0, 1], 8) }, 'fx');

  const images = [];
  const image = (key, img, rel) => { save(img, rel); images.push({ key, file: rel }); };
  image('vortex', vortex(), 'sprites/fx/vortex.png');
  image('fx_glow', glowTex(32, 1.6), 'sprites/fx/glow.png');
  image('fx_glow_small', glowTex(12, 1.4), 'sprites/fx/glow_small.png');
  const spark = new Img(5, 5); spark.stamp(['..W..', '.WWW.', 'WWWWW', '.WWW.', '..W..'], 0, 0, { W: '#ffffff' });
  image('fx_spark', spark, 'sprites/fx/spark.png');
  const dot = new Img(2, 2); dot.rect(0, 0, 2, 2, '#ffffff');
  image('fx_dot', dot, 'sprites/fx/dot.png');
  const ringI = new Img(32, 32); ringI.ring(16, 16, 15, 2, '#ffffff'); ringI.ring(16, 16, 12, 1, '#ffffff66');
  image('fx_ring', ringI, 'sprites/fx/ring.png');
  const smoke = new Img(8, 8); smoke.disc(4, 4, 3.6, '#ffffff99'); smoke.disc(3.5, 3.5, 2, '#ffffff');
  image('fx_smoke', smoke, 'sprites/fx/smoke.png');

  image('icon_red', iconRed(), 'ui/icon_red.png');
  image('icon_cleave', iconCleave(), 'ui/icon_cleave.png');
  image('icon_slice', iconSlice(), 'ui/icon_slice.png');
  image('icon_shrine', iconShrine(), 'ui/icon_shrine.png');
  image('fx_slash_arc', slashArc(), 'sprites/fx/slash_arc.png');
  image('fx_slice', sliceBlade(), 'sprites/fx/slice.png');
  image('fx_cut', cutLine(), 'sprites/fx/cut.png');
  image('shrine', shrine(), 'sprites/fx/shrine.png');
  image('icon_blue', iconBlue(), 'ui/icon_blue.png');
  image('icon_purple', iconPurple(), 'ui/icon_purple.png');
  image('icon_pause', iconPause(), 'ui/icon_pause.png');
  image('icon_skull', iconSkull(), 'ui/icon_skull.png');
  image('icon_lock', iconLock(), 'ui/icon_lock.png');
  image('icon_star', iconStar(), 'ui/icon_star.png');
  image('icon_arrow', iconArrow(), 'ui/icon_arrow.png');
  const hs = new Img(9, 8); hs.stamp(['.RR.RR.', 'RHRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'], 1, 1, { R: '#ff2d55', H: '#ffc2cf' }); hs.outline(EO);
  image('icon_heart', hs, 'ui/icon_heart.png');
  const he = new Img(9, 8); he.stamp(['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'], 1, 1, { R: '#3a2a4a' }); he.outline(EO);
  image('icon_heart_empty', he, 'ui/icon_heart_empty.png');
  for (const k of ['speed', 'red', 'blue', 'purple', 'lives']) image('up_' + k, upgradeIcon(k), `ui/up_${k}.png`);
  image('joy_base', joyBase(), 'ui/joy_base.png');
  image('joy_knob', joyKnob(), 'ui/joy_knob.png');
  image('btn_base', btnBase(44), 'ui/btn_base.png');
  image('btn_base_big', btnBase(62), 'ui/btn_base_big.png');
  image('panel', panel(), 'ui/panel.png');

  for (const t of Object.keys(THEMES)) {
    const fl = sheet([0, 1, 2, 3].map((v) => floorTile(t, v)), 4);
    save(fl, `tiles/floor_${t}.png`);
    items.push({ key: 'floor_' + t, file: `tiles/floor_${t}.png`, frameWidth: 16, frameHeight: 16, anims: {} });
    image('wall_' + t, wallTile(t), `tiles/wall_${t}.png`);
  }

  const font = buildFont();
  save(font.im, 'fonts/pixel.png');
  fs.writeFileSync(path.join(OUT, 'fonts/pixel.xml'), font.doc);

  writeJSON(path.join(OUT, 'manifest.json'), {
    _comment: 'Generated by tools/generate-assets.mjs. Spritesheets get animations named <key>_<anim>.',
    spritesheets: [...enemies, ...items],
    images,
    bitmapFonts: [{ key: 'pixel', png: 'fonts/pixel.png', xml: 'fonts/pixel.xml' }],
  });

  // ---- PWA icons
  const iconDir = path.join(ROOT, 'public', 'icons');
  appIcon(192, false).save(path.join(iconDir, 'icon-192.png'));
  appIcon(512, false).save(path.join(iconDir, 'icon-512.png'));
  appIcon(512, true).save(path.join(iconDir, 'icon-maskable-512.png'));
  appIcon(1024, true).save(path.join(ROOT, 'resources', 'icon.png'));

  if (PREVIEW) {
    fs.mkdirSync(PREVIEW, { recursive: true });
    const scaledAll = previews.filter((p) => !p.rel.startsWith('tiles/') || true).map((p) => p.img.scaled(p.scale));
    const W = Math.max(...scaledAll.map((i) => i.w)) + 8;
    const H = scaledAll.reduce((a, i) => a + i.h + 6, 0);
    const out = new Img(W, H);
    out.rect(0, 0, W, H, '#20203a');
    let y = 0;
    scaledAll.forEach((i) => { out.blit(i, 4, y); y += i.h + 6; });
    out.save(path.join(PREVIEW, 'contact.png'));
    playerSheet.scaled(5).save(path.join(PREVIEW, 'player_x5.png'));
    kingSheet.scaled(5).save(path.join(PREVIEW, 'king_x5.png'));
    const fxp = new Img(160, 70); fxp.rect(0, 0, 160, 70, '#20203a'); fxp.blit(shrine(), 2, 4); fxp.blit(slashArc(), 62, 4); fxp.blit(iconCleave(), 98, 4); fxp.blit(iconSlice(), 120, 4); fxp.blit(iconShrine(), 140, 4); fxp.blit(sliceBlade(), 98, 34); fxp.blit(cutLine(), 120, 36); fxp.scaled(5).save(path.join(PREVIEW, 'king_fx_x5.png'));
  }
  console.log(`Assets generated: ${previews.length} images, ${pl.frames.length} player frames.`);
}
main();
