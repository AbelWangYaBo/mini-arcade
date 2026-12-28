const CACHE_NAME = 'four-ounces-v15';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/covers/primal.webp',
  './assets/covers/merge.webp',
  './assets/covers/squad.webp',
  './assets/covers/gravity.webp',
  './assets/covers/hero.webp',
  './assets/covers/jump.webp',
  './assets/covers/idiom.webp',
  './assets/covers/garden2048.webp',
  './assets/covers/arrow.webp',
  './assets/covers/sokoban.webp',
  './assets/covers/spot.webp',
  './assets/covers/tetris.webp',
  './assets/covers/marble.webp',
  './assets/covers/rush.webp',
  './assets/covers/watersort.webp',
  './assets/covers/minesweeper.webp',
  './assets/covers/sudoku.webp',
  './assets/covers/matchpark.webp',
  './assets/covers/parking.webp',
  './assets/covers/robot.webp',
  './assets/parking/chapters/chapter-1.webp',
  './assets/parking/chapters/chapter-2.webp',
  './assets/parking/chapters/chapter-3.webp',
  './assets/parking/chapters/chapter-4.webp',
  './assets/parking/drivers/bear.webp',
  './assets/parking/drivers/rabbit.webp',
  './assets/parking/drivers/cat.webp',
  './assets/parking/drivers/puppy.webp',
  './assets/parking/drivers/fox.webp',
  './assets/parking/drivers/panda.webp',
  './assets/parking/drivers/duck.webp',
  './assets/parking/drivers/deer.webp',
  './assets/merge/creatures/creature-1.webp',
  './assets/merge/creatures/creature-2.webp',
  './assets/merge/creatures/creature-3.webp',
  './assets/merge/creatures/creature-4.webp',
  './assets/merge/creatures/creature-5.webp',
  './assets/merge/creatures/creature-6.webp',
  './assets/merge/creatures/creature-7.webp',
  './assets/merge/creatures/creature-8.webp',
  './assets/merge/creatures/creature-9.webp',
  './assets/merge/creatures/creature-10.webp',
  './assets/merge/creatures/creature-11.webp',
  './assets/merge/creatures/creature-12.webp',
  './assets/primal3d/units/caveman.glb',
  './assets/primal3d/units/slinger.glb',
  './assets/primal3d/units/spearman.glb',
  './assets/primal3d/units/archer.glb',
  './assets/primal3d/units/axeman.glb',
  './assets/primal3d/units/dragonknight.glb',
  './assets/primal3d/units/rifleman.glb',
  './assets/primal3d/units/cannoneer.glb',
  './assets/primal3d/units/cyborg.glb',
  './assets/primal3d/units/spacemarine.glb',
  './assets/primal3d/units/sabertooth.glb',
  './assets/primal3d/units/dragon.glb',
  './assets/primal3d/units/brute.glb',
  './assets/primal3d/units/mech.glb',
  './assets/primal3d/units/alien.glb',
  './assets/primal3d/units/tyrant.glb',
  './assets/primal3d/bases/base-ally-1.glb',
  './assets/primal3d/bases/base-enemy-1.glb',
  './assets/primal3d/bases/base-ally-2.glb',
  './assets/primal3d/bases/base-enemy-2.glb',
  './assets/primal3d/bases/base-ally-3.glb',
  './assets/primal3d/bases/base-enemy-3.glb',
  './assets/primal3d/bases/base-ally-4.glb',
  './assets/primal3d/bases/base-enemy-4.glb',
  './assets/primal3d/bases/base-ally-5.glb',
  './assets/primal3d/bases/base-enemy-5.glb',
  './assets/primal/icons/icon-meat.webp',
  './assets/primal/icons/icon-coin.webp',
  './assets/primal/icons/icon-crystal.webp',
  './assets/primal/backdrops/era-1.webp',
  './assets/primal/backdrops/era-2.webp',
  './assets/primal/backdrops/era-3.webp',
  './assets/primal/backdrops/era-4.webp',
  './assets/primal/backdrops/era-5.webp',
  './assets/primal/buildings/building-1.webp',
  './assets/primal/buildings/building-2.webp',
  './assets/primal/buildings/building-3.webp',
  './assets/primal/buildings/building-4.webp',
  './assets/primal/buildings/building-5.webp',
  './assets/primal/units/ally-caveman.webp',
  './assets/primal/units/ally-slinger.webp',
  './assets/primal/units/ally-spearman.webp',
  './assets/primal/units/ally-archer.webp',
  './assets/primal/units/ally-axeman.webp',
  './assets/primal/units/ally-dragonknight.webp',
  './assets/primal/units/ally-rifleman.webp',
  './assets/primal/units/ally-cannoneer.webp',
  './assets/primal/units/ally-cyborg.webp',
  './assets/primal/units/ally-spacemarine.webp',
  './assets/primal/enemies/enemy-sabertooth.webp',
  './assets/primal/enemies/enemy-dragon.webp',
  './assets/primal/enemies/enemy-brute.webp',
  './assets/primal/enemies/enemy-mech.webp',
  './assets/primal/enemies/enemy-alien.webp',
  './assets/primal/enemies/enemy-tyrant.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(APP_SHELL);
      // All hashed JS/CSS chunks are listed by the build-time manifest so a
      // cold first load (home only) can still open every game offline.
      try {
        const response = await fetch('./precache-manifest.json', { cache: 'no-store' });
        if (response.ok) {
          const manifest = await response.json();
          const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
          const results = await Promise.allSettled(assets.map((asset) => cache.add(asset)));
          const failed = results.filter((result) => result.status === 'rejected').length;
          if (failed) console.warn(`[sw] ${failed} precache assets failed`);
        }
      } catch (error) {
        console.warn('[sw] precache manifest unavailable', error);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match(event.request, { ignoreVary: true }).then((cached) => cached || caches.match('./index.html', { ignoreVary: true }))),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    }),
  );
});
