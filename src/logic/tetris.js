export const TETRIS_WIDTH = 10;
export const TETRIS_HEIGHT = 18;
export const TETRIS_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export const TETRIS_SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

export const TETRIS_MODES = {
  easy: { name: '轻松', startLevel: 1, baseInterval: 0.95, minInterval: 0.14, linesPerLevel: 8 },
  standard: { name: '挑战', startLevel: 1, baseInterval: 0.7, minInterval: 0.09, linesPerLevel: 8 },
};

export function tetrisModeConfig(mode) {
  return TETRIS_MODES[mode] || TETRIS_MODES.easy;
}

export function tetrisDropInterval(mode, level) {
  const config = tetrisModeConfig(mode);
  return Math.max(config.minInterval, config.baseInterval - (Math.max(1, level) - 1) * 0.065);
}

export function createTetrisBoard() {
  return Array.from({ length: TETRIS_HEIGHT }, () => Array(TETRIS_WIDTH).fill(null));
}

export function createTetrisPiece(type) {
  return TETRIS_SHAPES[type].map((row) => [...row]);
}

export function createTetrisBag(rng = Math.random) {
  const bag = [...TETRIS_TYPES];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function drawTetrisType(state, rng) {
  if (!state.bag || !state.bag.length) state.bag = createTetrisBag(rng);
  return state.bag.shift();
}

function fillTetrisQueue(state, rng) {
  while (state.queue.length < 4) state.queue.push(drawTetrisType(state, rng));
}

export function collidesTetris(board, matrix, x, y) {
  for (let row = 0; row < matrix.length; row += 1) {
    for (let col = 0; col < matrix[row].length; col += 1) {
      if (!matrix[row][col]) continue;
      const boardX = x + col;
      const boardY = y + row;
      if (boardX < 0 || boardX >= TETRIS_WIDTH || boardY >= TETRIS_HEIGHT) return true;
      if (boardY >= 0 && board[boardY][boardX]) return true;
    }
  }
  return false;
}

export function rotateTetrisMatrix(matrix, direction = 1) {
  const size = matrix.length;
  const rotated = Array.from({ length: size }, () => Array(size).fill(0));
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (direction >= 0) rotated[col][size - 1 - row] = matrix[row][col];
      else rotated[size - 1 - col][row] = matrix[row][col];
    }
  }
  return rotated;
}

export function spawnTetrisActive(state, rng = Math.random) {
  fillTetrisQueue(state, rng);
  const type = state.queue.shift();
  fillTetrisQueue(state, rng);
  const matrix = createTetrisPiece(type);
  const x = Math.floor((TETRIS_WIDTH - matrix[0].length) / 2);
  const y = 0;
  if (collidesTetris(state.board, matrix, x, y)) {
    state.status = 'over';
    state.active = null;
    return null;
  }
  state.active = { type, matrix, x, y };
  state.dropTimer = 0;
  return state.active;
}

export function createTetrisState(mode = 'easy', rng = Math.random) {
  const config = tetrisModeConfig(mode);
  const state = {
    mode,
    board: createTetrisBoard(),
    active: null,
    queue: [],
    bag: [],
    score: 0,
    lines: 0,
    level: config.startLevel,
    combo: 0,
    pieces: 0,
    status: 'playing',
    dropTimer: 0,
    dropInterval: tetrisDropInterval(mode, config.startLevel),
  };
  fillTetrisQueue(state, rng);
  spawnTetrisActive(state, rng);
  return state;
}

export function moveTetris(state, dx) {
  if (!state.active || state.status !== 'playing') return false;
  const nextX = state.active.x + dx;
  if (collidesTetris(state.board, state.active.matrix, nextX, state.active.y)) return false;
  state.active.x = nextX;
  return true;
}

