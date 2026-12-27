import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOTS = ['src', 'docs', 'public', 'scripts', 'README.md'];
const files = [];
for (const root of ROOTS) {
  if (!existsSync(root)) continue;
  const stat = statSync(root);
  if (stat.isFile()) {
    files.push(root);
    continue;
  }
  for (const entry of readdirSync(root, { recursive: true })) {
    const file = join(root, entry);
    if (statSync(file).isFile() && /\.(md|js|mjs|json|html|css)$/.test(file)) files.push(file);
  }
}
const pattern = new RegExp('w' + 'x[0-9a-f]{16}');

test('current source and docs contain no WeChat AppID-shaped strings', () => {
  const hits = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    if (pattern.test(text)) hits.push(relative(process.cwd(), file));
  }
  assert.deepEqual(hits, [], 'public app-store AppIDs must use search links, not appdetail/wx...');
});
