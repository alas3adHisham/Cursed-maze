// Campaign (20 levels) and endless-mode wave definitions.
import { generateMaze } from './mazeGen.js';

export const THEMES = {
  temple: { name: 'ABANDONED TEMPLE', neon: 0x36f1cd, neonCss: '#36f1cd', deep: '#0a2a2a', bg: 0x04070c, mote: 0x36f1cd, symmetric: true, loops: 0.12 },
  city: { name: 'HAUNTED CITY', neon: 0xff3f8e, neonCss: '#ff3f8e', deep: '#2a0a1e', bg: 0x07050c, mote: 0xff5fa8, symmetric: true, loops: 0.3 },
  shrine: { name: 'BLOOD MOON SHRINE', neon: 0xff5533, neonCss: '#ff5533', deep: '#2a0a06', bg: 0x0a0405, mote: 0xff8a5a, symmetric: true, loops: 0.06 },
  void: { name: 'CURSED DIMENSION', neon: 0xa855ff, neonCss: '#a855ff', deep: '#1a0a33', bg: 0x05020c, mote: 0xc98aff, symmetric: false, loops: 0.18 },
};

const L = (name, theme, enemies, extra = {}) => ({ name, theme, enemies, ...extra });
const CAMPAIGN = [
  L('TEMPLE GATE', 'temple', ['lesser', 'lesser']),
  L('HALL OF WHISPERS', 'temple', ['lesser', 'lesser', 'lesser']),
  L('SILENT CLOISTER', 'temple', ['lesser', 'lesser', 'hunter']),
  L('BROKEN ALTAR', 'temple', ['lesser', 'hunter', 'hunter']),
  L('GUARDIAN SANCTUM', 'temple', ['lesser', 'lesser'], { boss: { name: 'THE STONE WARDEN', hp: 50, tint: 0xffffff } }),
  L('NEON ALLEYS', 'city', ['lesser', 'lesser', 'hunter', 'ambush']),
  L('SUBWAY OF SORROW', 'city', ['lesser', 'hunter', 'hunter', 'ambush']),
  L('ROOFTOP WRAITHS', 'city', ['lesser', 'lesser', 'hunter', 'shadow']),
  L('DEAD MARKET', 'city', ['lesser', 'hunter', 'ambush', 'shadow']),
  L('THE HOLLOW TOWER', 'city', ['hunter', 'shadow'], { boss: { name: 'THE NEON DEVOURER', hp: 70, tint: 0xffb0d8 } }),
  L('TORII OF ASH', 'shrine', ['lesser', 'lesser', 'hunter', 'armored']),
  L('LANTERN PATH', 'shrine', ['lesser', 'hunter', 'ambush', 'armored']),
  L('CRIMSON POND', 'shrine', ['hunter', 'hunter', 'shadow', 'armored']),
  L('SEALED BELL', 'shrine', ['lesser', 'hunter', 'ambush', 'shadow', 'armored']),
  L('MOONLIT HONDEN', 'shrine', ['ambush', 'armored'], { boss: { name: 'THE CRIMSON ORACLE', hp: 90, tint: 0xffb09a } }),
  L('FRACTURED SKY', 'void', ['lesser', 'hunter', 'ambush', 'shadow', 'armored']),
  L('ECHO LABYRINTH', 'void', ['hunter', 'hunter', 'ambush', 'shadow', 'armored']),
  L('NULL GARDEN', 'void', ['lesser', 'hunter', 'ambush', 'shadow', 'shadow', 'armored']),
  L('THRONE OF EYES', 'void', ['hunter', 'ambush', 'ambush', 'shadow', 'armored', 'armored']),
  L('HEART OF THE CURSE', 'void', ['hunter', 'shadow', 'armored'], { boss: { name: 'THE ENDLESS MAW', hp: 110, tint: 0xd8b0ff } }),
];
export const LEVEL_COUNT = CAMPAIGN.length;

function speedFactor(n) { return Math.min(1.18, 0.86 + n * 0.013); }

export function getLevel(n) {
  const def = CAMPAIGN[n - 1];
  const theme = THEMES[def.theme];
  return {
    mode: 'campaign',
    number: n,
    name: def.name,
    themeKey: def.theme,
    theme,
    enemies: def.enemies,
    boss: def.boss || null,
    speedFactor: speedFactor(n),
    spawnInterval: Math.max(0.9, 2.2 - n * 0.06),
    respawn: true,
    seed: 1000 + n * 7919,
  };
}

const POOL = ['lesser', 'hunter', 'ambush', 'shadow', 'armored'];
export function getEndlessWave(w, runSeed) {
  const themeKeys = Object.keys(THEMES);
  const themeKey = themeKeys[(w - 1) % themeKeys.length];
  const rng = (i) => ((runSeed * 31 + w * 131 + i * 17) % 997) / 997;
  const unlocked = POOL.slice(0, Math.min(POOL.length, 1 + Math.floor((w + 1) / 2)));
  const count = Math.min(8, 2 + Math.floor(w * 0.6));
  const enemies = [];
  for (let i = 0; i < count; i++) enemies.push(unlocked[Math.floor(rng(i) * unlocked.length)]);
  const isBoss = w % 5 === 0;
  return {
    mode: 'endless',
    number: w,
    name: `WAVE ${w}`,
    themeKey,
    theme: THEMES[themeKey],
    enemies: isBoss ? enemies.slice(0, 3) : enemies,
    boss: isBoss ? { name: 'SPECIAL GRADE CURSE', hp: 45 + w * 5, tint: 0xffffff } : null,
    speedFactor: Math.min(1.3, 0.88 + w * 0.02),
    spawnInterval: Math.max(0.7, 1.8 - w * 0.05),
    respawn: true,
    seed: (runSeed * 7 + w * 104729) >>> 0,
  };
}

export function buildMaze(level) {
  return generateMaze({ seed: level.seed, symmetric: level.theme.symmetric, loops: level.theme.loops });
}
