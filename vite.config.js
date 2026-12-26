import { defineConfig } from 'vite';
import { readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const ROOT = fileURLToPath(new URL('.', import.meta.url));

// Hashed lazy game chunks are only known after build; expose them to the
// service worker so a cold first visit can play every game offline.
function precacheManifestPlugin() {
  return {
    name: 'precache-manifest',
    apply: 'build',
    closeBundle() {
      const assetsDir = resolve(ROOT, 'dist/assets');
      const assets = readdirSync(assetsDir)
        .filter((name) => /\.(js|css)$/.test(name))
        .sort()
        .map((name) => `./assets/${name}`);
      writeFileSync(
        resolve(ROOT, 'dist/precache-manifest.json'),
        `${JSON.stringify({ generatedAt: new Date().toISOString(), assets }, null, 2)}\n`,
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [precacheManifestPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5178,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5179,
    strictPort: true,
  },
});
