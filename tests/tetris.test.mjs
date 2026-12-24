import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TETRIS_HEIGHT,
  TETRIS_TYPES,
  TETRIS_WIDTH,
  advanceTetrisTime,
  collidesTetris,
  createTetrisBag,
  createTetrisPiece,
  createTetrisState,
  getTetrisGhostY,
  hardDropTetris,
  lockTetrisActive,
  moveTetris,
  rotateTetrisMatrix,
  stepTetrisDown,
  tryRotateTetris,
} from '../src/logic/tetris.js';

function seededRng(seed = 123456) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('a tetris bag contains all seven shapes exactly once', () => {
  const bag = createTetrisBag(seededRng(7));
  assert.equal(bag.length, 7);
  assert.deepEqual([...bag].sort(), [...TETRIS_TYPES].sort());
  const state = createTetrisState('easy', seededRng(8));
  assert.equal(state.board.length, TETRIS_HEIGHT);
  assert.equal(state.board[0].length, TETRIS_WIDTH);
  assert.ok(state.active);
  assert.equal(state.queue.length, 4);
});

test('rotation and wall kicks keep a piece inside the board', () => {
  const matrix = createTetrisPiece('T');
  const rotated = rotateTetrisMatrix(matrix, 1);
  assert.equal(rotated[0][1], 1);
  assert.equal(rotated[1][2], 1);
  assert.equal(rotated[2][1], 1);
  const state = createTetrisState('easy', seededRng(9));
  state.active = { type: 'T', matrix, x: 0, y: 0 };
  assert.equal(tryRotateTetris(state, 1), true);
  assert.ok(state.active.x >= 0);
  assert.equal(collidesTetris(state.board, state.active.matrix, state.active.x, state.active.y), false);
});

test('moving, soft dropping and ghost preview obey the board edges', () => {
  const state = createTetrisState('easy', seededRng(10));
  state.board = Array.from({ length: TETRIS_HEIGHT }, () => Array(TETRIS_WIDTH).fill(null));
  state.active = { type: 'O', matrix: createTetrisPiece('O'), x: 0, y: 0 };
  assert.equal(moveTetris(state, -1), false);
  assert.equal(moveTetris(state, 1), true);
  assert.equal(state.active.x, 1);
  const ghost = getTetrisGhostY(state);
  assert.ok(ghost > state.active.y);
  const before = state.score;
  const drop = stepTetrisDown(state, { soft: true });
  assert.equal(drop.moved, true);
  assert.equal(state.score, before + 1);
});

test('hard dropping an O piece clears a full row and awards a line score', () => {
  const state = createTetrisState('easy', seededRng(11));
  state.board = Array.from({ length: TETRIS_HEIGHT }, () => Array(TETRIS_WIDTH).fill(null));
  for (let col = 0; col < TETRIS_WIDTH; col += 1) {
    if (col !== 4 && col !== 5) state.board[TETRIS_HEIGHT - 1][col] = 'T';
  }
  state.active = { type: 'O', matrix: createTetrisPiece('O'), x: 4, y: 16 };
  const before = state.score;
  const result = hardDropTetris(state);
  assert.equal(result.locked, true);
  assert.equal(result.cleared, 1);
  assert.ok(result.clearedRows.includes(TETRIS_HEIGHT - 1));
  assert.ok(state.score > before);
  assert.equal(state.lines, 1);
  assert.equal(state.board[TETRIS_HEIGHT - 1].filter(Boolean).length, 2);
});

test('line milestones raise the level and speed up the drop interval', () => {
  const state = createTetrisState('easy', seededRng(12));
  state.board = Array.from({ length: TETRIS_HEIGHT }, () => Array(TETRIS_WIDTH).fill(null));
  for (let col = 0; col < TETRIS_WIDTH; col += 1) {
    if (col !== 4 && col !== 5) state.board[TETRIS_HEIGHT - 1][col] = 'T';
  }
  state.lines = 7;
  state.active = { type: 'O', matrix: createTetrisPiece('O'), x: 4, y: 16 };
  const oldInterval = state.dropInterval;
  lockTetrisActive(state);
  assert.equal(state.level, 2);
  assert.ok(state.dropInterval < oldInterval);
});

test('the timer fires a drop only after its interval', () => {
  const state = createTetrisState('easy', seededRng(13));
  assert.equal(advanceTetrisTime(state, 0.01), false);
  assert.equal(advanceTetrisTime(state, state.dropInterval + 0.01), true);
});
