// Tiny dependency-free pixel canvas + PNG encoder used by the asset generator.
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const colCache = new Map();
export function col(c) {
  if (Array.isArray(c)) return c;
  let v = colCache.get(c);
  if (v) return v;
  let s = c.replace('#', '');
  if (s.length === 3) s = s.split('').map((ch) => ch + ch).join('');
  const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
  const a = s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255;
  v = [r, g, b, a];
  colCache.set(c, v);
  return v;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Img {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
  }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) {
    if (!this.inb(x, y)) return null;
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  alpha(x, y) { return this.inb(x, y) ? this.d[(y * this.w + x) * 4 + 3] : 0; }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (c == null || !this.inb(x, y)) return;
    const [r, g, b, a] = col(c);
    const i = (y * this.w + x) * 4;
    if (a >= 255 || this.d[i + 3] === 0) {
      this.d[i] = r; this.d[i + 1] = g; this.d[i + 2] = b; this.d[i + 3] = a;
    } else {
      const fa = a / 255, ba = this.d[i + 3] / 255;
      const oa = fa + ba * (1 - fa);
      this.d[i] = (r * fa + this.d[i] * ba * (1 - fa)) / oa;
      this.d[i + 1] = (g * fa + this.d[i + 1] * ba * (1 - fa)) / oa;
      this.d[i + 2] = (b * fa + this.d[i + 2] * ba * (1 - fa)) / oa;
      this.d[i + 3] = oa * 255;
    }
  }
  clear(x, y) { if (this.inb(x, y)) this.d[(y * this.w + x) * 4 + 3] = 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  disc(cx, cy, r, c) {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) this.set(x, y, c);
      }
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
  }
  ring(cx, cy, r, t, c) {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy);
        if (d <= r && d > r - t) this.set(x, y, c);
      }
  }
  line(x0, y0, x1, y1, c, thick = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    const steep = -dy > dx;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (thick > 1) { if (steep) this.set(x0 + 1, y0, c); else this.set(x0, y0 + 1, c); }
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // rows: array of strings; pal: char->color; mirror: rows are left half, mirrored to the right.
  stamp(rows, ox, oy, pal, mirror = false) {
    rows.forEach((row, j) => {
      const full = mirror ? row + row.split('').reverse().join('') : row;
      for (let i = 0; i < full.length; i++) {
        const ch = full[i];
        if (ch === '.' || ch === ' ') continue;
        const c = pal[ch];
        if (!c) throw new Error('No palette entry for ' + ch);
        this.set(ox + i, oy + j, c);
      }
    });
  }
  blit(src, dx, dy, flip = false) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const p = src.get(flip ? src.w - 1 - x : x, y);
        if (p[3] > 0) this.set(dx + x, dy + y, p);
      }
  }
  clone() { const o = new Img(this.w, this.h); o.d.set(this.d); return o; }
  flipped() { const o = new Img(this.w, this.h); o.blit(this, 0, 0, true); return o; }
  shifted(dx, dy) { const o = new Img(this.w, this.h); o.blit(this, dx, dy); return o; }
  outline(c, diag = false) {
    const mask = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) mask.push(this.alpha(x, y) > 40);
    const m = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && mask[y * this.w + x];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (m(x, y)) continue;
        let n = m(x - 1, y) || m(x + 1, y) || m(x, y - 1) || m(x, y + 1);
        if (diag) n = n || m(x - 1, y - 1) || m(x + 1, y - 1) || m(x - 1, y + 1) || m(x + 1, y + 1);
        if (n) this.set(x, y, c);
      }
    return this;
  }
  // keep only the outline ring of the shape, recoloured
  edgeOnly(c) {
    const o = new Img(this.w, this.h);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.alpha(x, y) < 40) continue;
        if (this.alpha(x - 1, y) < 40 || this.alpha(x + 1, y) < 40 || this.alpha(x, y - 1) < 40 || this.alpha(x, y + 1) < 40) o.set(x, y, c);
      }
    return o;
  }
  lighten(f) {
    for (let i = 0; i < this.d.length; i += 4) {
      if (!this.d[i + 3]) continue;
      for (let k = 0; k < 3; k++) this.d[i + k] = this.d[i + k] + (255 - this.d[i + k]) * f;
    }
    return this;
  }
  replace(from, to) {
    const a = col(from), b = col(to);
    for (let i = 0; i < this.d.length; i += 4)
      if (this.d[i] === a[0] && this.d[i + 1] === a[1] && this.d[i + 2] === a[2] && this.d[i + 3] > 0) {
        this.d[i] = b[0]; this.d[i + 1] = b[1]; this.d[i + 2] = b[2];
      }
    return this;
  }
  scaled(s) {
    const o = new Img(this.w * s, this.h * s);
    for (let y = 0; y < o.h; y++)
      for (let x = 0; x < o.w; x++) {
        const i = ((y / s | 0) * this.w + (x / s | 0)) * 4, j = (y * o.w + x) * 4;
        o.d[j] = this.d[i]; o.d[j + 1] = this.d[i + 1]; o.d[j + 2] = this.d[i + 2]; o.d[j + 3] = this.d[i + 3];
      }
    return o;
  }
  png() { return encodePNG(this.w, this.h, this.d); }
  save(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, this.png());
  }
}

// Pack equally sized frames into a sheet (row-major, max `cols` per row).
export function sheet(frames, cols = 16) {
  const fw = frames[0].w, fh = frames[0].h;
  const c = Math.min(cols, frames.length), r = Math.ceil(frames.length / c);
  const out = new Img(fw * c, fh * r);
  frames.forEach((f, i) => out.blit(f, (i % c) * fw, Math.floor(i / c) * fh));
  return out;
}
