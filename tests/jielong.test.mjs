import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JIELONG_OPTIONS,
  JIELONG_ROUNDS,
  buildJielongGame,
  buildJielongStep,
  jielongCandidates,
  jielongScore,
} from '../src/logic/jielong.js';

function seededRng(seed = 12345) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('jielong builds six linked steps, each answer starts with the previous tail', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const game = buildJielongGame(seededRng(seed));
    assert.equal(game.steps.length, JIELONG_ROUNDS);
    for (let i = 0; i < game.steps.length; i += 1) {
      const step = game.steps[i];
      assert.equal([...step.word].length, 4);
      assert.equal(step.tail, [...step.word].at(-1));
      assert.equal([...step.answer][0], step.tail);
      assert.ok(jielongCandidates(step.word).includes(step.answer));
      if (i > 0) assert.equal(step.word, game.steps[i - 1].answer);
    }
  }
});

test('each step has four unique options with exactly one valid head match', () => {
  const game = buildJielongGame(seededRng(31));
  for (const step of game.steps) {
    assert.equal(step.options.length, JIELONG_OPTIONS);
    assert.equal(new Set(step.options).size, JIELONG_OPTIONS);
    assert.ok(step.options.includes(step.answer));
    const valid = step.options.filter((word) => [...word][0] === step.tail);
    assert.deepEqual(valid, [step.answer]);
    for (const option of step.options) assert.equal([...option].length, 4);
  }
});

test('jielong is deterministic for a seeded rng and avoids used words', () => {
  const a = buildJielongGame(seededRng(99));
  const b = buildJielongGame(seededRng(99));
  assert.deepEqual(a, b);
  const used = new Set(['画蛇添足']);
  const step = buildJielongStep('画蛇添足', seededRng(5), used);
  assert.ok(step);
  assert.notEqual(step.answer, '画蛇添足');
  assert.equal([...step.answer][0], '足');
});

test('jielong score rewards correct answers and a longer combo', () => {
  assert.equal(jielongScore({ correct: 0, combo: 0 }), 0);
  assert.equal(jielongScore({ correct: 6, combo: 6 }), 700);
  assert.equal(jielongScore({ correct: 6, combo: 0 }), 600);
  assert.equal(jielongScore({ correct: 2, combo: 2 }), 220);
  assert.ok(jielongScore({ correct: 3, combo: 3 }) > jielongScore({ correct: 3, combo: 1 }));
  assert.equal(jielongScore({ correct: -2, combo: -1 }), 0);
});
