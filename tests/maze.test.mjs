// Headless validation: every campaign maze and 300 endless mazes must be solvable,
// dead-end free, with every fragment reachable from the spawn point.
import { getLevel, getEndlessWave, buildMaze, LEVEL_COUNT } from '../src/levels/levels.js';
import { validateMaze } from '../src/levels/mazeGen.js';

let failures = 0, checked = 0;
const sigs = new Set();
function check(label, level) {
  const m = buildMaze(level);
  const p = validateMaze(m);
  checked++;
  if (level.mode === 'campaign') sigs.add(Array.from(m.grid.cells).join(''));
  if (p.length) { failures++; console.log('FAIL', label, p.slice(0, 5)); }
  return m;
}
for (let n = 1; n <= LEVEL_COUNT; n++) {
  const m = check('level ' + n, getLevel(n));
  if (n === 1 || n === 16) {
    console.log(`Level ${n} (${m.fragments.length} fragments):`);
    for (let y = 0; y < m.grid.rows; y++) {
      let s = '';
      for (let x = 0; x < m.grid.cols; x++) s += m.spawn.x === x && m.spawn.y === y ? 'P' : m.grid.isWall(x, y) ? '#' : '.';
      console.log('  ' + s);
    }
  }
}
for (let r = 0; r < 30; r++) for (let w = 1; w <= 10; w++) check(`endless run ${r} wave ${w}`, getEndlessWave(w, 12345 + r * 999));
if (sigs.size !== LEVEL_COUNT) { failures++; console.log('FAIL: campaign levels are not all unique', sigs.size); }
console.log(`${checked} mazes checked, ${failures} failures, ${sigs.size} unique campaign layouts`);
process.exit(failures ? 1 : 0);
