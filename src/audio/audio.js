// Fully synthesized retro audio (Web Audio API): sound effects and a small chiptune sequencer.
// No audio files are needed, so the game is tiny and works offline.
import { Save } from '../storage/save.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.music = null;
    this.currentTrack = null;
    this.collectFlip = 0;
  }

  // Must be called from a user gesture on mobile.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.ratio.value = 6;
      this.master.connect(this.comp).connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.55;
      this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.22;
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.pendingTrack) { const t = this.pendingTrack; this.pendingTrack = null; this.playMusic(t); }
  }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  get sfxOn() { return this.ctx && Save.settings.sound; }

  // --- primitives -------------------------------------------------------
  tone({ type = 'square', f0, f1 = f0, dur = 0.1, vol = 0.3, at = 0, attack = 0.005, bus, detune = 0 }) {
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus || this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  noiseBurst({ dur = 0.2, vol = 0.3, at = 0, filter = 'lowpass', f0 = 2000, f1 = 200, q = 1, bus }) {
    const c = this.ctx, t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = filter; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(bus || this.sfxBus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  // --- sound effects ----------------------------------------------------
  play(name, opt = {}) {
    if (!this.sfxOn) return;
    const fn = this['sfx_' + name];
    if (fn) fn.call(this, opt);
  }
  sfx_collect() {
    this.collectFlip ^= 1;
    const f = this.collectFlip ? 988 : 1319;
    this.tone({ type: 'square', f0: f, f1: f * 1.25, dur: 0.05, vol: 0.12 });
  }
  sfx_red() {
    this.tone({ type: 'sawtooth', f0: 520, f1: 140, dur: 0.22, vol: 0.25 });
    this.tone({ type: 'square', f0: 260, f1: 90, dur: 0.18, vol: 0.15, detune: 12 });
    this.noiseBurst({ dur: 0.12, vol: 0.2, f0: 4000, f1: 800 });
  }
  // the Cursed King
  sfx_cleave() {
    this.noiseBurst({ dur: 0.16, vol: 0.4, filter: 'highpass', f0: 1200, f1: 6000, q: 0.7 });
    this.noiseBurst({ dur: 0.22, vol: 0.25, filter: 'bandpass', f0: 4000, f1: 600, q: 3, at: 0.03 });
    this.tone({ type: 'sawtooth', f0: 180, f1: 60, dur: 0.18, vol: 0.22 });
  }
  sfx_slice(o) {
    if (o.soft) { this.noiseBurst({ dur: 0.05, vol: 0.08, filter: 'highpass', f0: 3000 + Math.random() * 3000, f1: 8000, q: 1 }); return; }
    [0, 0.04, 0.08].forEach((at) => this.noiseBurst({ dur: 0.09, vol: 0.22, filter: 'bandpass', f0: 2500, f1: 9000, q: 5, at }));
    this.tone({ type: 'triangle', f0: 1800, f1: 2600, dur: 0.08, vol: 0.08 });
  }
  sfx_shrine() {
    // a deep temple bell under a rising choir of detuned saws
    [0, 0.45].forEach((at) => { this.tone({ type: 'sine', f0: 110, f1: 104, dur: 1.4, vol: 0.45, at }); this.tone({ type: 'sine', f0: 277, f1: 270, dur: 1.0, vol: 0.12, at }); });
    for (let i = 0; i < 3; i++) this.tone({ type: 'sawtooth', f0: 55 * (i + 2), f1: 55 * (i + 2) * 1.5, dur: 0.9, vol: 0.06, attack: 0.4, detune: i * 9 - 9 });
    this.noiseBurst({ dur: 1.0, vol: 0.18, filter: 'bandpass', f0: 150, f1: 1200, q: 3, at: 0.1 });
  }
  sfx_explode() {
    this.noiseBurst({ dur: 0.35, vol: 0.45, f0: 3000, f1: 80 });
    this.tone({ type: 'sine', f0: 140, f1: 40, dur: 0.3, vol: 0.4 });
  }
  sfx_blue() {
    this.tone({ type: 'sine', f0: 180, f1: 620, dur: 0.5, vol: 0.25 });
    this.tone({ type: 'triangle', f0: 90, f1: 60, dur: 0.8, vol: 0.3 });
    this.noiseBurst({ dur: 0.9, vol: 0.15, filter: 'bandpass', f0: 300, f1: 2400, q: 4 });
  }
  sfx_vortexHum() {
    this.tone({ type: 'sine', f0: 70, f1: 66, dur: 0.5, vol: 0.12 });
  }
  sfx_charge() {
    const c = this.ctx;
    for (let i = 0; i < 3; i++) this.tone({ type: 'sawtooth', f0: 80 * (i + 1), f1: 640 * (i + 1), dur: 0.75, vol: 0.09, attack: 0.3, detune: i * 7 });
    this.noiseBurst({ dur: 0.75, vol: 0.12, filter: 'bandpass', f0: 200, f1: 5000, q: 6 });
    void c;
  }
  sfx_purple() {
    this.noiseBurst({ dur: 1.1, vol: 0.6, f0: 5000, f1: 60 });
    this.tone({ type: 'sine', f0: 90, f1: 28, dur: 1.0, vol: 0.6 });
    this.tone({ type: 'sawtooth', f0: 880, f1: 55, dur: 0.7, vol: 0.2 });
    this.tone({ type: 'square', f0: 440, f1: 110, dur: 0.5, vol: 0.12, at: 0.05 });
  }
  sfx_kill(o) {
    const p = 1 + Math.min(6, (o.combo || 1) - 1) * 0.12;
    [0, 0.05, 0.1].forEach((at, i) => this.tone({ type: 'square', f0: 660 * p / (i + 1), f1: 330 * p / (i + 1), dur: 0.07, vol: 0.14, at }));
    this.noiseBurst({ dur: 0.18, vol: 0.2, f0: 2500, f1: 300 });
  }
  sfx_hit() { this.tone({ type: 'square', f0: 300, f1: 180, dur: 0.06, vol: 0.12 }); }
  sfx_armor() { this.tone({ type: 'triangle', f0: 1400, f1: 900, dur: 0.08, vol: 0.18 }); this.noiseBurst({ dur: 0.06, vol: 0.12, filter: 'highpass', f0: 3000, f1: 3000 }); }
  sfx_hurt() {
    this.tone({ type: 'square', f0: 440, f1: 70, dur: 0.4, vol: 0.3 });
    this.tone({ type: 'sawtooth', f0: 450, f1: 60, dur: 0.4, vol: 0.18, detune: 25 });
    this.noiseBurst({ dur: 0.25, vol: 0.25, f0: 1500, f1: 200 });
  }
  sfx_death() {
    [0, 0.18, 0.36, 0.54].forEach((at, i) => this.tone({ type: 'square', f0: NOTE(64 - i * 3), f1: NOTE(60 - i * 3), dur: 0.2, vol: 0.2, at }));
    this.noiseBurst({ dur: 1.2, vol: 0.2, at: 0.3, filter: 'bandpass', f0: 2000, f1: 100, q: 2 });
  }
  sfx_pickup() { [0, 0.06, 0.12, 0.18].forEach((at, i) => this.tone({ type: 'square', f0: NOTE(72 + [0, 4, 7, 12][i]), dur: 0.08, vol: 0.14, at })); }
  sfx_spawn() { this.tone({ type: 'sine', f0: 120, f1: 380, dur: 0.35, vol: 0.12 }); }
  sfx_boss() {
    this.tone({ type: 'sawtooth', f0: 55, f1: 40, dur: 1.6, vol: 0.35, attack: 0.1 });
    this.tone({ type: 'sawtooth', f0: 58, f1: 41, dur: 1.6, vol: 0.3, attack: 0.1, detune: 20 });
    this.noiseBurst({ dur: 1.4, vol: 0.3, filter: 'lowpass', f0: 900, f1: 100 });
    [0.2, 0.6, 1.0].forEach((at) => this.tone({ type: 'triangle', f0: 180, f1: 170, dur: 0.35, vol: 0.2, at }));
  }
  sfx_bossShot() { this.tone({ type: 'sawtooth', f0: 220, f1: 110, dur: 0.18, vol: 0.12 }); }
  sfx_levelComplete() {
    const seq = [60, 64, 67, 72, 67, 72, 76, 79];
    seq.forEach((n, i) => this.tone({ type: 'square', f0: NOTE(n + 2), dur: 0.12, vol: 0.16, at: i * 0.09 }));
    this.tone({ type: 'triangle', f0: NOTE(50), dur: 0.8, vol: 0.25, at: 0 });
  }
  sfx_gameOver() {
    [67, 66, 65, 64, 63, 62, 55].forEach((n, i) => this.tone({ type: 'square', f0: NOTE(n - 7), dur: 0.26, vol: 0.16, at: i * 0.22 }));
    this.tone({ type: 'triangle', f0: NOTE(36), dur: 1.8, vol: 0.3, at: 0.2 });
  }
  sfx_click() { this.tone({ type: 'square', f0: 1200, f1: 900, dur: 0.035, vol: 0.08 }); }
  sfx_deny() { this.tone({ type: 'square', f0: 150, f1: 120, dur: 0.12, vol: 0.12 }); }
  sfx_ready() { this.tone({ type: 'triangle', f0: NOTE(79), dur: 0.12, vol: 0.12 }); }
  sfx_combo(o) { this.tone({ type: 'square', f0: NOTE(72 + Math.min(12, (o.combo || 2) * 2)), dur: 0.08, vol: 0.1 }); }
  sfx_buy() { [0, 0.07].forEach((at, i) => this.tone({ type: 'square', f0: NOTE(84 + i * 7), dur: 0.08, vol: 0.12, at })); }

  // --- music ------------------------------------------------------------
  playMusic(track) {
    if (!this.ctx) { this.pendingTrack = track; return; }
    if (this.currentTrack === track && this.music) return;
    this.stopMusic();
    this.currentTrack = track;
    if (!Save.settings.music) return;
    const def = TRACKS[track];
    if (!def) return;
    const m = { def, step: 0, next: this.ctx.currentTime + 0.1 };
    const spb = 60 / def.bpm / 4; // 16th notes
    m.timer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      while (m.next < this.ctx.currentTime + 0.15) {
        this.scheduleStep(def, m.step, m.next, spb);
        m.step = (m.step + 1) % (def.bars * 16);
        m.next += spb;
      }
    }, 30);
    this.music = m;
  }
  stopMusic() {
    if (this.music) clearInterval(this.music.timer);
    this.music = null;
    this.currentTrack = null;
  }
  refreshMusic(track) {
    const t = track || this.currentTrack || this.pendingTrack;
    this.stopMusic();
    if (t) this.playMusic(t);
  }
  scheduleStep(def, step, t, spb) {
    const c = this.ctx;
    const bar = Math.floor(step / 16), s = step % 16;
    const root = def.roots[bar % def.roots.length];
    const voice = (type, freq, dur, vol, detune = 0) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = freq; o.detune.value = detune;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.musicBus);
      o.start(t); o.stop(t + dur + 0.02);
    };
    // bass
    if (def.bass[s] !== '.') {
      const off = def.bass[s] === 'o' ? 12 : 0;
      voice('triangle', NOTE(root + off), spb * 1.8, 0.5);
      voice('square', NOTE(root + off), spb * 1.2, 0.08);
    }
    // arpeggio
    if (def.arp && def.arp[s] !== '.') {
      const chord = def.minor ? [0, 3, 7, 10, 12] : [0, 4, 7, 11, 12];
      const n = root + 24 + chord[(s + bar) % chord.length];
      voice('square', NOTE(n), spb * 0.9, 0.07, 4);
    }
    // lead melody (sparse)
    if (def.lead) {
      const ln = def.lead[(bar * 16 + s) % def.lead.length];
      if (ln) voice('sawtooth', NOTE(ln), spb * 3, 0.05);
    }
    // drums
    if (def.kick[s] === 'x') {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.7, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g).connect(this.musicBus);
      o.start(t); o.stop(t + 0.16);
    }
    if (def.hat[s] !== '.') {
      const src = c.createBufferSource(); src.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = def.hat[s] === 's' ? 1500 : 7000;
      const g = c.createGain();
      const d = def.hat[s] === 's' ? 0.12 : 0.03;
      g.gain.setValueAtTime(def.hat[s] === 's' ? 0.25 : 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      src.connect(f).connect(g).connect(this.musicBus);
      src.start(t, Math.random() * 0.5); src.stop(t + d + 0.01);
    }
  }
}

