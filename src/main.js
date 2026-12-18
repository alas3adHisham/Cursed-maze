// Entry point: layout, Phaser config, PWA registration, auto-pause and gesture hardening.
import Phaser from 'phaser';
import { computeLayout } from './ui/layout.js';
import { BootScene } from './scenes/BootScene.js';
import { PreloadScene } from './scenes/PreloadScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { LevelSelectScene, HowToScene, SettingsScene, HighScoresScene, ShopScene, CharacterScene } from './scenes/MenuScreens.js';
import { GameScene } from './scenes/GameScene.js';
import { UIScene } from './scenes/UIScene.js';
import { PauseScene, ResultScene } from './scenes/Overlays.js';
import { Audio } from './audio/audio.js';
import { Save } from './storage/save.js';

Save.load();
const L = computeLayout();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: L.W,
  height: L.H,
  backgroundColor: '#05040c',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  fps: { target: 60, smoothStep: true },
  render: { powerPreference: 'high-performance', batchSize: 4096 },
  input: { activePointers: 5, touch: { capture: true } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  disableContextMenu: true,
  scene: [BootScene, PreloadScene, MenuScene, LevelSelectScene, HowToScene, SettingsScene, HighScoresScene, ShopScene, CharacterScene, GameScene, UIScene, PauseScene, ResultScene],
});
window.__game = game; // handy for debugging / automated tests

// ---- auto-pause when the app loses focus -----------------------------------------
function autoPause() {
  const gs = game.scene.getScene('Game');
  if (gs && game.scene.isActive('Game')) gs.pauseGame();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { autoPause(); Audio.suspend(); }
  else Audio.resume();
});
window.addEventListener('blur', autoPause);
window.addEventListener('pagehide', autoPause);

// ---- block browser gestures: scrolling, pinch zoom, double-tap zoom, selection ----
const stop = (e) => { if (e.target?.closest?.('.cm-save')) return; if (e.cancelable) e.preventDefault(); };
document.addEventListener('touchmove', stop, { passive: false });
document.addEventListener('gesturestart', stop);
document.addEventListener('dblclick', stop);
document.addEventListener('contextmenu', stop);
document.addEventListener('selectstart', stop);

// ---- fullscreen on first touch (Android browsers; installed PWA is already fullscreen) ----
document.addEventListener('pointerdown', () => {
  Audio.unlock();
  const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  const el = document.documentElement;
  if (!standalone && !document.fullscreenElement && el.requestFullscreen && /Android/i.test(navigator.userAgent)) {
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('portrait').catch(() => {})).catch(() => {});
  }
}, { once: false, passive: true });

// ---- service worker (offline play) -------------------------------------------------
if ('serviceWorker' in navigator && import.meta.env.PROD && window.top === window) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW failed', e)));
}
