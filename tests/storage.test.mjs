import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exportSaveData,
  getBackendInfo,
  getItem,
  importSaveData,
  removeItem,
  setItem,
} from '../src/lib/storage.js';

test('storage falls back to memory in Node and reads back values', () => {
  setItem('arcade-test-value', 'hello');
  assert.equal(getItem('arcade-test-value'), 'hello');
  assert.equal(getBackendInfo().id, 'memory');
  removeItem('arcade-test-value');
  assert.equal(getItem('arcade-test-value'), null);
});

test('exported save data can be imported back and ignores unrelated keys', () => {
  setItem('arcade-best', JSON.stringify({ jump: { score: 12, won: false, plays: 1 } }));
  const exported = exportSaveData();
  const parsed = JSON.parse(exported);
  assert.equal(parsed.app, 'four-ounces-playroom');
  assert.equal(parsed.version, 1);
  assert.ok(parsed.data['arcade-best']);
  setItem('arcade-best', '{}');
  const result = importSaveData(exported);
  assert.equal(result.ok, true);
  assert.ok(result.count >= 1);
  assert.match(getItem('arcade-best'), /"jump"/);
  removeItem('arcade-best');
});

test('invalid save text and unrelated keys are rejected', () => {
  assert.equal(importSaveData('not json').ok, false);
  assert.equal(importSaveData(JSON.stringify({ data: { other: 'x' } })).ok, false);
  assert.equal(importSaveData(JSON.stringify({ data: { 'arcade-best': 5 } })).ok, false);
});

test('save export includes the marble meta key used by dew and gardeners', () => {
  setItem('arcade-marble-meta', JSON.stringify({ dew: 80, unlocked: ['gardener', 'dew'], active: 'dew' }));
  const parsed = JSON.parse(exportSaveData());
  assert.ok(parsed.data['arcade-marble-meta']);
  assert.match(parsed.data['arcade-marble-meta'], /"active":"dew"/);
  removeItem('arcade-marble-meta');
});

test('save export includes poem favorites so they travel with the save file', () => {
  setItem('arcade-poem-favs', JSON.stringify(['关城树色催寒近', '不要人夸好颜色']));
  const parsed = JSON.parse(exportSaveData());
  assert.deepEqual(JSON.parse(parsed.data['arcade-poem-favs']), ['关城树色催寒近', '不要人夸好颜色']);
  removeItem('arcade-poem-favs');
});
