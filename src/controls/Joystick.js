// Floating 4-direction virtual joystick. Touch anywhere in its zone to re-centre it there.
import { COLORS } from '../config/constants.js';

export class Joystick {
  constructor(scene, restX, restY, zone) {
    this.scene = scene;
    this.rest = { x: restX, y: restY };
    this.zone = zone; // {x,y,w,h}
    this.radius = 30;   // how far the knob can travel (visual)
    this.leash = 20;    // the base follows the thumb beyond this, so reversing needs only a short flick
    this.dead = 5;      // dead zone in px
    this.pointerId = null;
    this.dir = null;
    this.base = scene.add.image(restX, restY, 'joy_base').setAlpha(0.35).setDepth(50);
    this.arrow = scene.add.image(restX, restY, 'icon_arrow').setTint(COLORS.turquoise).setVisible(false).setDepth(51).setScale(1.5);
    this.knob = scene.add.image(restX, restY, 'joy_knob').setAlpha(0.7).setDepth(52);
    this.hint = scene.add.bitmapText(restX, restY + 44, 'pixel', 'MOVE').setOrigin(0.5).setTint(0x8a84b0).setAlpha(0.6).setDepth(50);
  }
  zoneContains(p) {
    const z = this.zone;
    return p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h;
  }
  start(p) {
    this.pointerId = p.id;
    const m = 38;
    this.center = {
      x: Math.max(this.zone.x + m, Math.min(this.zone.x + this.zone.w - m, p.x)),
      y: Math.max(this.zone.y + m, Math.min(this.zone.y + this.zone.h - m, p.y)),
    };
    this.base.setPosition(this.center.x, this.center.y).setAlpha(0.85);
    this.knob.setAlpha(1);
    this.hint.setVisible(false);
    this.move(p);
  }
  move(p) {
    if (p.id !== this.pointerId) return;
    let dx = p.x - this.center.x, dy = p.y - this.center.y;
    let len = Math.hypot(dx, dy);
    if (len > this.leash) {
      // drag the base along behind the thumb
      const k = (len - this.leash) / len;
      this.center.x += dx * k; this.center.y += dy * k;
      dx = p.x - this.center.x; dy = p.y - this.center.y; len = this.leash;
      this.base.setPosition(this.center.x, this.center.y);
    }
    const vis = this.radius / this.leash;
    this.knob.setPosition(this.center.x + dx * vis, this.center.y + dy * vis);
    if (len < this.dead) { this.setDir(null); return; }
    // dominant axis with slight hysteresis toward the current axis (stops jitter on diagonals)
    const horizBias = this.dir && this.dir.x !== 0 ? 1.1 : this.dir ? 0.9 : 1;
    const horiz = Math.abs(dx) * horizBias >= Math.abs(dy);
    this.setDir(horiz ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) });
  }
  setDir(d) {
    this.dir = d;
    if (!d) { this.arrow.setVisible(false); return; }
    const c = this.center || this.rest;
    this.arrow.setVisible(true).setPosition(c.x + d.x * 27, c.y + d.y * 27)
      .setRotation(d.x > 0 ? Math.PI : d.x < 0 ? 0 : d.y > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  end(p) {
    if (p && p.id !== this.pointerId) return;
    this.pointerId = null;
    this.setDir(null);
    this.base.setPosition(this.rest.x, this.rest.y).setAlpha(0.35);
    this.knob.setPosition(this.rest.x, this.rest.y).setAlpha(0.7);
  }
}
