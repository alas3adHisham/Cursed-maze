// Computes the portrait layout once at boot: logical size, safe areas and maze placement.
import { GAME_W, HUD_H, MAZE_W, MAZE_H, CONTROLS_H } from '../config/constants.js';

export const Layout = {};

function readSafeArea() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const top = parseFloat(cs.paddingTop) || 0, bottom = parseFloat(cs.paddingBottom) || 0;
  probe.remove();
  return { top, bottom };
}

export function computeLayout() {
  const vw = window.innerWidth, vh = window.innerHeight;
  let H = Math.round(GAME_W * (vh / vw));
  H = Math.max(500, Math.min(660, H));
  if (vw > vh) H = 560; // desktop / landscape: letterboxed portrait
  const W = GAME_W;
  const safe = readSafeArea();
  const k = H / Math.max(1, vh);
  const safeTop = Math.round(safe.top * k), safeBottom = Math.round(safe.bottom * k);
  const hudY = safeTop;
  const top = hudY + HUD_H + 4;
  const bottomLimit = H - safeBottom - CONTROLS_H;
  const spare = Math.max(0, bottomLimit - top - MAZE_H);
  Object.assign(Layout, {
    W, H, safeTop, safeBottom, hudY,
    mazeX: Math.floor((W - MAZE_W) / 2),
    mazeY: Math.round(top + spare * 0.35),
    controlsY: H - safeBottom,
  });
  Layout.mazeBottom = Layout.mazeY + MAZE_H;
  return Layout;
}
