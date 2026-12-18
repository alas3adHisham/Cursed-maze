// Particle bursts, screen shake, flashes, floating text, shockwave rings and slow motion.
import { Save } from '../storage/save.js';
import { FONT } from '../config/constants.js';

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.emitters = new Map();
    this.timeScale = 1;
    this.slowUntil = 0;
  }
  emitter(tex, color, size = 'small') {
    const key = `${tex}|${color}|${size}`;
    let e = this.emitters.get(key);
    if (!e) {
      const big = size === 'big';
      e = this.scene.add.particles(0, 0, tex, {
        lifespan: { min: big ? 350 : 220, max: big ? 800 : 520 },
        speed: { min: big ? 60 : 20, max: big ? 230 : 100 },
        scale: { start: big ? 1.3 : 1, end: 0 },
        alpha: { start: 1, end: 0 },
        rotate: { min: 0, max: 360 },
        tint: color,
        blendMode: 'ADD',
        emitting: false,
        maxParticles: big ? 140 : 100,
      }).setDepth(40);
      this.emitters.set(key, e);
    }
    return e;
  }
  burst(x, y, color, count = 12, size = 'small', tex = 'fx_spark') {
    this.emitter(tex, color, size).explode(count, x, y);
  }
  smoke(x, y, color = 0x5a3f8f, count = 6) { this.emitter('fx_smoke', color, 'small').explode(count, x, y); }

  ring(x, y, color, radius = 30, dur = 350) {
    const r = this.scene.add.image(x, y, 'fx_ring').setTint(color).setBlendMode('ADD').setDepth(39).setScale(0.15);
    this.scene.tweens.add({ targets: r, scale: radius / 15, alpha: 0, duration: dur, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  }
  light(x, y, color, scale = 2, dur = 300, alpha = 0.8) {
    const l = this.scene.add.image(x, y, 'fx_glow').setTint(color).setBlendMode('ADD').setDepth(38).setScale(scale).setAlpha(alpha);
    this.scene.tweens.add({ targets: l, alpha: 0, scale: scale * 1.4, duration: dur, onComplete: () => l.destroy() });
  }
  shake(intensity = 0.006, dur = 150) {
    const s = Save.settings.reducedShake ? 0.2 : 1;
    if (s * intensity > 0.0005) this.scene.cameras.main.shake(dur, intensity * s);
  }
  flash(color = 0xffffff, dur = 120, strength = 0.5) {
    const s = Save.settings.reducedShake ? 0.4 : 1;
    const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
    this.scene.cameras.main.flash(dur, r * strength * s, g * strength * s, b * strength * s, true);
  }
  text(x, y, str, color = 0xffffff, scale = 1, rise = 18, dur = 700) {
    const t = this.scene.add.bitmapText(x, y, FONT, str).setOrigin(0.5).setTint(color).setScale(scale).setDepth(60);
    this.scene.tweens.add({ targets: t, y: y - rise, alpha: { from: 1, to: 0 }, duration: dur, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
    return t;
  }
  slowmo(scale, ms) {
    this.timeScale = scale;
    this.slowUntil = this.scene.time.now + ms;
    this.applyScale();
  }
  applyScale() {
    this.scene.tweens.timeScale = this.timeScale;
    this.emitters.forEach((e) => { e.timeScale = this.timeScale; });
  }
  update(now) {
    if (this.timeScale !== 1 && now >= this.slowUntil) { this.timeScale = 1; this.applyScale(); }
  }
}
