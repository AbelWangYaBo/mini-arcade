import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPOT_KINDS,
  SPOT_MODES,
  createSpotRound,
  isSpotHit,
  spotGridSize,
  spotModeConfig,
  spotRoundScore,
} from '../src/logic/spot.js';

function seededRng(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('rounds always place one odd tile inside a valid grid', () => {
  const rng = seededRng(42);
  for (let round = 0; round < 20; round += 1) {
    for (const mode of ['easy', 'standard']) {
      const data = createSpotRound(mode, round, rng);
      assert.ok(SPOT_KINDS.includes(data.kind));
      assert.ok(data.size >= 4 && data.size <= 6);
      assert.ok(data.oddIndex >= 0 && data.oddIndex < data.size * data.size);
      assert.equal(isSpotHit(data, data.oddIndex), true);
      assert.equal(isSpotHit(data, (data.oddIndex + 1) % (data.size * data.size)), false);
    }
  }
});

test('grids grow as the round count rises and then stay capped', () => {
  assert.equal(spotGridSize('easy', 0), 4);
  assert.equal(spotGridSize('easy', 99), 5);
  assert.equal(spotGridSize('standard', 0), 4);
  assert.equal(spotGridSize('standard', 3), 5);
  assert.equal(spotGridSize('standard', 99), 6);
  assert.ok(SPOT_MODES.easy.sizes.length > 1);
});

test('difficulty configs make easy mode more forgiving', () => {
  assert.equal(spotModeConfig('easy'), SPOT_MODES.easy);
  assert.equal(spotModeConfig('unknown'), SPOT_MODES.easy);
  assert.ok(SPOT_MODES.easy.seconds > SPOT_MODES.standard.seconds);
  assert.ok(SPOT_MODES.easy.penalty < SPOT_MODES.standard.penalty);
  assert.ok(SPOT_MODES.easy.timeBonus > SPOT_MODES.standard.timeBonus);
});

test('streak scoring rewards consecutive hits but is capped', () => {
  assert.equal(spotRoundScore(0), 100);
  assert.equal(spotRoundScore(1), 120);
  assert.equal(spotRoundScore(5), 200);
  assert.equal(spotRoundScore(50), 200);
});
