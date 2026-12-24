import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRAVITY_COLS,
  GRAVITY_ROWS,
  cloneGravityBoard,
  createGravityBoard,
  ensureGravityMove,
  findGravityGroup,
  getAllGravityGroups,
  gravityTotalTiles,
  hasGravityMove,
  resolveGravityBurst,
  resolveGravitySelection,
  shuffleGravityTop,
} from '../src/logic/gravity.js';

function emptyBoard() {
  return Array.from({ length: GRAVITY_ROWS }, () =>
    Array.from({ length: GRAVITY_COLS }, () => []),
  );
}

function seededRng(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('generated board is six by six with layered tiles and special gems', () => {
  const board = createGravityBoard(seededRng(42));
  assert.equal(board.length, GRAVITY_ROWS);
  assert.equal(board[0].length, GRAVITY_COLS);
  const total = gravityTotalTiles(board);
  assert.ok(total > 60);
  const specials = board.flat().flat().filter((tile) => tile.special).length;
  assert.ok(specials >= 5);
  assert.equal(hasGravityMove(board), true);
});

test('connected same-colour top tiles form a group of two or more', () => {
  const board = emptyBoard();
  board[0][0].push({ kind: 'jade', special: null });
  board[0][1].push({ kind: 'jade', special: null });
  board[0][2].push({ kind: 'coral', special: null });
  board[1][0].push({ kind: 'jade', special: null });
  const group = findGravityGroup(board, 0, 0);
  assert.equal(group.length, 3);
  assert.equal(findGravityGroup(board, 0, 2).length, 0);
});

test('removing a group reveals the tile underneath and keeps the stack intact', () => {
  const board = emptyBoard();
  board[0][0].push({ kind: 'coral', special: null }, { kind: 'jade', special: null });
  board[0][1].push({ kind: 'jade', special: null }, { kind: 'jade', special: null });
  const before = cloneGravityBoard(board);
  const result = resolveGravitySelection(board, 0, 0);
  assert.ok(result);
  assert.equal(result.cleared.length, 2);
  assert.equal(result.board[0][0].length, 1);
  assert.equal(result.board[0][0][0].kind, 'coral');
  assert.equal(result.board[0][1][0].kind, 'jade');
  assert.equal(gravityTotalTiles(board), gravityTotalTiles(before), 'source board is untouched');
});

test('purple crystal clears its row and column, amber crystal blasts 3x3', () => {
  const board = emptyBoard();
  board[0][0].push({ kind: 'violet', special: 'cross' });
  board[0][1].push({ kind: 'violet', special: 'cross' });
  board[0][4].push({ kind: 'coral', special: null });
  board[3][0].push({ kind: 'amber', special: null });
  const result = resolveGravitySelection(board, 0, 0);
  assert.ok(result);
  assert.equal(result.cleared.length, 4);
  assert.equal(result.specials, 2);
  assert.ok(result.gained > 100);

  const blastBoard = emptyBoard();
  blastBoard[2][2].push({ kind: 'jade', special: null }, { kind: 'ember', special: 'blast' });
  blastBoard[2][3].push({ kind: 'ember', special: 'blast' });
  blastBoard[1][1].push({ kind: 'aqua', special: null });
  const blast = resolveGravitySelection(blastBoard, 2, 2);
  assert.ok(blast);
  assert.equal(blast.board[1][1].length, 0, 'blast cleared neighbour');
  assert.equal(blast.board[2][2].length, 1, 'only one layer was cleared');
});

test('gravity can shuffle top tiles without losing them', () => {
  const board = createGravityBoard(seededRng(99));
  const before = gravityTotalTiles(board);
  const lengths = board.map((row) => row.map((stack) => stack.length));
  shuffleGravityTop(board, seededRng(7));
  assert.equal(gravityTotalTiles(board), before);
  assert.deepEqual(board.map((row) => row.map((stack) => stack.length)), lengths);
});

test('burst clears the most common exposed kind and reports its kind', () => {
  const board = emptyBoard();
  for (let c = 0; c < 4; c += 1) board[0][c].push({ kind: 'coral', special: null });
  board[1][0].push({ kind: 'jade', special: null });
  const result = resolveGravityBurst(board);
  assert.ok(result);
  assert.equal(result.chosenKind, 'coral');
  assert.equal(result.cleared.length, 4);
});

test('ensureGravityMove repairs a dead board', () => {
  const board = emptyBoard();
  board[0][0].push({ kind: 'jade', special: null });
  board[0][1].push({ kind: 'coral', special: null });
  assert.equal(hasGravityMove(board), false);
  const repaired = ensureGravityMove(board, seededRng(2024));
  assert.equal(hasGravityMove(repaired.board), true);
});
