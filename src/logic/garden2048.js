export const GARDEN_SIZE = 4;
export const GARDEN_TARGET = 2048;
export const GARDEN_DIRECTIONS = ['left', 'right', 'up', 'down'];
export const GARDEN_MODES = {
  easy: { undos: 3, target: GARDEN_TARGET },
  standard: { undos: 0, target: GARDEN_TARGET },
};

export function emptyGardenBoard(size = GARDEN_SIZE) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

export function cloneGardenBoard(board) {
  return board.map((row) => [...row]);
}

export function gardenEmptyCells(board) {
  const cells = [];
  for (let r = 0; r < board.length; r += 1) {
    for (let c = 0; c < board[r].length; c += 1) {
      if (board[r][c] === 0) cells.push({ r, c });
    }
  }
  return cells;
}

export function addGardenTile(board, rng = Math.random) {
  const empty = gardenEmptyCells(board);
  if (!empty.length) return { board: cloneGardenBoard(board), index: null, value: 0 };
  const cell = empty[Math.floor(rng() * empty.length)];
  const value = rng() < 0.9 ? 2 : 4;
  const next = cloneGardenBoard(board);
  next[cell.r][cell.c] = value;
  return { board: next, index: cell.r * board.length + cell.c, value };
}

export function slideGardenLine(line) {
  const compact = line.filter((value) => value !== 0);
  const output = [];
  let gained = 0;
  for (let i = 0; i < compact.length; i += 1) {
    if (compact[i] === compact[i + 1]) {
      const merged = compact[i] * 2;
      output.push(merged);
      gained += merged;
      i += 1;
    } else {
      output.push(compact[i]);
    }
  }
  while (output.length < line.length) output.push(0);
  const moved = output.some((value, index) => value !== line[index]);
  return { line: output, gained, moved };
}

function transformLine(board, direction, index) {
  const size = board.length;
  if (direction === 'left') return board[index];
  if (direction === 'right') return [...board[index]].reverse();
  if (direction === 'up') return board.map((row) => row[index]);
  return board.map((row) => row[index]).reverse();
}

function writeLine(board, direction, index, line) {
  const size = board.length;
  if (direction === 'left') {
    board[index] = line;
  } else if (direction === 'right') {
    board[index] = [...line].reverse();
  } else if (direction === 'up') {
    for (let r = 0; r < size; r += 1) board[r][index] = line[r];
  } else {
    for (let r = 0; r < size; r += 1) board[size - 1 - r][index] = line[r];
  }
}

export function moveGardenBoard(board, direction) {
  if (!GARDEN_DIRECTIONS.includes(direction)) {
    return { board: cloneGardenBoard(board), gained: 0, moved: false };
  }
  const next = cloneGardenBoard(board);
  const size = board.length;
  let gained = 0;
  let moved = false;
  for (let index = 0; index < size; index += 1) {
    const line = transformLine(board, direction, index);
    const result = slideGardenLine(line);
    writeLine(next, direction, index, result.line);
    gained += result.gained;
    moved = moved || result.moved;
  }
  return { board: next, gained, moved };
}

export function canGardenMove(board) {
  const size = board.length;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (board[r][c] === 0) return true;
      if (c + 1 < size && board[r][c] === board[r][c + 1]) return true;
      if (r + 1 < size && board[r][c] === board[r + 1][c]) return true;
    }
  }
  return false;
}

export function maxGardenTile(board) {
  return board.reduce((max, row) => Math.max(max, ...row), 0);
}

export function hasGardenWon(board, target = GARDEN_TARGET) {
  return maxGardenTile(board) >= target;
}

export function createGardenBoard(rng = Math.random, size = GARDEN_SIZE) {
  let board = emptyGardenBoard(size);
  board = addGardenTile(board, rng).board;
  board = addGardenTile(board, rng).board;
  return board;
}
