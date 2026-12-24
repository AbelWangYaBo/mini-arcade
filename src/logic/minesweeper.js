export const MINESWEEPER_MODES = {
  easy: { name: '轻松', rows: 9, cols: 9, mines: 10, base: 1200, winBonus: 600, timePenalty: 2 },
  standard: { name: '挑战', rows: 16, cols: 16, mines: 40, base: 2200, winBonus: 1100, timePenalty: 3 },
};

export function minesweeperModeConfig(mode) {
  return MINESWEEPER_MODES[mode] || MINESWEEPER_MODES.easy;
}

export function minesweeperNeighbors(rows, cols, index) {
  const row = Math.floor(index / cols);
  const col = index % cols;
  const result = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (!dr && !dc) continue;
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
      result.push(r * cols + c);
    }
  }
  return result;
}

function shuffle(values, rng) {
  const list = [...values];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function createMinesweeperBoard(mode = 'easy', rng = Math.random) {
  const config = minesweeperModeConfig(mode);
  const total = config.rows * config.cols;
  return {
    mode: mode === 'standard' ? 'standard' : 'easy',
    rows: config.rows,
    cols: config.cols,
    mineTotal: config.mines,
    cells: Array.from({ length: total }, (_, index) => ({
      index,
      mine: false,
      adjacent: 0,
      revealed: false,
      flagged: false,
    })),
    generated: false,
    firstClick: -1,
    revealedCount: 0,
    flags: 0,
    status: 'playing',
    exploded: -1,
    rng,
  };
}

function generateMines(board, safeIndex) {
  const rng = board.rng || Math.random;
  const total = board.rows * board.cols;
  const safe = new Set([safeIndex, ...minesweeperNeighbors(board.rows, board.cols, safeIndex)]);
  let pool = [];
  for (let i = 0; i < total; i += 1) if (!safe.has(i)) pool.push(i);
  if (pool.length < board.mineTotal) {
    pool = [];
    for (let i = 0; i < total; i += 1) if (i !== safeIndex) pool.push(i);
  }
  const chosen = shuffle(pool, rng).slice(0, board.mineTotal);
  for (const index of chosen) board.cells[index].mine = true;
  for (const cell of board.cells) {
    cell.adjacent = minesweeperNeighbors(board.rows, board.cols, cell.index).filter(
      (index) => board.cells[index].mine,
    ).length;
  }
  board.generated = true;
  board.firstClick = safeIndex;
}

export function revealMinesweeperCell(board, index) {
  if (board.status !== 'playing') return { changed: false, status: board.status };
  const total = board.rows * board.cols;
  if (index < 0 || index >= total) return { changed: false, status: board.status };
  const cell = board.cells[index];
  if (cell.flagged || cell.revealed) return { changed: false, status: board.status };
  if (!board.generated) generateMines(board, index);

  if (cell.mine) {
    cell.revealed = true;
    board.exploded = index;
    board.status = 'lost';
    for (const item of board.cells) if (item.mine) item.revealed = true;
    return { changed: true, exploded: true, status: 'lost' };
  }

  const stack = [index];
  let newlyRevealed = 0;
  while (stack.length) {
    const current = stack.pop();
    const item = board.cells[current];
    if (item.revealed || item.flagged || item.mine) continue;
    item.revealed = true;
    newlyRevealed += 1;
    board.revealedCount += 1;
    if (item.adjacent === 0) {
      for (const next of minesweeperNeighbors(board.rows, board.cols, current)) {
        const neighbor = board.cells[next];
        if (!neighbor.revealed && !neighbor.flagged && !neighbor.mine) stack.push(next);
      }
    }
  }
  if (board.revealedCount === total - board.mineTotal) {
    board.status = 'won';
    return { changed: true, won: true, status: 'won', revealed: newlyRevealed };
  }
  return { changed: true, won: false, status: 'playing', revealed: newlyRevealed };
}

export function toggleMinesweeperFlag(board, index) {
  if (board.status !== 'playing') return { changed: false, status: board.status };
  if (index < 0 || index >= board.rows * board.cols) return { changed: false, status: board.status };
  const cell = board.cells[index];
  if (cell.revealed) return { changed: false, status: board.status };
  cell.flagged = !cell.flagged;
  board.flags += cell.flagged ? 1 : -1;
  return { changed: true, flagged: cell.flagged, status: board.status };
}

export function chordMinesweeperCell(board, index) {
  if (board.status !== 'playing') return { changed: false, status: board.status };
  const cell = board.cells[index];
  if (!cell || !cell.revealed || cell.adjacent <= 0) return { changed: false, status: board.status };
  const neighbors = minesweeperNeighbors(board.rows, board.cols, index);
  const flagCount = neighbors.filter((next) => board.cells[next].flagged).length;
  if (flagCount !== cell.adjacent) return { changed: false, status: board.status };
  let changed = false;
  let status = board.status;
  for (const next of neighbors) {
    const neighbor = board.cells[next];
    if (neighbor.flagged || neighbor.revealed) continue;
    const result = revealMinesweeperCell(board, next);
    changed = changed || result.changed;
    status = result.status;
    if (status === 'lost') break;
  }
  return { changed, status };
}

export function remainingMinesweeperMines(board) {
  return Math.max(0, board.mineTotal - board.flags);
}

export function minesweeperScore({ seconds = 0, mode = 'easy', won = false } = {}) {
  const config = minesweeperModeConfig(mode);
  const raw = config.base + (won ? config.winBonus : 0) - Math.max(0, Math.round(seconds)) * config.timePenalty;
  return Math.max(100, Math.round(raw));
}
