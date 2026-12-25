import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IDIOMS,
  IDIOM_MODES,
  POEMS,
  buildIdiomRound,
  buildPoetryRound,
  checkIdiomAnswer,
  idiomModeConfig,
  pickIdiomEntry,
  pickPoetryLine,
  poemLineKey,
  shouldPickIdiomPoetry,
  shuffleIdiomItems,
} from '../src/logic/idiom.js';

function seededRng(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('the idiom bank is large, unique, and all entries are four characters', () => {
  assert.ok(IDIOMS.length >= 1200, `expected expanded bank, got ${IDIOMS.length}`);
  const words = IDIOMS.map((item) => item.word);
  assert.equal(new Set(words).size, words.length);
  for (const item of IDIOMS) {
    assert.equal(item.word.length, 4, item.word);
    assert.ok(item.meaning.length >= 8, item.word);
  }
  assert.ok(IDIOMS.some((item) => Array.isArray(item.pinyin) && item.pinyin.length === 4), 'generated entries carry pinyin');
});

test('easy rounds only contain the four answer characters', () => {
  const rng = seededRng(11);
  const round = buildIdiomRound(IDIOMS[0], rng, 'easy');
  assert.equal(round.tiles.length, 4);
  assert.deepEqual([...round.tiles].sort(), [...round.answer].sort());
  assert.equal(round.answer, IDIOMS[0].word);
});

test('standard rounds add two extra characters without losing the answer', () => {
  const rng = seededRng(22);
  const round = buildIdiomRound(IDIOMS[0], rng, 'standard');
  assert.equal(round.tiles.length, 6);
  for (const char of round.answer) {
    assert.ok(round.tiles.includes(char), char);
  }
  assert.equal(new Set(round.tiles).size, 6);
});

test('answer checking is order-sensitive and length-sensitive', () => {
  assert.equal(checkIdiomAnswer(['画', '龙', '点', '睛'], '画龙点睛'), true);
  assert.equal(checkIdiomAnswer(['点', '睛', '画', '龙'], '画龙点睛'), false);
  assert.equal(checkIdiomAnswer(['画', '龙'], '画龙点睛'), false);
});

test('used entries are skipped until the deck is exhausted, then recycled', () => {
  const rng = seededRng(3);
  const used = new Set(IDIOMS.slice(0, IDIOMS.length - 1).map((item) => item.word));
  const last = pickIdiomEntry(used, rng);
  assert.equal(last.word, IDIOMS[IDIOMS.length - 1].word);
  const recycled = pickIdiomEntry(new Set(IDIOMS.map((item) => item.word)), rng);
  assert.ok(IDIOMS.some((item) => item.word === recycled.word));
});

test('mode configs get slower or faster with the selected difficulty', () => {
  assert.equal(idiomModeConfig('easy'), IDIOM_MODES.easy);
  assert.equal(idiomModeConfig('missing'), IDIOM_MODES.easy);
  assert.ok(IDIOM_MODES.easy.seconds > IDIOM_MODES.standard.seconds);
  assert.equal(IDIOM_MODES.easy.distractors, 0);
  assert.equal(IDIOM_MODES.standard.distractors, 2);
  assert.equal(IDIOM_MODES.easy.allowPoetry, false);
  assert.equal(IDIOM_MODES.standard.allowPoetry, true);
});

test('challenge mode opens with a poem so a mode switch is immediately visible', () => {
  assert.equal(shouldPickIdiomPoetry('easy', 0, () => 0), false);
  assert.equal(shouldPickIdiomPoetry('standard', 0, () => 0.99), true);
  assert.equal(shouldPickIdiomPoetry('standard', 1, () => 0), true);
  assert.equal(shouldPickIdiomPoetry('standard', 1, () => 0.99), false);
});

test('shuffling keeps all items exactly once', () => {
  const original = ['a', 'b', 'c', 'd'];
  const shuffled = shuffleIdiomItems(original, seededRng(8));
  assert.deepEqual([...shuffled].sort(), original);
  assert.deepEqual(original, ['a', 'b', 'c', 'd']);
});

test('the poetry bank is large, unique, and every line is five or seven characters', () => {
  assert.ok(POEMS.length >= 300, `expected expanded poetry bank, got ${POEMS.length}`);
  const keys = new Set();
  for (const poem of POEMS) {
    assert.ok(poem.title.length >= 2);
    assert.ok(poem.author.length >= 2);
    assert.ok(poem.lines.length >= 4);
    for (let i = 0; i < poem.lines.length; i += 1) {
      assert.ok([5, 7].includes(poem.lines[i].length), `${poem.title} line ${i + 1}`);
      keys.add(poemLineKey(poem, i));
    }
  }
  assert.equal(keys.size, POEMS.reduce((sum, poem) => sum + poem.lines.length, 0));
});

test('expanded bank has no dirty punctuation and no duplicate poem bodies', () => {
  for (const item of IDIOMS) {
    assert.ok(!/[◇×‖[\]<>]/.test(item.meaning), `${item.word}: ${item.meaning}`);
  }
  const signatures = new Set(POEMS.map((poem) => poem.lines.join('|')));
  assert.equal(signatures.size, POEMS.length);
  for (const poem of POEMS) {
    for (const line of poem.lines) assert.ok(!/[\[\]<>]/.test(line), `${poem.title}: ${line}`);
  }
});

test('poetry picks never ask for the first line and avoid used lines until exhausted', () => {
  const rng = seededRng(13);
  const all = POEMS.flatMap((poem) =>
    poem.lines.slice(1).map((_, index) => poemLineKey(poem, index + 1)),
  );
  for (let i = 0; i < 40; i += 1) {
    const pick = pickPoetryLine(new Set(), rng);
    assert.ok(pick.lineIndex > 0);
    assert.ok(all.includes(poemLineKey(pick.poem, pick.lineIndex)));
  }
  const used = new Set(all.slice(0, all.length - 1));
  const last = pickPoetryLine(used, rng);
  assert.equal(poemLineKey(last.poem, last.lineIndex), all[all.length - 1]);
});

test('a poetry round adds distractors, includes a previous line, and carries the full poem', () => {
  const poem = POEMS[0];
  const round = buildPoetryRound(poem, 2, seededRng(9), 'standard');
  assert.equal(round.type, 'poem');
  assert.equal(round.answer, poem.lines[2]);
  assert.equal(round.previousLine, poem.lines[1]);
  assert.deepEqual(round.lines, poem.lines);
  assert.equal(round.tiles.length, poem.lines[2].length + IDIOM_MODES.standard.poetryDistractors);
  for (const char of round.answer) assert.ok(round.tiles.includes(char));
});
