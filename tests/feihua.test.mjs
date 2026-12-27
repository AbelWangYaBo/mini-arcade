import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEIHUA_KEYWORDS,
  FEIHUA_ROUNDS,
  FEIHUA_SIZE,
  buildFeihuaPuzzle,
  feihuaLinePool,
  feihuaNeighbors,
  feihuaPathMatches,
  feihuaScore,
  feihuaShareText,
} from '../src/logic/feihua.js';

function seededRng(seed = 12345) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('feihua builds a 5x5 grid with a real five-character line containing the keyword', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const puzzle = buildFeihuaPuzzle(seededRng(seed));
    assert.equal(puzzle.grid.length, FEIHUA_SIZE * FEIHUA_SIZE);
    assert.equal([...puzzle.line].length, FEIHUA_SIZE);
    assert.ok(FEIHUA_KEYWORDS.includes(puzzle.keyword));
    assert.ok(puzzle.line.includes(puzzle.keyword));
    assert.ok(feihuaLinePool(puzzle.keyword).some((item) => item.line === puzzle.line));
    assert.ok(puzzle.title.length >= 2);
    assert.ok(puzzle.author.length >= 2);
    assert.ok(puzzle.grid.every((char) => typeof char === 'string' && char.length >= 1));
  }
});

test('the hidden target path is adjacent, unique and spells the line', () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const puzzle = buildFeihuaPuzzle(seededRng(seed * 7));
    assert.equal(puzzle.path.length, FEIHUA_SIZE);
    assert.equal(new Set(puzzle.path).size, FEIHUA_SIZE);
    for (let i = 1; i < puzzle.path.length; i += 1) {
      assert.ok(feihuaNeighbors(puzzle.path[i - 1], FEIHUA_SIZE).includes(puzzle.path[i]));
    }
    assert.equal(feihuaPathMatches(puzzle, puzzle.path), true);
    assert.equal(puzzle.path.map((cell) => puzzle.grid[cell]).join(''), puzzle.line);
  }
});

test('feihuaPathMatches rejects wrong order, non-adjacent jumps and repeated cells', () => {
  const puzzle = buildFeihuaPuzzle(seededRng(31));
  assert.equal(feihuaPathMatches(puzzle, puzzle.path.slice().reverse()), false);
  const jump = [puzzle.path[0], puzzle.path[2], puzzle.path[1], puzzle.path[3], puzzle.path[4]];
  assert.equal(feihuaPathMatches(puzzle, jump), false);
  const repeated = [puzzle.path[0], puzzle.path[0], puzzle.path[1], puzzle.path[2], puzzle.path[3]];
  assert.equal(feihuaPathMatches(puzzle, repeated), false);
  assert.equal(feihuaPathMatches(puzzle, puzzle.path.slice(0, 4)), false);
  assert.equal(feihuaPathMatches(puzzle, [0, 1, 2, 3, 4]), false);
});

test('feihua neighbors cover 8 directions and respect borders', () => {
  assert.equal(feihuaNeighbors(0).length, 3);
  assert.deepEqual(feihuaNeighbors(0).sort((a, b) => a - b), [1, 5, 6]);
  assert.equal(feihuaNeighbors(12).length, 8);
  assert.equal(feihuaNeighbors(24).length, 3);
});

test('feihua skips used lines until the keyword pool is exhausted', () => {
  const first = buildFeihuaPuzzle(seededRng(41));
  const key = `${first.title}::${first.author}::${first.lineIndex}`;
  const used = new Set([key]);
  for (let seed = 42; seed < 50; seed += 1) {
    const next = buildFeihuaPuzzle(seededRng(seed), used);
    assert.notEqual(`${next.title}::${next.author}::${next.lineIndex}`, key);
  }
});

test('feihua line pool includes 5-char Song ci lines', () => {
  const pool = feihuaLinePool('桥');
  assert.ok(pool.some((item) => item.title === '卜算子' && item.author === '陆游' && item.line === '驿外断桥边'));
});

test('feihua score rewards solved lines and subtracts hints', () => {
  assert.equal(feihuaScore({ rounds: FEIHUA_ROUNDS, hints: 0 }), 500);
  assert.equal(feihuaScore({ rounds: FEIHUA_ROUNDS, hints: 2 }), 470);
  assert.equal(feihuaScore({ rounds: 0, hints: 0 }), 0);
  assert.equal(feihuaScore({ rounds: 99, hints: 0 }), 500);
  assert.ok(feihuaScore({ rounds: 3, hints: 0 }) > feihuaScore({ rounds: 2, hints: 0 }));
});

test('feihua share text includes lines, score, hints and daily marker', () => {
  const text = feihuaShareText({
    lines: ['床前明月光', '疑是地上霜'],
    solved: 2,
    score: 170,
    hints: 2,
    daily: true,
  });
  assert.match(text, /飞花令 2\/5 · 170 分 · 每日/);
  assert.match(text, /已连：床前明月光 \/ 疑是地上霜/);
  assert.match(text, /用了 2 次提示/);
  assert.match(feihuaShareText({ lines: [], solved: 0, score: 0 }), /还没连出第一句/);
});
