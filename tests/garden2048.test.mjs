import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GARDEN_TARGET,
  addGardenTile,
  canGardenMove,
  createGardenBoard,
  emptyGardenBoard,
  gardenEmptyCells,
  hasGardenWon,
  maxGardenTile,
  moveGardenBoard,
  slideGardenLine,
} from '../src/logic/garden2048.js';

function seededRng(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('a line compresses and merges each pair only once', () => {
  assert.deepEqual(slideGardenLine([2, 2, 2, 2]), { line: [4, 4, 0, 0], gained: 8, moved: true });
  assert.deepEqual(slideGardenLine([2, 2, 4, 0]), { line: [4, 4, 0, 0], gained: 4, moved: true });
  assert.deepEqual(slideGardenLine([0, 2, 0, 2]), { line: [4, 0, 0, 0], gained: 4, moved: true });
  assert.deepEqual(slideGardenLine([4, 2, 2, 0]), { line: [4, 4, 0, 0], gained: 4, moved: true });
});

test('a full row with no equal neighbours does not move', () => {
  assert.deepEqual(slideGardenLine([2, 4, 2, 4]), {
    line: [2, 4, 2, 4],
    gained: 0,
    moved: false,
  });
});

test('moving left merges and adds the score, moving right mirrors the result', () => {
  const board = [
    [2, 2, 4, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  const left = moveGardenBoard(board, 'left');
  assert.deepEqual(left.board[0], [4, 4, 0, 0]);
  assert.equal(left.gained, 4);
  assert.equal(left.moved, true);

  const right = moveGardenBoard(board, 'right');
  assert.deepEqual(right.board[0], [0, 0, 4, 4]);
  assert.equal(right.gained, 4);
  assert.deepEqual(board[0], [2, 2, 4, 0], 'source board is not mutated');
});

test('up and down move columns independently', () => {
  const board = [
    [2, 0, 0, 0],
    [2, 0, 0, 0],
    [4, 0, 0, 0],
    [4, 0, 0, 0],
  ];
  const up = moveGardenBoard(board, 'up');
  assert.deepEqual(up.board.map((row) => row[0]), [4, 8, 0, 0]);
  assert.equal(up.gained, 12);
  const down = moveGardenBoard(board, 'down');
  assert.deepEqual(down.board.map((row) => row[0]), [0, 0, 4, 8]);
  assert.equal(down.gained, 12);
});

test('a random tile only lands on an empty cell and is worth 2 or 4', () => {
  let board = emptyGardenBoard();
  const rng = seededRng(7);
  for (let i = 0; i < 16; i += 1) {
    const result = addGardenTile(board, rng);
    assert.equal(result.index !== null, true);
    assert.ok(result.value === 2 || result.value === 4);
    assert.equal(result.board.flat().filter((v) => v === 0).length, 15 - i);
    board = result.board;
  }
  assert.equal(gardenEmptyCells(board).length, 0);
  const full = addGardenTile(board, rng);
  assert.equal(full.index, null);
  assert.equal(full.value, 0);
});

test('board generation starts with two tiles and a dead board is detected', () => {
  const board = createGardenBoard(seededRng(99));
  assert.equal(board.flat().filter((v) => v > 0).length, 2);
  assert.equal(canGardenMove(board), true);
  const dead = [
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ];
  assert.equal(canGardenMove(dead), false);
  const withGap = emptyGardenBoard();
  assert.equal(canGardenMove(withGap), true);
});

test('the target tile is detected even when the game can continue', () => {
  const board = emptyGardenBoard();
  board[0][0] = GARDEN_TARGET;
  assert.equal(maxGardenTile(board), GARDEN_TARGET);
  assert.equal(hasGardenWon(board), true);
  board[0][0] = GARDEN_TARGET / 2;
  assert.equal(hasGardenWon(board), false);
});
