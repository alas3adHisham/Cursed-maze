// Playable characters. Each one maps the three ability slots (red / blue / purple,
// bound to J / K / L and the three touch buttons) to its own skills.
import { COLORS } from './constants.js';
import { Save } from '../storage/save.js';

export const CHARACTERS = {
  sorcerer: {
    id: 'sorcerer',
    name: 'THE SORCERER',
    tagline: 'THE STRONGEST',
    key: 'player', defKey: 'playerDef', dir: 'assets/sprites/player/', json: 'player.json',
    glow: COLORS.turquoise,
    slots: {
      red: { name: 'RED', full: 'RED - REPULSION', icon: 'icon_red', color: COLORS.red, desc: 'EXPLOSIVE ORB THAT BLASTS AND PUSHES BACK CURSES.' },
      blue: { name: 'BLUE', full: 'BLUE - ATTRACTION', icon: 'icon_blue', color: COLORS.blue, desc: 'GRAVITY VORTEX THAT PULLS, HOLDS AND DRAINS CURSES.' },
      purple: { name: 'PURPLE', full: 'PURPLE - ANNIHILATION', icon: 'icon_purple', color: COLORS.purple, desc: 'CHARGED SPHERE THAT TEARS THROUGH WALLS AND ERASES ALL.' },
    },
  },
  king: {
    id: 'king',
    name: 'THE CURSED KING',
    tagline: 'KING OF CURSES',
    key: 'king', defKey: 'kingDef', dir: 'assets/sprites/king/', json: 'king.json',
    glow: 0xff2a3d,
    slots: {
      red: { name: 'CLEAVE', full: 'CLEAVE', icon: 'icon_cleave', color: 0xff3b4e, desc: 'POINT-BLANK CRESCENT CUT. HITS HARDER THE TOUGHER THE CURSE.' },
      blue: { name: 'SLICE', full: 'SLICE', icon: 'icon_slice', color: 0xffb0c8, desc: 'A FAN OF BLADES THAT CUT THROUGH WALLS AND EVERY CURSE IN THEIR PATH.' },
      purple: { name: 'SHRINE', full: 'DEMON SHRINE', icon: 'icon_shrine', color: 0xb3001b, desc: 'SUMMON YOUR SHRINE: EVERYTHING NEARBY IS CUT TO PIECES.' },
    },
  },
};
export const CHARACTER_LIST = Object.values(CHARACTERS);
export function currentCharacter() { return CHARACTERS[Save.data.character] || CHARACTERS.sorcerer; }
export function characterDef(scene, ch = currentCharacter()) { return scene.cache.json.get(ch.defKey); }
