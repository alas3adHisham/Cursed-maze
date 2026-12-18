// Stage 2: load every sprite sheet / image / font listed in the manifests and build animations.
import Phaser from 'phaser';
import { Save } from '../storage/save.js';
import { makeOverlayTextures } from '../render/mazeRenderer.js';
import { Layout } from '../ui/layout.js';
import { CHARACTER_LIST } from '../config/characters.js';

export class PreloadScene extends Phaser.Scene {
  constructor() { super('Preload'); }
  preload() {
    const { W, H } = Layout;
    const bar = this.add.graphics();
    const border = this.add.graphics();
    border.lineStyle(1, 0xa855ff, 1).strokeRect(W / 2 - 80, H / 2 - 4, 160, 8);
    this.load.on('progress', (v) => { bar.clear().fillStyle(0xa855ff, 1).fillRect(W / 2 - 78, H / 2 - 2, 156 * v, 4); });
    const man = this.cache.json.get('manifest');
    for (const c of CHARACTER_LIST) {
      const pd = this.cache.json.get(c.defKey);
      this.load.spritesheet(c.key, c.dir + pd.image, { frameWidth: pd.frameWidth, frameHeight: pd.frameHeight });
    }
    for (const s of man.spritesheets) this.load.spritesheet(s.key, 'assets/' + s.file, { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    for (const i of man.images) this.load.image(i.key, 'assets/' + i.file);
    for (const f of man.bitmapFonts) this.load.bitmapFont(f.key, 'assets/' + f.png, 'assets/' + f.xml);
  }
  create() {
    const man = this.cache.json.get('manifest');
    const mk = (sheet, name, a) => this.anims.create({
      key: `${sheet}_${name}`,
      frames: this.anims.generateFrameNumbers(sheet, { frames: a.frames }),
      frameRate: a.frameRate, repeat: a.repeat ?? -1,
    });
    for (const c of CHARACTER_LIST) for (const [name, a] of Object.entries(this.cache.json.get(c.defKey).animations)) mk(c.key, name, a);
    for (const s of man.spritesheets) for (const [name, a] of Object.entries(s.anims || {})) mk(s.key, name, a);
    makeOverlayTextures(this);
    Save.load();
    const params = new URLSearchParams(location.search);
    if (params.get('level')) this.scene.start('Game', { mode: params.get('mode') || 'campaign', level: +params.get('level') });
    else this.scene.start('Menu');
  }
}
