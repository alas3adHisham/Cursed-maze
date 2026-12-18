// Stage 1: load the JSON manifests (so sprite sheets can be swapped without code changes).
import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    this.load.json('manifest', 'assets/manifest.json');
    this.load.json('playerDef', 'assets/sprites/player/player.json');
  }
  create() { this.scene.start('Preload'); }
}
