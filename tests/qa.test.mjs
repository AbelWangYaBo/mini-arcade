import test from 'node:test';
import assert from 'node:assert/strict';
import { hashQaSeed, mulberry32, parseQaSeed, parseQaGameSpeed } from '../src/lib/qa.js';

test('QA game speed is off by default and only enabled with qa=1', () => {
  assert.equal(parseQaGameSpeed(''), 1);
  assert.equal(parseQaGameSpeed('?speed=100'), 1);
  assert.equal(parseQaGameSpeed('?qa=0&speed=100'), 1);
  assert.equal(parseQaGameSpeed('?qa=1'), 10);
  assert.equal(parseQaGameSpeed('?qa=1&speed=25'), 25);
});

test('QA game speed is clamped to a sane 1..100 range', () => {
  assert.equal(parseQaGameSpeed('?qa=1&speed=0'), 1);
  assert.equal(parseQaGameSpeed('?qa=1&speed=999'), 100);
  assert.equal(parseQaGameSpeed('?qa=1&speed=abc'), 10);
  assert.equal(parseQaGameSpeed('?qa=1&speed=2.6'), 3);
});

test('seed is optional, trimmed, and deterministic for a given string', () => {
  assert.equal(parseQaSeed(''), null);
  assert.equal(parseQaSeed('?qa=1&speed=20'), null);
  assert.equal(parseQaSeed('?seed=  round-2  '), 'round-2');
  assert.equal(hashQaSeed('round-2'), hashQaSeed('round-2'));
  assert.notEqual(hashQaSeed('round-2'), hashQaSeed('round-3'));
  const first = mulberry32(hashQaSeed('round-2'));
  const second = mulberry32(hashQaSeed('round-2'));
  for (let i = 0; i < 8; i += 1) assert.equal(first(), second());
});
