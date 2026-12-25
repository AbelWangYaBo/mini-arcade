import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HANDLE_GUESS_LIMITS,
  getHandlePinyin,
  handleGuessLimit,
  handleScore,
  handleShareText,
  handleWordPool,
  isHandleWord,
  pickHandleAnswer,
  scoreHandleGuess,
} from '../src/logic/handle.js';

function seededRng(seed = 12345) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('handle accepts four-character idioms with pinyin and rejects non-words', () => {
  assert.equal(isHandleWord('画龙点睛'), true);
  assert.equal(isHandleWord('画龙点睛 '), true);
  assert.equal(isHandleWord('画龙点晴'), false);
  assert.equal(isHandleWord('龙点睛'), false);
  assert.equal(handleWordPool().length, 1315);
  for (const item of handleWordPool()) {
    assert.equal(item.pinyin.length, 4, item.word);
    assert.ok(item.pinyin.every((part) => part.length > 0), item.word);
  }
});

test('all-green guess wins and carries per-character and pinyin states', () => {
  const answer = { word: '画龙点睛', pinyin: ['huà', 'lóng', 'diǎn', 'jīng'] };
  const result = scoreHandleGuess(answer, '画龙点睛');
  assert.equal(result.won, true);
  assert.deepEqual(result.chars.map((item) => item.state), ['green', 'green', 'green', 'green']);
  assert.deepEqual(result.pinyin.map((item) => item.state), ['green', 'green', 'green', 'green']);
  assert.deepEqual(result.chars.map((item) => item.char), ['画', '龙', '点', '睛']);
});

test('wrong position is yellow and absent characters are gray', () => {
  const answer = { word: '画龙点睛', pinyin: ['huà', 'lóng', 'diǎn', 'jīng'] };
  const result = scoreHandleGuess(answer, { word: '点睛画龙', pinyin: ['diǎn', 'jīng', 'huà', 'lóng'] });
  assert.equal(result.won, false);
  assert.deepEqual(result.chars.map((item) => item.state), ['yellow', 'yellow', 'yellow', 'yellow']);
  assert.deepEqual(result.pinyin.map((item) => item.state), ['yellow', 'yellow', 'yellow', 'yellow']);
  const absent = scoreHandleGuess(answer, '画蛇添足');
  assert.deepEqual(absent.chars.map((item) => item.state), ['green', 'gray', 'gray', 'gray']);
  assert.equal(absent.pinyin[0].state, 'green');
  assert.ok(absent.pinyin.slice(1).every((item) => item.state === 'gray'));
});

test('duplicate characters/syllables follow Wordle counting rules', () => {
  const answer = { word: '年年有余', pinyin: ['nián', 'nián', 'yǒu', 'yú'] };
  const result = scoreHandleGuess(answer, { word: '年年年年', pinyin: ['nián', 'nián', 'nián', 'nián'] });
  assert.deepEqual(result.chars.map((item) => item.state), ['green', 'green', 'gray', 'gray']);
  assert.deepEqual(result.pinyin.map((item) => item.state), ['green', 'green', 'gray', 'gray']);
  const mixed = scoreHandleGuess(answer, { word: '有年无年', pinyin: ['yǒu', 'nián', 'wú', 'nián'] });
  assert.deepEqual(mixed.chars.map((item) => item.state), ['yellow', 'green', 'gray', 'yellow']);
  assert.deepEqual(mixed.pinyin.map((item) => item.state), ['yellow', 'green', 'gray', 'yellow']);
});

test('guess limits and scoring reward fewer guesses', () => {
  assert.equal(handleGuessLimit('easy'), HANDLE_GUESS_LIMITS.easy);
  assert.equal(handleGuessLimit('standard'), HANDLE_GUESS_LIMITS.standard);
  assert.equal(handleGuessLimit('unknown'), HANDLE_GUESS_LIMITS.standard);
  assert.equal(handleScore({ guesses: 1, limit: 6, won: true }), 600);
  assert.equal(handleScore({ guesses: 6, limit: 6, won: true }), 100);
  assert.ok(handleScore({ guesses: 2, limit: 6, won: true }) > handleScore({ guesses: 5, limit: 6, won: true }));
  assert.equal(handleScore({ guesses: 1, limit: 6, won: false }), 0);
});

test('handle answers are deterministic for a seeded rng and skip used words', () => {
  const rng = seededRng(77);
  const first = pickHandleAnswer(rng, new Set());
  assert.ok(isHandleWord(first.word));
  assert.equal(first.pinyin.length, 4);
  const next = pickHandleAnswer(seededRng(77), new Set());
  assert.equal(next.word, first.word);
  const used = new Set(handleWordPool().slice(0, -1).map((item) => item.word));
  const last = pickHandleAnswer(seededRng(9), used);
  assert.equal(last.word, handleWordPool().at(-1).word);
});

test('pinyin lookup covers the full merged bank', () => {
  assert.equal(getHandlePinyin('画龙点睛').join(' '), 'huà lóng diǎn jīng');
  assert.equal(getHandlePinyin('岁岁平安').join(' '), 'suì suì píng ān');
  assert.equal(getHandlePinyin('not-a-word').length, 4);
  const invalid = scoreHandleGuess('画龙点睛', '画龙');
  assert.equal(invalid, null);
});

test('handle share text turns char and pinyin states into emoji rows', () => {
  const text = handleShareText({
    guesses: 2,
    limit: 6,
    daily: true,
    results: [
      { chars: [{ state: 'gray' }, { state: 'gray' }, { state: 'gray' }, { state: 'yellow' }], pinyin: [{ state: 'gray' }, { state: 'gray' }, { state: 'gray' }, { state: 'green' }] },
      { chars: [{ state: 'green' }, { state: 'green' }, { state: 'green' }, { state: 'green' }], pinyin: [{ state: 'green' }, { state: 'green' }, { state: 'green' }, { state: 'green' }] },
    ],
  });
  assert.match(text, /四两游乐场 · 汉兜 2\/6 · 每日/);
  assert.match(text, /⬜⬜⬜🟨 ⬜⬜⬜🟩/);
  assert.match(text, /🟩🟩🟩🟩 🟩🟩🟩🟩/);
  assert.match(text, /🟩 位置对/);
});
