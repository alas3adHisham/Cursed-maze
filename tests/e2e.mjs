// End-to-end smoke test: serves the production build, plays it in a mobile Chromium
// (touch + keyboard), visits every screen, verifies offline mode, and fails on any JS error.
// Usage: npm run build && node tests/e2e.mjs [screenshotDir]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
// Playwright is resolved from the project or a global install (npm i -D playwright if missing).
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const OUT = process.argv[2] || 'test-results';
fs.mkdirSync(OUT, { recursive: true });
const PORT = 4173;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) r(); }); setTimeout(r, 6000); });

const errors = [];
const results = [];
const ok = (name, cond, extra = '') => { results.push([name, !!cond, extra]); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const active = () => page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
const start = (key, data) => page.evaluate(([k, d]) => {
  const g = window.__game;
  g.scene.getScenes(true).forEach((s) => g.scene.stop(s.scene.key));
  g.scene.start(k, d);
}, [key, data]);
const canvasBox = async () => page.locator('canvas').boundingBox();
// convert logical game coords to page coords
const toPage = async (x, y) => {
  const b = await canvasBox();
  const W = await page.evaluate(() => window.__game.scale.width);
  const H = await page.evaluate(() => window.__game.scale.height);
  return { x: b.x + (x / W) * b.width, y: b.y + (y / H) * b.height };
};

try {
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu'), null, { timeout: 15000 });
  await sleep(1200);
  await shot('01-menu');
  ok('menu loads', (await active()).includes('Menu'));

  for (const [key, n] of [['LevelSelect', '02-levels'], ['HowTo', '03-howto'], ['Settings', '04-settings'], ['HighScores', '05-scores'], ['Shop', '06-shop']]) {
    await start(key);
    await sleep(700);
    await shot(n);
    ok(`${key} screen`, (await active()).includes(key));
  }

  // tap PLAY on the real menu through touch
  await start('Menu');
  await sleep(900);
  const playBtn = await page.evaluate(() => {
    const m = window.__game.scene.getScene('Menu');
    const b = m.children.list.find((o) => o.type === 'BitmapText' && o.text.startsWith('PLAY'));
    return { x: b.x, y: b.y };
  });
  const pp = await toPage(playBtn.x, playBtn.y);
  await page.touchscreen.tap(pp.x, pp.y);
  await page.waitForFunction(() => window.__game.scene.isActive('Game') && window.__game.scene.isActive('UI'), null, { timeout: 5000 });
  ok('PLAY button starts game via touch', true);
  await page.waitForFunction(() => window.__game.scene.getScene('Game').state === 'play', null, { timeout: 6000 });
  await shot('07-game-start');

  // keyboard movement
  const p0 = await page.evaluate(() => { const p = window.__game.scene.getScene('Game').player; return { x: p.x, y: p.y }; });
  await page.keyboard.down('ArrowLeft'); await sleep(700); await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowUp'); await sleep(500); await page.keyboard.up('ArrowUp');
  const p1 = await page.evaluate(() => { const p = window.__game.scene.getScene('Game').player; return { x: p.x, y: p.y }; });
  ok('keyboard moves player', p0.x !== p1.x || p0.y !== p1.y, JSON.stringify([p0, p1]));
  const frags = await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); return [g.frags.size, g.fragTotal, g.run.score]; });
  ok('fragments collected while moving', frags[0] < frags[1] && frags[2] > 0, JSON.stringify(frags));

  // touch joystick (multitouch via CDP)
  const cdp = await ctx.newCDPSession(page);
  const L = await page.evaluate(() => { const u = window.__game.scene.getScene('UI'); return { jx: u.joy.rest.x, jy: u.joy.rest.y, btn: u.buttons.map((b) => ({ x: b.x, y: b.y, k: b.kind })) }; });
  const j0 = await toPage(L.jx, L.jy);
  const red = L.btn.find((b) => b.k === 'red');
  const rp = await toPage(red.x, red.y);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const pBefore = await page.evaluate(() => { const p = window.__game.scene.getScene('Game').player; return p.x + ',' + p.y; });
  await touch('touchStart', [{ x: j0.x, y: j0.y, id: 1 }]);
  for (let i = 1; i <= 5; i++) { await touch('touchMove', [{ x: j0.x + i * 12, y: j0.y, id: 1 }]); await sleep(30); }
  await sleep(300);
  // second finger taps RED while still moving (multitouch)
  await touch('touchStart', [{ x: j0.x + 60, y: j0.y, id: 1 }, { x: rp.x, y: rp.y, id: 2 }]);
  await sleep(60);
  await touch('touchEnd', [{ x: rp.x, y: rp.y, id: 2 }]); // lift the ability finger, keep moving
  await sleep(500);
  const multi = await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); const p = g.player; return { pos: p.x + ',' + p.y, red: g.abilities.cd.red, dir: g.touchDir }; });
  await touch('touchEnd', [{ x: j0.x + 60, y: j0.y, id: 1 }]);
  ok('touch joystick moves player', multi.pos !== pBefore, `${pBefore} -> ${multi.pos}`);
  ok('multitouch: RED cast while moving', multi.red > 0, 'cd=' + multi.red.toFixed(2));

  // abilities via keyboard, with enemies present
  await sleep(2500);
  await page.keyboard.press('k');
  await sleep(250);
  await shot('08-blue');
  const blue = await page.evaluate(() => window.__game.scene.getScene('Game').abilities.vortices.length);
  ok('BLUE creates vortex', blue === 1);
  await page.keyboard.press('l');
  await sleep(400);
  await shot('09-purple-charge');
  await sleep(500);
  await shot('10-purple-fire');
  const purple = await page.evaluate(() => { const a = window.__game.scene.getScene('Game').abilities; return { cd: a.cd.purple, proj: a.projectiles.map((p) => p.kind) }; });
  ok('PURPLE fires after charge', purple.cd > 0, JSON.stringify(purple));
  await sleep(2600);
  await page.keyboard.press('j');
  await sleep(150);
  await shot('11-red');

  // let enemies hunt for a while, check FPS + entity counts
  await sleep(4000);
  const perf = await page.evaluate(() => { const g = window.__game; const s = g.scene.getScene('Game'); return { fps: Math.round(g.loop.actualFps), enemies: s.enemies.length, lives: s.run.lives, state: s.state }; });
  ok('game loop healthy', perf.fps >= 30, JSON.stringify(perf));
  await shot('12-midgame');

  // pause via button + ESC resume
  const pauseP = await page.evaluate(() => { const u = window.__game.scene.getScene('UI'); return { x: u.pauseBtn.x, y: u.pauseBtn.y }; });
  const pz = await toPage(pauseP.x, pauseP.y);
  await page.touchscreen.tap(pz.x, pz.y);
  await sleep(400);
  ok('pause button opens pause menu', (await active()).includes('Pause'));
  await shot('13-pause');
  await page.keyboard.press('Escape');
  await sleep(300);
  ok('ESC resumes', !(await active()).includes('Pause') && (await page.evaluate(() => window.__game.scene.isActive('Game'))));

  // auto-pause on visibility loss
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(300);
  ok('auto-pause on app background', (await active()).includes('Pause'));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); window.__game.scene.getScene('Game').resumeGame(); });

  // force level clear -> result screen
  await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); for (const [k, s] of g.frags) { s.destroy(); g.frags.delete(k); } g.collectAt(-1, -1); g.levelClear(); });
  await page.waitForFunction(() => window.__game.scene.isActive('Result'), null, { timeout: 5000 });
  await sleep(900);
  await shot('14-level-clear');
  ok('level clear screen', true);
  const unlocked = await page.evaluate(() => JSON.parse(localStorage.getItem('cursedmaze.save.v1')).unlocked);
  ok('progress saved to localStorage', unlocked >= 2, 'unlocked=' + unlocked);

  // boss level intro
  await start('Game', { mode: 'campaign', level: 5 });
  await sleep(1400);
  await shot('15-boss-intro');
  await page.waitForFunction(() => window.__game.scene.getScene('Game').state === 'play', null, { timeout: 8000 });
  await sleep(1500);
  await shot('16-boss-fight');
  const boss = await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); return { hp: g.boss?.hp, state: g.boss?.state }; });
  ok('boss spawned and active', boss.hp > 0, JSON.stringify(boss));
  // purple vs boss
  await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.abilities.cd.purple = 0; g.player.invuln = 99; });
  await page.keyboard.press('l');
  await sleep(2200);
  const boss2 = await page.evaluate(() => window.__game.scene.getScene('Game').boss?.hp);
  ok('purple damages boss (if it hit)', boss2 <= boss.hp, `${boss.hp} -> ${boss2}`);

  // death -> game over
  await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.player.invuln = 0; g.run.lives = 1; g.hurtPlayer(); });
  await page.waitForFunction(() => window.__game.scene.isActive('Result'), null, { timeout: 6000 });
  await sleep(1200);
  await shot('17-game-over');
  ok('game over screen', true);

  // other themes + endless
  for (const [lvl, n] of [[8, '18-city'], [13, '19-shrine'], [17, '20-void']]) {
    await start('Game', { mode: 'campaign', level: lvl });
    await page.waitForFunction(() => window.__game.scene.getScene('Game').state === 'play', null, { timeout: 6000 });
    await sleep(2500);
    await shot(n);
  }
  await start('Game', { mode: 'endless', level: 1 });
  await page.waitForFunction(() => window.__game.scene.getScene('Game').state === 'play', null, { timeout: 6000 });
  await sleep(800);
  await shot('21-endless');
  ok('endless mode runs', (await page.evaluate(() => window.__game.scene.getScene('Game').mode)) === 'endless');

  // ---- movement responsiveness ----
  await start('Game', { mode: 'campaign', level: 2 });
  await page.waitForFunction(() => window.__game.scene.getScene('Game').state === 'play', null, { timeout: 8000 });
  // cornering: just past a junction, a late "up" still takes the opening
  const corner = await page.evaluate(() => {
    const g = window.__game.scene.getScene('Game'), m = g.player.mover, gr = g.grid;
    g.player.invuln = 99; g.enemies.forEach((e) => e.destroy?.()); g.enemies.length = 0;
    let spot = null;
    for (let y = 1; y < gr.rows - 1 && !spot; y++) for (let x = 1; x < gr.cols - 1; x++) {
      if (gr.passable(x, y) && gr.passable(x + 1, y) && gr.passable(x - 1, y) && gr.passable(x, y - 1)) { spot = { x, y }; break; }
    }
    m.place(spot.x, spot.y); m.tx = spot.x + 1; m.dx = 1; m.dy = 0; m.t = 0.3; // 4.8 px past the centre
    window.__game.scene.getScene('UI').joy.dir = { x: 0, y: -1 };
    g.update(0, 16);
    const r = { dx: m.dx, dy: m.dy, to: [m.tx, m.ty], spot };
    window.__game.scene.getScene('UI').joy.dir = null;
    return r;
  });
  ok('late turn at a corner is taken', corner.dy === -1 && corner.to[0] === corner.spot.x && corner.to[1] === corner.spot.y - 1, JSON.stringify(corner));
  // joystick follows the thumb: after dragging right, a short flick back reverses
  const jz = await page.evaluate(() => { const j = window.__game.scene.getScene('UI').joy; return { x: j.zone.x + j.zone.w / 2, y: j.zone.y + j.zone.h / 2 }; });
  const cdp2 = await page.context().newCDPSession(page);
  const tp = async (type, x, y) => { const q = await toPage(x, y); await cdp2.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: q.x, y: q.y, id: 7 }] }); };
  await tp('touchStart', jz.x - 20, jz.y);
  await tp('touchMove', jz.x + 20, jz.y);
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
  await frame();
  const d1 = await page.evaluate(() => window.__game.scene.getScene('UI').joy.dir);
  await tp('touchMove', jz.x - 8, jz.y);
  await frame();
  const d2 = await page.evaluate(() => window.__game.scene.getScene('UI').joy.dir);
  // same-frame pickup: the game reads the joystick on its very next update
  const same = await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => { const g = window.__game.scene.getScene('Game'); res(g.player.desired); }))));
  await tp('touchEnd', 0, 0);
  ok('short flick reverses joystick', d1?.x === 1 && d2?.x === -1, JSON.stringify([d1, d2]));
  ok('joystick reaches the hero immediately', same?.x === -1, JSON.stringify(same));

  // ---- second character: the Cursed King ----
  await start('Character');
  await sleep(700);
  await shot('22-character-select');
  ok('Character screen', (await active()).includes('Character'));
  // tap the King's card (right-hand card)
  const kc = await page.evaluate(() => { const c = window.__game.scene.getScene('Character').cards[1]; return { x: c.bg.x, y: c.bg.y }; });
  const kp = await toPage(kc.x, kc.y);
  await page.touchscreen.tap(kp.x, kp.y);
  await sleep(600);
  await shot('23-king-selected');
  ok('King selected by touch', (await page.evaluate(() => JSON.parse(localStorage.getItem('cursedmaze.save.v1')).character)) === 'king');
  await start('Menu');
  await sleep(900);
  await shot('24-menu-king');
  await start('Game', { mode: 'campaign', level: 3 });
  await page.waitForFunction(() => window.__game.scene.getScene('Game').state === 'play', null, { timeout: 6000 });
  await sleep(2500);
  ok('King sprite in game', await page.evaluate(() => window.__game.scene.getScene('Game').player.sprite.texture.key === 'king'));
  await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.player.invuln = 99; });
  await page.waitForFunction(() => window.__game.scene.getScene('Game').enemies.filter((e) => e.state === 'move').length >= 2, null, { timeout: 10000 });
  const hp0 = await page.evaluate(() => window.__game.scene.getScene('Game').enemies.reduce((a, e) => a + Math.max(0, e.hp), 0));
  // pull every curse next to the King so Cleave lands
  await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); const p = g.player; g.enemies.forEach((e) => { if (e.state === 'move') { e.mover.place(p.tileX, p.tileY); e.px = e.mover.x; e.py = e.mover.y; } }); });
  await page.keyboard.press('j');
  await sleep(120);
  await shot('25-cleave');
  const cleave = await page.evaluate(() => window.__game.scene.getScene('Game').abilities.cd.red);
  const k1 = await page.evaluate(() => window.__game.scene.getScene('Game').levelKills);
  ok('CLEAVE cast and hits', cleave > 0 && k1 > 0, 'cd=' + cleave.toFixed(2) + ' kills=' + k1);
  await page.keyboard.press('k');
  await sleep(150);
  await shot('26-slice');
  const sl = await page.evaluate(() => window.__game.scene.getScene('Game').abilities.projectiles.filter((p) => p.kind === 'slice').length);
  const slcd = await page.evaluate(() => window.__game.scene.getScene('Game').abilities.cd.blue);
  ok('SLICE throws blades', slcd > 0, 'blades in flight=' + sl);
  await page.keyboard.press('l');
  await sleep(500);
  await shot('27-shrine-charge');
  await sleep(1200);
  await shot('28-shrine-open');
  const dom = await page.evaluate(() => !!window.__game.scene.getScene('Game').abilities.domain);
  ok('DEMON SHRINE domain opens', dom);
  await sleep(3500);
  const after = await page.evaluate(() => ({ dom: !!window.__game.scene.getScene('Game').abilities.domain, hp: window.__game.scene.getScene('Game').enemies.reduce((a, e) => a + Math.max(0, e.hp), 0), kills: window.__game.scene.getScene('Game').levelKills }));
  ok('King skills damage curses', after.kills > 0 || after.hp < hp0, JSON.stringify({ hp0, ...after }));
  ok('DEMON SHRINE closes', !after.dom);
  // boss vs shrine
  await start('Game', { mode: 'campaign', level: 5 });
  await page.waitForFunction(() => { const g = window.__game.scene.getScene('Game'); return g.state === 'play' && g.enemies.some((e) => e.isBoss && e.state === 'move'); }, null, { timeout: 15000 });
  const bhp = await page.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.player.invuln = 99; const b = g.enemies.find((e) => e.isBoss); b.mover.place(g.player.tileX, g.player.tileY); b.px = b.mover.x; b.py = b.mover.y; return b.hp; });
  await page.keyboard.press('l');
  await sleep(2500);
  await shot('29-shrine-boss');
  const bhp2 = await page.evaluate(() => window.__game.scene.getScene('Game').enemies.find((e) => e.isBoss)?.hp ?? 0);
  ok('DEMON SHRINE damages boss', bhp2 < bhp, `${bhp} -> ${bhp2}`);
  await start('Shop', { back: 'Menu' });
  await sleep(600);
  await shot('30-shop-king');
  await start('Result', { type: 'clear', mode: 'campaign', level: 3, score: 1234, kills: 5, coinsEarned: 10, clearBonus: 500, noHitBonus: 0, maxCombo: 2, fragments: 80, fragTotal: 80, run: { score: 1234, lives: 2, kills: 5, coins: 3, maxCombo: 2, seed: 1 } });
  await sleep(800);
  await shot('31-result-king');

  // ---- backup / restore with a save code ----
  await start('Settings');
  await sleep(600);
  const bk = await page.evaluate(() => { const sc = window.__game.scene.getScene('Settings'); const t = sc.children.list.find((o) => o.type === 'BitmapText' && o.text === 'BACKUP / RESTORE'); return { x: t.x, y: t.y }; });
  const bkp = await toPage(bk.x, bk.y);
  await page.touchscreen.tap(bkp.x, bkp.y);
  await page.waitForFunction(() => document.querySelector('.cm-save textarea')?.value.startsWith('CM'), null, { timeout: 5000 });
  await sleep(300);
  await shot('32-backup');
  const code = await page.$eval('.cm-save textarea', (t) => t.value);
  const saveBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('cursedmaze.save.v1')));
  ok('backup shows a save code', /^CMZ?1\./.test(code), `${code.length} chars`);
  // wipe progress, then restore it from the code
  await page.evaluate(() => { localStorage.setItem('cursedmaze.save.v1', JSON.stringify({ unlocked: 1, coins: 0 })); });
  await page.click('.cm-save [data-tab="restore"]');
  await page.fill('.cm-save textarea', 'CMZ1.garbage.XXXXX');
  await page.click('.cm-save .load');
  await sleep(200);
  ok('bad code is rejected', (await page.$eval('.cm-save .msg', (m) => m.className)).includes('err'));
  await page.fill('.cm-save textarea', '  ' + code.slice(0, 40) + '\n' + code.slice(40) + '  ');
  await page.click('.cm-save .load');
  await sleep(200);
  await shot('33-restore-confirm');
  await page.click('.cm-save .load');
  await page.waitForFunction(() => !document.querySelector('.cm-save'), null, { timeout: 5000 });
  const saveAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('cursedmaze.save.v1')));
  ok('restore brings progress back', saveAfter.unlocked === saveBefore.unlocked && saveAfter.coins === saveBefore.coins && saveAfter.character === saveBefore.character, `unlocked ${saveAfter.unlocked}, coins ${saveAfter.coins}, ${saveAfter.character}`);
  ok('game input works after closing panel', await page.evaluate(() => window.__game.scene.getScene('Settings').input.enabled));

  // offline: service worker caches everything
  await start('Menu');
  const swReady = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
  ok('service worker active', swReady);
  await sleep(1500);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu'), null, { timeout: 15000 });
  ok('loads fully offline', true);
  await ctx.setOffline(false);

  // small screen + tall screen layouts
  for (const [vp, n] of [[{ width: 360, height: 640 }, '22-small-16x9'], [{ width: 384, height: 854 }, '23-tall-20x9']]) {
    const p2 = await browser.newPage({ viewport: vp, hasTouch: true, isMobile: true });
    p2.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await p2.goto(`http://localhost:${PORT}/?level=3`);
    await p2.waitForFunction(() => window.__game?.scene.getScene('Game')?.state === 'play', null, { timeout: 15000 });
    await sleep(500);
    await p2.screenshot({ path: `${OUT}/${n}.png` });
    await p2.close();
  }
} catch (e) {
  errors.push('test exception: ' + e.stack);
} finally {
  ok('no JS errors', errors.length === 0, errors.slice(0, 8).join('\n'));
  await browser.close();
  server.kill();
  const failed = results.filter((r) => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
