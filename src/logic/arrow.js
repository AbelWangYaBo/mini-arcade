export const ARROW_DIRS = ['up', 'right', 'down', 'left'];
export const ARROW_DELTAS = {
  up: [-1, 0],
  right: [0, 1],
  down: [1, 0],
  left: [0, -1],
};

export const ARROW_LEVELS = {
  easy: [
    { size: 4, count: 6 },
    { size: 5, count: 8 },
    { size: 5, count: 10 },
    { size: 5, count: 12 },
    { size: 6, count: 14 },
    { size: 6, count: 16 },
    { size: 6, count: 18 },
    { size: 6, count: 20 },
  ],
  standard: [
    { size: 5, count: 10 },
    { size: 5, count: 12 },
    { size: 6, count: 15 },
    { size: 6, count: 18 },
    { size: 6, count: 22 },
    { size: 7, count: 24 },
    { size: 7, count: 28 },
    { size: 7, count: 30 },
  ],
};

export const ARROW_LEVEL_TOTAL = 999;

export function arrowLevelConfig(mode, levelIndex) {
  const levels = ARROW_LEVELS[mode] || ARROW_LEVELS.easy;
  const index = Math.max(0, Math.floor(levelIndex));
  if (index < levels.length) return levels[index];
  // Past the hand-tuned opening levels, keep generating larger and denser
  // boards up to a hard ceiling that the generator can still solve reliably.
  const last = levels[levels.length - 1];
  const extra = index - levels.length + 1;
  const size = Math.min(8, last.size + Math.floor(extra / 60));
  // Keep the board dense but still reliably solvable by the reverse-placement
  // generator (7x7 tops out at 40 arrows, 8x8 at 46 in repeated trials).
  const maxCount = Math.min(46, size * size - 9);
  const count = Math.min(maxCount, last.count + Math.floor(extra / 2));
  return { size, count };
}

export function arrowLevelTotal(mode) {
  return ARROW_LEVEL_TOTAL;
}

export function createEmptyArrowBoard(size) {
  return Array.from({ length: size }, () => Array(size).fill(null));
}

export function cloneArrowBoard(board) {
  return board.map((row) => [...row]);
}

export function countArrows(board) {
  let total = 0;
  for (const row of board) {
    for (const cell of row) if (cell) total += 1;
  }
  return total;
}

export function arrowPathClear(board, r, c, dir) {
  const [dr, dc] = ARROW_DELTAS[dir];
  let nr = r + dr;
  let nc = c + dc;
  while (nr >= 0 && nr < board.length && nc >= 0 && nc < board[nr].length) {
    if (board[nr][nc]) return false;
    nr += dr;
    nc += dc;
  }
  return true;
}

export function canRemoveArrow(board, r, c) {
  const dir = board[r]?.[c];
  return Boolean(dir) && arrowPathClear(board, r, c, dir);
}

export function arrowRemovableCells(board) {
  const cells = [];
  for (let r = 0; r < board.length; r += 1) {
    for (let c = 0; c < board[r].length; c += 1) {
      if (canRemoveArrow(board, r, c)) cells.push({ r, c });
    }
  }
  return cells;
}

export function removeArrow(board, r, c) {
  if (!canRemoveArrow(board, r, c)) {
    return { board: cloneArrowBoard(board), removed: false, dir: null };
  }
  const next = cloneArrowBoard(board);
  const dir = next[r][c];
  next[r][c] = null;
  return { board: next, removed: true, dir };
}

export function isArrowBoardCleared(board) {
  return countArrows(board) === 0;
}

function placementCandidates(board) {
  const candidates = [];
  for (let r = 0; r < board.length; r += 1) {
    for (let c = 0; c < board[r].length; c += 1) {
      if (board[r][c]) continue;
      for (const dir of ARROW_DIRS) {
        if (arrowPathClear(board, r, c, dir)) candidates.push({ r, c, dir });
      }
    }
  }
  return candidates;
}

/**
 * Build a solvable board in reverse removal order: every new arrow is placed
 * where its path to the edge is currently clear. Removing in reverse placement
 * order therefore always works.
 */
export function generateArrowBoard(size, count, rng = Math.random) {
  let best = null;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const board = createEmptyArrowBoard(size);
    let placed = 0;
    while (placed < count) {
      const candidates = placementCandidates(board);
      if (!candidates.length) break;
      const choice = candidates[Math.floor(rng() * candidates.length)];
      board[choice.r][choice.c] = choice.dir;
      placed += 1;
    }
    if (placed === count) {
      if (!best || countArrows(best) < count) best = board;
      if (arrowRemovableCells(board).length < count) return board;
    } else if (!best) {
      best = board;
    }
  }
  return best || createEmptyArrowBoard(size);
}

export function buildArrowLevel(mode, levelIndex, rng = Math.random) {
  const config = arrowLevelConfig(mode, levelIndex);
  const board = generateArrowBoard(config.size, config.count, rng);
  return { ...config, board, total: countArrows(board) };
}

export function solveArrowBoard(board) {
  let current = cloneArrowBoard(board);
  const order = [];
  let guard = 0;
  while (countArrows(current) > 0 && guard < 1000) {
    guard += 1;
    const removable = arrowRemovableCells(current);
    if (!removable.length) return { solved: false, order };
    const cell = removable[0];
    order.push({ ...cell, dir: current[cell.r][cell.c] });
    current = removeArrow(current, cell.r, cell.c).board;
  }
  return { solved: countArrows(current) === 0, order };
}
