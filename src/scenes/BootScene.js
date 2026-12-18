// Stage 1: load the JSON manifests (so sprite sheets can be swapped without code changes).
import Phaser from 'phaser';
import { CHARACTER_LIST } from '../config/characters.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    this.load.json('manifest', 'assets/manifest.json');
    for (const c of CHARACTER_LIST) this.load.json(c.defKey, c.dir + c.json);
  }
  create() { this.scene.start('Preload'); }
}