export function tryRotateTetris(state, direction = 1) {
  if (!state.active || state.status !== 'playing') return false;
  const rotated = rotateTetrisMatrix(state.active.matrix, direction);
  for (const offset of [0, -1, 1, -2, 2]) {
    if (!collidesTetris(state.board, rotated, state.active.x + offset, state.active.y)) {
      state.active.matrix = rotated;
      state.active.x += offset;
      return true;
    }
  }
  return false;
}

export function getTetrisGhostY(state) {
  if (!state.active) return null;
  let y = state.active.y;
  while (!collidesTetris(state.board, state.active.matrix, state.active.x, y + 1)) y += 1;
  return y;
}

function clearTetrisRows(state) {
  const kept = [];
  const clearedRows = [];
  for (let row = 0; row < state.board.length; row += 1) {
    if (state.board[row].every(Boolean)) clearedRows.push(row);
    else kept.push(state.board[row]);
  }
  while (kept.length < TETRIS_HEIGHT) kept.unshift(Array(TETRIS_WIDTH).fill(null));
  state.board = kept;
  return clearedRows;
}

export function lockTetrisActive(state, rng = Math.random) {
  if (!state.active || state.status !== 'playing') {
    return { locked: false, cleared: 0, clearedRows: [], gained: 0, gameOver: state.status === 'over' };
  }
  const { matrix, x, y, type } = state.active;
  for (let row = 0; row < matrix.length; row += 1) {
    for (let col = 0; col < matrix[row].length; col += 1) {
      if (!matrix[row][col]) continue;
      const boardY = y + row;
      if (boardY >= 0 && boardY < TETRIS_HEIGHT) state.board[boardY][x + col] = type;
    }
  }
  state.active = null;
  state.pieces += 1;
  const clearedRows = clearTetrisRows(state);
  const cleared = clearedRows.length;
  let gained = 0;
  let levelUp = false;
  if (cleared > 0) {
    const base = [0, 100, 300, 500, 800][cleared] || 0;
    state.combo += 1;
    gained = base * state.level + Math.max(0, state.combo - 1) * 50 * state.level;
    state.score += gained;
    state.lines += cleared;
    const nextLevel = 1 + Math.floor(state.lines / tetrisModeConfig(state.mode).linesPerLevel);
    if (nextLevel > state.level) {
      state.level = nextLevel;
      state.dropInterval = tetrisDropInterval(state.mode, state.level);
      levelUp = true;
    }
  } else {
    state.combo = 0;
  }
  state.dropTimer = 0;
  spawnTetrisActive(state, rng);
  return {
    locked: true,
    cleared,
    clearedRows,
    gained,
    gameOver: state.status === 'over',
    level: state.level,
    levelUp,
  };
}

export function stepTetrisDown(state, { soft = false } = {}) {
  if (!state.active || state.status !== 'playing') {
    return { locked: false, moved: false, cleared: 0, clearedRows: [], gained: 0, gameOver: state.status === 'over' };
  }
  if (!collidesTetris(state.board, state.active.matrix, state.active.x, state.active.y + 1)) {
    state.active.y += 1;
    if (soft) state.score += 1;
    return { locked: false, moved: true, cleared: 0, clearedRows: [], gained: soft ? 1 : 0, gameOver: false };
  }
  return lockTetrisActive(state);
}

export function hardDropTetris(state) {
  if (!state.active || state.status !== 'playing') {
    return { locked: false, dropped: 0, cleared: 0, clearedRows: [], gained: 0, gameOver: state.status === 'over' };
  }
  let dropped = 0;
  while (!collidesTetris(state.board, state.active.matrix, state.active.x, state.active.y + 1)) {
    state.active.y += 1;
    dropped += 1;
  }
  state.score += dropped * 2;
  const result = lockTetrisActive(state);
  return { ...result, dropped, gained: result.gained + dropped * 2 };
}

export function advanceTetrisTime(state, dt) {
  if (state.status !== 'playing') return false;
  state.dropTimer += Math.max(0, dt);
  if (state.dropTimer < state.dropInterval) return false;
  state.dropTimer = Math.max(0, state.dropTimer - state.dropInterval);
  return true;
}
