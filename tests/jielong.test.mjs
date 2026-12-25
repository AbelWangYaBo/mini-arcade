import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JIELONG_OPTIONS,
  JIELONG_ROUNDS,
  buildJielongGame,
  buildJielongStep,
  jielongCandidates,
  jielongGain,
  jielongScore,
  jielongShareText,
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

test('jielong score accumulates combo gains and never drops after a miss', () => {
  assert.equal(jielongGain(1), 100);
  assert.equal(jielongGain(2), 120);
  assert.equal(jielongGain(6), 200);
  assert.equal(jielongScore({ gains: [] }), 0);
  assert.equal(jielongScore({ gains: [100, 120] }), 220);
  assert.equal(jielongScore({ gains: [100, 120, 100] }), 320);
  assert.equal(jielongScore({ gains: [100, 120, 140, 160, 180, 200] }), 900);
  assert.equal(jielongScore({ gains: [-2, 100] }), 100);
});

test('jielong never loops a self-tail idiom or repeats a word in the chain', () => {
  assert.equal(buildJielongStep('为所欲为', seededRng(3), new Set(['为所欲为'])), null);
  for (let seed = 1; seed <= 400; seed += 1) {
    const game = buildJielongGame(seededRng(seed));
    assert.equal(game.steps.length, JIELONG_ROUNDS, `seed ${seed}`);
    const words = game.steps.map((step) => step.word);
    assert.equal(new Set(words).size, JIELONG_ROUNDS, `seed ${seed} repeated trail`);
    for (const step of game.steps) {
      assert.notEqual(step.answer, step.word, `seed ${seed} self-loop`);
      assert.equal([...step.answer][0], step.tail, `seed ${seed} head mismatch`);
      assert.equal(new Set(step.options).size, JIELONG_OPTIONS, `seed ${seed} duplicate option`);
      assert.equal(step.options.filter((word) => [...word][0] === step.tail).length, 1, `seed ${seed} multiple valid`);
    }
  }
});

test('jielong share text includes chain, score and daily marker', () => {
  const text = jielongShareText({
    trail: ['落花流水', '水深火热'],
    correct: 2,
    wrong: 1,
    score: 220,
    daily: true,
  });
  assert.match(text, /成语接龙 2\/6 · 220 分 · 每日/);
  assert.match(text, /已接：落花流水 → 水深火热/);
  assert.match(text, /接错 1 次/);
  assert.match(jielongShareText({ trail: [], correct: 0, wrong: 0, score: 0 }), /还没接上第一棒/);
});
