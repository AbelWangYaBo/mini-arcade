export const SUDOKU_SIZE = 9;
export const SUDOKU_CELLS = 81;

export const SUDOKU_MODES = {
  easy: { name: '轻松', clues: 42, hints: 4, base: 1500, timePenalty: 2, mistakePenalty: 80, hintPenalty: 100 },
  standard: { name: '挑战', clues: 32, hints: 2, base: 2200, timePenalty: 3, mistakePenalty: 100, hintPenalty: 160 },
};

export function sudokuModeConfig(mode) {
  return SUDOKU_MODES[mode] || SUDOKU_MODES.easy;
}

function shuffle(values, rng) {
  const list = [...values];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function rowOf(index) {
  return Math.floor(index / 9);
}

function colOf(index) {
  return index % 9;
}

function boxOf(index) {
  return Math.floor(rowOf(index) / 3) * 3 + Math.floor(colOf(index) / 3);
}

export function generateSudokuSolution(rng = Math.random) {
  const board = Array(SUDOKU_CELLS).fill(0);
  const rows = Array(9).fill(0);
  const cols = Array(9).fill(0);
  const boxes = Array(9).fill(0);

  function fill(index) {
    if (index === SUDOKU_CELLS) return true;
    const r = rowOf(index);
    const c = colOf(index);
    const b = boxOf(index);
    const used = rows[r] | cols[c] | boxes[b];
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
    for (const digit of digits) {
      const bit = 1 << (digit - 1);
      if (used & bit) continue;
      board[index] = digit;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      if (fill(index + 1)) return true;
      board[index] = 0;
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
    }
    return false;
  }

  fill(0);
  return board;
}

function countSolutions(board, limit = 2) {
  const work = board.slice();
  const rows = Array(9).fill(0);
  const cols = Array(9).fill(0);
  const boxes = Array(9).fill(0);
  for (let i = 0; i < SUDOKU_CELLS; i += 1) {
    const value = work[i];
    if (!value) continue;
    const bit = 1 << (value - 1);
    rows[rowOf(i)] |= bit;
    cols[colOf(i)] |= bit;
    boxes[boxOf(i)] |= bit;
  }
  let count = 0;

  function search() {
    if (count >= limit) return;
    let bestIndex = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < SUDOKU_CELLS; i += 1) {
      if (work[i]) continue;
      const r = rowOf(i);
      const c = colOf(i);
      const b = boxOf(i);
      const mask = ~(rows[r] | cols[c] | boxes[b]) & 0x1ff;
      let options = 0;
      let bits = mask;
      while (bits) {
        bits &= bits - 1;
        options += 1;
      }
      if (options === 0) return;
      if (options < bestCount) {
        bestCount = options;
        bestIndex = i;
        bestMask = mask;
        if (options === 1) break;
      }
    }
    if (bestIndex === -1) {
      count += 1;
      return;
    }
    const r = rowOf(bestIndex);
    const c = colOf(bestIndex);
    const b = boxOf(bestIndex);
    for (let digit = 1; digit <= 9; digit += 1) {
      const bit = 1 << (digit - 1);
      if (!(bestMask & bit)) continue;
      work[bestIndex] = digit;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      search();
      work[bestIndex] = 0;
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
      if (count >= limit) return;
    }
  }

  search();
  return count;
}

export function countSudokuSolutions(board, limit = 2) {
  return countSolutions(board, limit);
}

export function createSudokuPuzzle(mode = 'easy', rng = Math.random) {
  const config = sudokuModeConfig(mode);
  const solution = generateSudokuSolution(rng);
  const puzzle = solution.slice();
  let clues = SUDOKU_CELLS;
  const order = shuffle([...Array(SUDOKU_CELLS).keys()], rng);
  for (const index of order) {
    if (clues <= config.clues) break;
    const value = puzzle[index];
    puzzle[index] = 0;
    if (countSolutions(puzzle, 2) === 1) {
      clues -= 1;
    } else {
      puzzle[index] = value;
    }
  }
  return {
    mode: mode === 'standard' ? 'standard' : 'easy',
    puzzle,
    solution,
    clues,
    givens: puzzle.map((value) => value !== 0),
  };
}

export function getSudokuConflicts(board) {
  const conflicts = new Set();
  const groups = [];
  for (let r = 0; r < 9; r += 1) groups.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  for (let c = 0; c < 9; c += 1) groups.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  for (let br = 0; br < 3; br += 1) {
    for (let bc = 0; bc < 3; bc += 1) {
      const group = [];
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 3; c += 1) group.push((br * 3 + r) * 9 + bc * 3 + c);
      }
      groups.push(group);
    }
  }
  for (const group of groups) {
    const seen = new Map();
    for (const index of group) {
      const value = board[index];
      if (!value) continue;
      if (!seen.has(value)) seen.set(value, []);
      seen.get(value).push(index);
    }
    for (const indexes of seen.values()) {
      if (indexes.length > 1) indexes.forEach((index) => conflicts.add(index));
    }
  }
  return conflicts;
}

export function isSudokuSolved(board, solution) {
  if (!board || board.length !== SUDOKU_CELLS) return false;
  for (let i = 0; i < SUDOKU_CELLS; i += 1) {
    if (!board[i] || board[i] !== solution[i]) return false;
  }
  return true;
}

export function sudokuScore({ seconds = 0, mistakes = 0, hints = 0, mode = 'easy' } = {}) {
  const config = sudokuModeConfig(mode);
  const raw =
    config.base -
    Math.max(0, Math.round(seconds)) * config.timePenalty -
    Math.max(0, mistakes) * config.mistakePenalty -
    Math.max(0, hints) * config.hintPenalty;
  return Math.max(100, Math.round(raw));
}
