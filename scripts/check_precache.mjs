// Guard the PWA cold-offline path: every hashed JS/CSS chunk must be listed in
// the generated manifest and exist on disk, and sw.js must consume it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dist = resolve(ROOT, 'dist');
const manifestPath = resolve(dist, 'precache-manifest.json');
if (!existsSync(manifestPath)) throw new Error('precache-manifest.json missing; run vite build first');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const listed = new Set(manifest.assets || []);
const actual = readdirSync(resolve(dist, 'assets'))
  .filter((name) => /\.(js|css)$/.test(name))
  .map((name) => `./assets/${name}`);
const missing = actual.filter((asset) => !listed.has(asset));
if (missing.length) throw new Error(`precache manifest missing: ${missing.join(', ')}`);
for (const asset of listed) {
  if (!existsSync(resolve(dist, asset.replace(/^\.\//, '')))) throw new Error(`precache asset not found: ${asset}`);
}
const sw = readFileSync(resolve(dist, 'sw.js'), 'utf8');
if (!sw.includes('precache-manifest.json') || !sw.includes('four-ounces-v')) {
  throw new Error('sw.js does not consume precache-manifest.json / cache version');
}
console.log(`precache OK: ${listed.size} assets (${actual.length} JS/CSS), sw.js v${(sw.match(/four-ounces-v(\d+)/) || [])[1] || '?'}`);
