import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chordMinesweeperCell,
  createMinesweeperBoard,
  minesweeperBoardSolvable,
  minesweeperModeConfig,
  minesweeperScore,
  remainingMinesweeperMines,
  revealMinesweeperCell,
  toggleMinesweeperFlag,
} from '../src/logic/minesweeper.js';

function seededRng(seed = 654321) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('minesweeper boards match the selected mode and generate mines after the first click', () => {
  const board = createMinesweeperBoard('standard', seededRng(7));
  assert.equal(board.rows, 16);
  assert.equal(board.cols, 16);
  assert.equal(board.mineTotal, minesweeperModeConfig('standard').mines);
  assert.equal(board.generated, false);
  const result = revealMinesweeperCell(board, 0);
  assert.equal(result.changed, true);
  assert.equal(board.generated, true);
  assert.equal(board.cells.filter((cell) => cell.mine).length, board.mineTotal);
  assert.equal(board.cells[0].mine, false);
  assert.equal(board.cells[0].adjacent, 0);
  assert.equal(board.cells[0].revealed, true);
});

test('the first click is always safe and opens a zero region', () => {
  for (let seed = 1; seed <= 8; seed += 1) {
    const board = createMinesweeperBoard('easy', seededRng(seed));
    revealMinesweeperCell(board, 40);
    assert.equal(board.cells[40].mine, false);
    assert.equal(board.cells[40].adjacent, 0);
    assert.ok(board.revealedCount >= 9);
  }
});

test('flags count down remaining mines and cannot be placed on revealed cells', () => {
  const board = createMinesweeperBoard('easy', seededRng(11));
  revealMinesweeperCell(board, 0);
  const hidden = board.cells.find((cell) => !cell.revealed && !cell.mine);
  assert.ok(hidden);
  const flagged = toggleMinesweeperFlag(board, hidden.index);
  assert.equal(flagged.flagged, true);
  assert.equal(remainingMinesweeperMines(board), board.mineTotal - 1);
  toggleMinesweeperFlag(board, hidden.index);
  assert.equal(remainingMinesweeperMines(board), board.mineTotal);
  const revealed = board.cells.find((cell) => cell.revealed);
  assert.equal(toggleMinesweeperFlag(board, revealed.index).changed, false);
});

test('revealing a mine loses and reveals all mines', () => {
  const board = createMinesweeperBoard('easy', seededRng(21));
  revealMinesweeperCell(board, 0);
  const mine = board.cells.find((cell) => cell.mine);
  const result = revealMinesweeperCell(board, mine.index);
  assert.equal(result.exploded, true);
  assert.equal(board.status, 'lost');
  assert.equal(board.exploded, mine.index);
  assert.ok(board.cells.filter((cell) => cell.mine).every((cell) => cell.revealed));
});

test('revealing every safe cell wins and leaves mines hidden', () => {
  const board = createMinesweeperBoard('easy', seededRng(31));
  revealMinesweeperCell(board, 0);
  for (const cell of board.cells) {
    if (!cell.mine && !cell.revealed) revealMinesweeperCell(board, cell.index);
  }
  assert.equal(board.status, 'won');
  assert.equal(board.revealedCount, board.rows * board.cols - board.mineTotal);
  assert.ok(board.cells.filter((cell) => cell.mine).every((cell) => !cell.revealed));
});

test('chording opens neighbors when flags match the adjacent number', () => {
  const board = createMinesweeperBoard('easy', seededRng(41));
  revealMinesweeperCell(board, 0);
  const target = board.cells.find(
    (cell) => cell.revealed && cell.adjacent > 0 && cell.adjacent <= 2,
  );
  assert.ok(target);
  const neighbors = [];
  const row = Math.floor(target.index / board.cols);
  const col = target.index % board.cols;
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (!dr && !dc) continue;
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) continue;
      neighbors.push(r * board.cols + c);
    }
  }
  const mines = neighbors.filter((index) => board.cells[index].mine);
  for (const index of mines) toggleMinesweeperFlag(board, index);
  const result = chordMinesweeperCell(board, target.index);
  assert.equal(result.changed, true);
  assert.ok(board.cells.filter((cell) => !cell.mine && neighbors.includes(cell.index)).every((cell) => cell.revealed));
});

test('minesweeper score rewards winning and faster clear', () => {
  const fastWin = minesweeperScore({ seconds: 40, mode: 'easy', won: true });
  const slowWin = minesweeperScore({ seconds: 160, mode: 'easy', won: true });
  const loss = minesweeperScore({ seconds: 40, mode: 'easy', won: false });
  assert.ok(fastWin > slowWin);
  assert.ok(fastWin > loss);
  assert.ok(minesweeperScore({ seconds: 99999, mode: 'standard', won: false }) >= 100);
});

test('generated minesweeper boards are no-guess solvable after the first click', () => {
  for (const mode of ['easy', 'standard']) {
    for (let seed = 1; seed <= 5; seed += 1) {
      const board = createMinesweeperBoard(mode, seededRng(seed));
      revealMinesweeperCell(board, mode === 'easy' ? 40 : 80);
      assert.equal(board.noGuess, true);
      assert.equal(minesweeperBoardSolvable(board, board.firstClick), true);
    }
  }
});
