// Circular ability button with pixel icon, glowing ready border, radial cooldown sweep,
// remaining-seconds readout and press feedback. Supports tap (auto-aim) and drag-to-aim.
import { FONT } from '../config/constants.js';

export class AbilityButton {
  constructor(scene, x, y, kind, color, big, keyHint, icon = 'icon_' + kind) {
    this.scene = scene;
    this.kind = kind;
    this.x = x; this.y = y;
    this.r = big ? 30 : 21;
    this.color = color;
    this.pointerId = null;
    this.glow = scene.add.image(x, y, 'fx_glow').setTint(color).setBlendMode('ADD').setScale(big ? 3.4 : 2.4).setDepth(50);
    this.base = scene.add.image(x, y, big ? 'btn_base_big' : 'btn_base').setTint(color).setDepth(51);
    this.icon = scene.add.image(x, y, icon).setScale(big ? 2 : 1.4).setDepth(52);
    this.cdGfx = scene.add.graphics().setDepth(53);
    this.cdText = scene.add.bitmapText(x, y + 1, FONT, '').setOrigin(0.5).setScale(big ? 2 : 1.5).setDepth(54);
    this.key = scene.add.bitmapText(x + this.r - 4, y + this.r - 4, FONT, keyHint).setOrigin(0.5).setTint(0x8a84b0).setDepth(54).setAlpha(0.8);
    this.items = [this.glow, this.base, this.icon, this.cdGfx, this.cdText, this.key];
    this.wasReady = true;
    this.t = Math.random() * 6;
  }
  hit(p) { return Math.hypot(p.x - this.x, p.y - this.y) <= this.r + 9; }
  pressFx() {
    this.scene.tweens.killTweensOf([this.base, this.icon]);
    this.base.setScale(0.86); this.icon.setScale(this.icon.scaleX * 0.86);
    const s = this.r > 25 ? 2 : 1.4;
    this.scene.tweens.add({ targets: this.base, scale: 1, duration: 140, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.icon, scale: s, duration: 140, ease: 'Back.easeOut' });
  }
  update(dt, remaining, max, blocked) {
    this.t += dt;
    const ready = remaining <= 0 && !blocked;
    const g = this.cdGfx;
    g.clear();
    if (remaining > 0) {
      const frac = Math.min(1, remaining / max);
      g.fillStyle(0x000000, 0.62);
      g.slice(this.x, this.y, this.r - 2, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2, false);
      g.fillPath();
      g.lineStyle(2, this.color, 0.9);
      g.beginPath();
      g.arc(this.x, this.y, this.r - 1, -Math.PI / 2 + frac * Math.PI * 2, Math.PI * 1.5, false);
      g.strokePath();
      this.cdText.setText(remaining >= 1 ? String(Math.ceil(remaining)) : remaining.toFixed(1).slice(1));
      this.icon.setAlpha(0.45);
      this.glow.setAlpha(0);
    } else {
      this.cdText.setText('');
      this.icon.setAlpha(blocked ? 0.5 : 1);
      this.glow.setAlpha(ready ? 0.32 + 0.14 * Math.sin(this.t * 5) : 0);
    }
    if (ready && !this.wasReady) {
      // "ready" pop
      this.glow.setAlpha(0.9);
      this.scene.tweens.add({ targets: this.base, scale: { from: 1.2, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    }
    this.wasReady = ready;
  }
}
