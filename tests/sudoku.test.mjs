import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUDOKU_CELLS,
  countSudokuSolutions,
  createSudokuPuzzle,
  generateSudokuSolution,
  getSudokuConflicts,
  isSudokuSolved,
  sudokuModeConfig,
  sudokuScore,
} from '../src/logic/sudoku.js';

function seededRng(seed = 123456) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('a generated sudoku solution is a complete valid grid', () => {
  const solution = generateSudokuSolution(seededRng(7));
  assert.equal(solution.length, SUDOKU_CELLS);
  assert.equal(getSudokuConflicts(solution).size, 0);
  assert.ok(solution.every((value) => value >= 1 && value <= 9));
  for (let r = 0; r < 9; r += 1) {
    assert.equal(new Set(solution.slice(r * 9, r * 9 + 9)).size, 9);
  }
});

test('a sudoku puzzle has the configured clue count and a unique solution', () => {
  const easy = createSudokuPuzzle('easy', seededRng(21));
  assert.equal(easy.clues, sudokuModeConfig('easy').clues);
  assert.equal(easy.puzzle.filter((value) => value !== 0).length, easy.clues);
  assert.equal(countSudokuSolutions(easy.puzzle, 2), 1);
  assert.equal(isSudokuSolved(easy.puzzle, easy.solution), false);
  assert.equal(isSudokuSolved(easy.solution, easy.solution), true);
  for (let i = 0; i < SUDOKU_CELLS; i += 1) {
    if (easy.puzzle[i]) assert.equal(easy.puzzle[i], easy.solution[i]);
  }
});

test('standard mode is harder than easy mode', () => {
  const easy = createSudokuPuzzle('easy', seededRng(31));
  const standard = createSudokuPuzzle('standard', seededRng(31));
  assert.ok(standard.clues < easy.clues);
  assert.equal(standard.mode, 'standard');
  assert.equal(countSudokuSolutions(standard.puzzle, 2), 1);
});

test('conflicts catch duplicate values in a row, column, or box', () => {
  const board = Array(SUDOKU_CELLS).fill(0);
  board[0] = 5;
  board[1] = 5;
  const rowConflicts = getSudokuConflicts(board);
  assert.ok(rowConflicts.has(0) && rowConflicts.has(1));
  const column = Array(SUDOKU_CELLS).fill(0);
  column[0] = 3;
  column[9] = 3;
  assert.ok(getSudokuConflicts(column).has(9));
  const box = Array(SUDOKU_CELLS).fill(0);
  box[0] = 7;
  box[10] = 7;
  assert.ok(getSudokuConflicts(box).has(10));
});

test('sudoku score rewards speed and penalizes mistakes and hints', () => {
  const fast = sudokuScore({ seconds: 60, mistakes: 0, hints: 0, mode: 'easy' });
  const slow = sudokuScore({ seconds: 240, mistakes: 0, hints: 0, mode: 'easy' });
  const penalized = sudokuScore({ seconds: 60, mistakes: 2, hints: 1, mode: 'easy' });
  assert.ok(fast > slow);
  assert.ok(fast > penalized);
  assert.ok(sudokuScore({ seconds: 99999, mistakes: 99, hints: 9 }) >= 100);
});