const mel = (arr, len) => { const o = new Array(len).fill(0); arr.forEach(([i, n]) => { o[i] = n; }); return o; };
const TRACKS = {
  menu: {
    bpm: 84, bars: 4, minor: true, roots: [45, 41, 43, 40],
    bass: 'x.......x...o...', kick: 'x.......x.......', hat: '....s.......s..h',
    arp: 'x.x.x.x.x.x.x.x.',
    lead: mel([[0, 69], [6, 72], [12, 71], [16, 65], [22, 69], [32, 67], [38, 71], [44, 74], [48, 64], [56, 68]], 64),
  },
  game: {
    bpm: 132, bars: 4, minor: true, roots: [38, 38, 41, 36],
    bass: 'x.ox..x.x.ox.xo.', kick: 'x...x...x...x...', hat: 'h.h.s.h.h.h.s.hh',
    arp: 'xxxxxxxxxxxxxxxx',
    lead: mel([[0, 62], [4, 65], [8, 69], [12, 67], [20, 65], [24, 62], [32, 65], [36, 69], [40, 72], [44, 70], [52, 69], [56, 64]], 64),
  },
  boss: {
    bpm: 150, bars: 4, minor: true, roots: [40, 41, 40, 46],
    bass: 'xoxoxoxoxoxoxoxo', kick: 'x..x..x.x..x..x.', hat: 'hhs.hhs.hhs.hhsh',
    arp: 'x.xxx.xxx.xxx.xx',
    lead: mel([[0, 64], [3, 65], [6, 64], [8, 71], [16, 65], [19, 64], [22, 65], [24, 70], [32, 64], [40, 76], [48, 70], [56, 69]], 64),
  },
};

export const Audio = new AudioEngine();

export function vibrate(pattern) {
  if (!Save.settings.vibration) return;
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ }
}
