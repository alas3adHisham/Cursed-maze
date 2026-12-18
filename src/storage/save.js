// Local persistence (localStorage) for progress, upgrades, settings and high scores.
import { SAVE_KEY } from '../config/constants.js';
import { UPGRADES } from '../config/balance.js';

const DEFAULTS = () => ({
  version: 1,
  coins: 0,
  character: 'sorcerer',
  unlocked: 1,
  bestLevelScore: {},
  upgrades: { speed: 0, red: 0, blue: 0, purple: 0, lives: 0 },
  settings: { sound: true, music: true, vibration: true, reducedShake: false, dragAim: true, showFps: false },
  highscores: { campaign: [], endless: [] },
  stats: { kills: 0, fragments: 0, bossesDefeated: 0, gamesPlayed: 0 },
  campaignComplete: false,
});

let data = null;
let persistAsked = false;

// Ask the browser to keep this site's storage permanently, so the save is not deleted when the phone
// runs low on space. Chrome decides silently (granted for installed apps); Firefox may ask the player,
// so it is only requested after the player has done something worth keeping.
export function requestPersistentStorage() {
  if (persistAsked) return;
  persistAsked = true;
  try {
    navigator.storage?.persisted?.().then((p) => { if (!p) return navigator.storage.persist(); return true; }).catch(() => {});
  } catch { /* not supported */ }
}
export async function storageIsPersistent() {
  try { return !!(await navigator.storage?.persisted?.()); } catch { return false; }
}
function merge(base, src) {
  for (const k of Object.keys(src || {})) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], src[k]);
    else base[k] = src[k];
  }
  return base;
}

export const Save = {
  load() {
    data = DEFAULTS();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) merge(data, JSON.parse(raw));
    } catch (e) { console.warn('Save load failed', e); }
    return data;
  },
  get data() { return data || this.load(); },
  persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { console.warn('Save failed', e); }
    requestPersistentStorage();
  },
  // Replace the whole save (used by RESTORE). Unknown/missing fields fall back to defaults.
  replace(obj) {
    data = merge(DEFAULTS(), obj);
    this.persist();
  },
  reset() { data = DEFAULTS(); this.persist(); },
  get settings() { return this.data.settings; },
  setSetting(k, v) { this.data.settings[k] = v; this.persist(); },
  addCoins(n) { this.data.coins += Math.max(0, Math.round(n)); this.persist(); },
  unlock(level) { if (level > this.data.unlocked) { this.data.unlocked = level; this.persist(); } },
  upgradeCost(k) { const u = UPGRADES[k], lv = this.data.upgrades[k]; return lv >= u.max ? null : u.costs[lv]; },
  buyUpgrade(k) {
    const cost = this.upgradeCost(k);
    if (cost == null || this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.data.upgrades[k]++;
    this.persist();
    return true;
  },
  topScore(mode) { const l = this.data.highscores[mode]; return l.length ? l[0].score : 0; },
  // returns rank (0-based) if it made the table, else -1
  submitScore(mode, entry) {
    const list = this.data.highscores[mode];
    list.push({ ...entry, date: new Date().toISOString().slice(0, 10) });
    list.sort((a, b) => b.score - a.score);
    list.length = Math.min(list.length, 8);
    this.persist();
    return list.findIndex((e) => e.score === entry.score && e.reached === entry.reached);
  },
};
