import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Generates dist/sw.js with a precache list of every built file, so the game runs fully offline.
function offlineServiceWorker() {
  let outDir;
  return {
    name: 'cursed-maze-sw',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle() {
      const files = [];
      const walk = (dir) => {
        for (const f of fs.readdirSync(dir)) {
          const p = path.join(dir, f);
          if (fs.statSync(p).isDirectory()) walk(p);
          else if (f !== 'sw.js') files.push(path.relative(outDir, p).split(path.sep).join('/'));
        }
      };
      walk(outDir);
      const hash = crypto.createHash('sha1');
      files.sort().forEach((f) => { hash.update(f); hash.update(fs.readFileSync(path.join(outDir, f))); });
      const version = hash.digest('hex').slice(0, 10);
      const sw = `// Auto-generated offline service worker
const CACHE = 'cursed-maze-${version}';
const PRECACHE = ${JSON.stringify(['./', ...files.map((f) => './' + f)], null, 0)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok && new URL(e.request.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
`;
      fs.writeFileSync(path.join(outDir, 'sw.js'), sw);
      console.log(`[sw] precached ${files.length} files (cache ${version})`);
    },
  };
}

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: 0,
  },
  plugins: [offlineServiceWorker()],
  server: { host: true },
});
