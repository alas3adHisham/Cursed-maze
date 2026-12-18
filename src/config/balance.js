// Gameplay tuning in one place.
export const BAL = {
  player: {
    speed: 82, // px/s
    lives: 3,
    invuln: 2.0,
    hitRadius: 9,
  },
  red: { cooldown: 3, damage: 2, speed: 230, radius: 30, range: 130, knockTiles: 2, life: 1.3 },
  blue: { cooldown: 7, duration: 3, hold: 2, radius: 40, dps: 1.1, range: 115 },
  purple: { cooldown: 20, charge: 0.7, speed: 250, bossDamage: 22, range: 220, hitRadius: 14 },
  // the Cursed King's skills (same slots/upgrades: red→Cleave, blue→Slice, purple→Demon Shrine)
  cleave: { cooldown: 2.4, radius: 38, arc: 1.25, hpFrac: 0.45, bossMul: 1.6, knockTiles: 1 },
  slice: { cooldown: 6, blades: 5, spread: 0.5, speed: 300, life: 0.5, damage: 1.6, range: 140 },
  shrine: { cdExtra: 2, charge: 0.9, duration: 3.6, radius: 92, dps: 3.2, bossDps: 5.5, tick: 0.25 },
  combo: { window: 3.0, max: 8 },
  fragmentScore: 10,
  pickups: { firstAt: 18, every: 24, life: 12, dropChance: 0.09, speedMul: 1.35, speedTime: 6, cdTime: 6 },
  respawnDelay: (level) => Math.max(5, 11 - level * 0.3),
};

export const ENEMY_TYPES = {
  lesser: { hp: 1, speed: 0.66, score: 100, coins: 1, radius: 7 },
  hunter: { hp: 2, speed: 0.78, score: 200, coins: 1, radius: 7 },
  ambush: { hp: 2, speed: 0.8, score: 250, coins: 2, radius: 7 },
  shadow: { hp: 2, speed: 0.76, score: 300, coins: 2, radius: 7 },
  armored: { hp: 5, speed: 0.6, score: 400, coins: 3, radius: 8 },
  boss: { hp: 40, speed: 0.52, score: 5000, coins: 25, radius: 14 },
};

// Upgrade definitions: cost per level and effect.
export const UPGRADES = {
  speed: { name: 'MOVE SPEED', desc: '+5% MOVEMENT SPEED', max: 5, costs: [20, 40, 70, 110, 160], icon: 'up_speed' },
  red: { name: 'RED DAMAGE', desc: '+0.6 REPULSION DAMAGE', max: 5, costs: [25, 50, 80, 120, 170], icon: 'up_red' },
  blue: { name: 'BLUE RADIUS', desc: '+6 ATTRACTION RADIUS', max: 5, costs: [25, 50, 80, 120, 170], icon: 'up_blue' },
  purple: { name: 'PURPLE COOLDOWN', desc: '-1.6S ANNIHILATION CD', max: 5, costs: [30, 60, 100, 150, 220], icon: 'up_purple' },
  lives: { name: 'MAX LIVES', desc: '+1 STARTING LIFE', max: 2, costs: [120, 260], icon: 'up_lives' },
};
// How the shared upgrade slots read for the Cursed King.
export const KING_UPGRADE_TEXT = {
  red: { name: 'CLEAVE DAMAGE', desc: '+0.6 CLEAVE DAMAGE', icon: 'icon_cleave' },
  blue: { name: 'SLICE BLADES', desc: '+DAMAGE, +1 BLADE / 2 LV', icon: 'icon_slice' },
  purple: { name: 'SHRINE COOLDOWN', desc: '-1.6S DEMON SHRINE CD', icon: 'icon_shrine' },
};

export function stats(upg) {
  return {
    speed: BAL.player.speed * (1 + 0.05 * upg.speed),
    redDamage: BAL.red.damage + 0.6 * upg.red,
    blueRadius: BAL.blue.radius + 6 * upg.blue,
    purpleCooldown: BAL.purple.cooldown - 1.6 * upg.purple,
    maxLives: BAL.player.lives + upg.lives,
    sliceBlades: BAL.slice.blades + Math.floor(upg.blue / 2),
    sliceDamage: BAL.slice.damage + 0.2 * upg.blue,
  };
}
