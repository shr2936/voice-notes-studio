import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';

/** Writes a service worker that precaches exactly what this build emitted. */
export function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'precache-service-worker',
    apply: 'build',
    configResolved: (config) => void (outDir = resolve(config.root, config.build.outDir)),
    closeBundle() {
      const files = (readdirSync(outDir, { recursive: true }) as string[])
        .filter((f) => f !== 'sw.js' && statSync(join(outDir, f)).isFile())
        .map((f) => f.replaceAll('\\', '/'))
        .sort();
      const hash = createHash('sha256');
      files.forEach((f) => hash.update(f).update(readFileSync(join(outDir, f))));
      const assets = ['./', ...files.map((f) => `./${f}`)];
      writeFileSync(
        join(outDir, 'sw.js'),
        `const CACHE = 'voice-notes-${hash.digest('hex').slice(0, 12)}';
const ASSETS = ${JSON.stringify(assets)};
// A new version waits until old tabs close, so a page never mixes two builds.
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS))));
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('voice-notes-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './index.html' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreVary: true })).then((hit) => hit ?? fetch(e.request)));
});
`,
      );
    },
  };
}
