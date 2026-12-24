import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARROW_LEVELS,
  ARROW_LEVEL_TOTAL,
  arrowLevelConfig,
  arrowPathClear,
  arrowRemovableCells,
  buildArrowLevel,
  canRemoveArrow,
  countArrows,
  createEmptyArrowBoard,
  generateArrowBoard,
  isArrowBoardCleared,
  removeArrow,
  solveArrowBoard,
} from '../src/logic/arrow.js';

function seededRng(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function boardFrom(rows) {
  return rows.map((row) => row.map((cell) => cell || null));
}

test('an arrow can leave only when its ray to the edge is clear', () => {
  const board = boardFrom([
    [null, null, null],
    [null, 'up', 'right'],
    [null, null, null],
  ]);
  assert.equal(arrowPathClear(board, 1, 1, 'up'), true);
  assert.equal(arrowPathClear(board, 1, 1, 'right'), false);
  assert.equal(canRemoveArrow(board, 1, 1), true);
  assert.equal(canRemoveArrow(board, 1, 2), true);
});

test('removing an arrow clears exactly one tile and keeps the source intact', () => {
  const board = boardFrom([
    ['right', null],
    [null, 'left'],
  ]);
  const result = removeArrow(board, 0, 0);
  assert.equal(result.removed, true);
  assert.equal(result.dir, 'right');
  assert.equal(result.board[0][0], null);
  assert.equal(countArrows(result.board), 1);
  assert.equal(countArrows(board), 2);
  const blocked = removeArrow(result.board, 1, 1);
  assert.equal(blocked.removed, true);
});

test('blocked clicks do nothing and report failure', () => {
  const board = boardFrom([
    ['right', null, 'left'],
    [null, null, null],
  ]);
  const result = removeArrow(board, 0, 0);
  assert.equal(result.removed, false);
  assert.equal(countArrows(result.board), 2);
});

test('generated boards are solvable for every configured level', () => {
  for (const mode of Object.keys(ARROW_LEVELS)) {
    for (let level = 0; level < ARROW_LEVELS[mode].length; level += 1) {
      const config = arrowLevelConfig(mode, level);
      for (let seed = 1; seed <= 12; seed += 1) {
        const board = generateArrowBoard(config.size, config.count, seededRng(seed * 100 + level));
        assert.equal(board.length, config.size);
        assert.equal(countArrows(board), config.count, `${mode} level ${level} seed ${seed}`);
        assert.equal(solveArrowBoard(board).solved, true, `${mode} level ${level} seed ${seed}`);
      }
    }
  }
});

test('the generator does not hand back a trivially all-removable board for larger levels', () => {
  const board = generateArrowBoard(6, 18, seededRng(42));
  assert.equal(countArrows(board), 18);
  assert.ok(arrowRemovableCells(board).length < countArrows(board));
});

test('buildArrowLevel carries the level configuration and a full board', () => {
  const level = buildArrowLevel('easy', 0, seededRng(5));
  assert.equal(level.size, 4);
  assert.equal(level.count, 6);
  assert.equal(level.total, 6);
  assert.equal(level.board.length, 4);
  assert.equal(isArrowBoardCleared(createEmptyArrowBoard(3)), true);
  assert.equal(isArrowBoardCleared(level.board), false);
});

test('arrow keeps generating larger random boards past level 8 up to 999', () => {
  assert.equal(ARROW_LEVEL_TOTAL, 999);
  assert.deepEqual(arrowLevelConfig('easy', 70), { size: 7, count: 40 });
  assert.deepEqual(arrowLevelConfig('standard', 70), { size: 8, count: 46 });
  assert.deepEqual(arrowLevelConfig('easy', 200), { size: 8, count: 46 });
  for (const level of [50, 120, 500]) {
    const built = buildArrowLevel('standard', level, seededRng(900 + level));
    assert.equal(solveArrowBoard(built.board).solved, true, `level ${level + 1}`);
    assert.equal(countArrows(built.board), built.count);
  }
});
