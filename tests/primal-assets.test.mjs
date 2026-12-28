// 原始超进化 v22.1：Blender 导出的 3D 角色 GLB、SW 预缓存与 2.5D 降级素材必须齐全。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASES = ['base-ally-1', 'base-ally-2', 'base-ally-3', 'base-ally-4', 'base-ally-5', 'base-enemy-1', 'base-enemy-2', 'base-enemy-3', 'base-enemy-4', 'base-enemy-5'];
const UNITS = ['caveman', 'slinger', 'spearman', 'archer', 'axeman', 'dragonknight', 'rifleman', 'cannoneer', 'cyborg', 'spacemarine', 'sabertooth', 'dragon', 'brute', 'mech', 'alien', 'tyrant'];

test('all 16 Blender GLB characters exist and are real binary glTF files', () => {
  for (const name of UNITS) {
    const file = resolve(ROOT, 'public/assets/primal3d/units', `${name}.glb`);
    assert.ok(existsSync(file), `${name}.glb missing`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `${name}.glb is not GLB`);
    assert.ok(statSync(file).size > 20 * 1024, `${name}.glb suspiciously small`);
  }
});

test('all 10 Blender base GLBs exist and are real binary glTF files', () => {
  for (const name of BASES) {
    const file = resolve(ROOT, 'public/assets/primal3d/bases', `${name}.glb`);
    assert.ok(existsSync(file), `${name}.glb missing`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `${name}.glb is not GLB`);
    assert.ok(statSync(file).size > 40 * 1024, `${name}.glb suspiciously small`);
  }
});

test('service worker precaches every GLB and the 2.5D fallback assets', () => {
  const sw = readFileSync(resolve(ROOT, 'public/sw.js'), 'utf8');
  for (const name of UNITS) {
    assert.ok(sw.includes(`./assets/primal3d/units/${name}.glb`), `sw.js missing ${name}.glb`);
  }
  for (const name of BASES) {
    assert.ok(sw.includes(`./assets/primal3d/bases/${name}.glb`), `sw.js missing ${name}.glb`);
  }
  for (let i = 1; i <= 5; i += 1) {
    assert.ok(sw.includes(`./assets/primal/backdrops/era-${i}.webp`), `sw.js missing era-${i} backdrop`);
  }
  assert.ok(sw.includes('./assets/covers/primal.webp'));
  assert.ok(sw.includes('./assets/covers/merge.webp'));
  assert.ok(sw.includes('precache-manifest.json'));
  const version = Number((sw.match(/four-ounces-v(\d+)/) || [])[1]);
  assert.ok(version >= 15, 'cache version must be bumped when 3D assets change');
});

test('the 3D stage stays lazy-loaded and falls back cleanly', () => {
  const stage = readFileSync(resolve(ROOT, 'src/games/primal-3d.js'), 'utf8');
  assert.ok(stage.includes("from 'three'") === false, 'three must be imported dynamically');
  assert.ok(stage.includes("await import('three')"));
  const ui = readFileSync(resolve(ROOT, 'src/games/primal.js'), 'utf8');
  assert.ok(ui.includes("await import('./primal-3d.js')"));
  assert.ok(ui.includes("get('3d') === '0'"), '?3d=0 fallback switch missing');
  assert.ok(ui.includes('is-3d'), 'is-3d class toggle missing');
});
