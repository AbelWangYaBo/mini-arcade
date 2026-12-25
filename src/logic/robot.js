/**
 * 机器人棋阵 — 7 列 × 6 行四子棋（玩家先手 vs 三档机器人）
 *
 * 设计约定
 * - 棋盘 board[row][col]：row 0 是最高一行，row 5 是最底一行；棋子总是落到该列最下面的空位。
 * - 玩家 = 1，机器人 = 2；玩家先手，双方交替落子。
 * - 过载列（故障）：每落 4 手（plies 为 4、8、12…）时，随机挑一列过载 2 手：
 *   接下来 2 手双方都不能往该列落子，倒计时结束自动恢复。为了公平：
 *     · 只挑非满列；
 *     · 不挑「任一方落子就立刻四连」的列；
 *     · 过载后剩余可落子格必须还够下 2 手（不会把最后一条路堵死）；
 *     · 找不到合适列时本次不触发（系统稳定）。
 * - 三档机器人：小机灵（随机为主，偶尔失误）、稳当当（先赢先堵 + 2 层启发式）、
 *   天算（minimax + alpha-beta，默认 5 层）。三者都只能落在合法列上（尊重过载）。
 * - 所有随机性都通过传入的 rng（默认 Math.random）产生；每日挑战 / QA seed 由
 *   main.js 替换 Math.random 实现同种子复现。
 */

export const ROBOT_COLS = 7;
export const ROBOT_ROWS = 6;
export const ROBOT_CONNECT = 4;
export const ROBOT_CELLS = ROBOT_COLS * ROBOT_ROWS;
export const ROBOT_MAX_ROUNDS = 999;
export const ROBOT_PLAYER = 1;
export const ROBOT_BOT = 2;
export const ROBOT_EMPTY = 0;
export const ROBOT_CENTER_COL = 3;

/** 每落多少手触发一次过载窗口。 */
export const ROBOT_FAULT_EVERY = 4;
/** 一次过载持续多少手。 */
export const ROBOT_FAULT_PLIES = 2;

/** 天算的默认搜索深度（从机器人这一步算起，共向前推演 5 手）。 */
export const ROBOT_HARD_DEPTH = 5;

/** 稳当当 / 军师提示使用的局面评估参数。 */
export const ROBOT_EVAL = {
  mine: [0, 1, 10, 80, 100000],
  theirs: [0, 1, 12, 100, 100000],
  center: [0, 1, 2, 4, 2, 1, 0],
  opponentWinPenalty: 50000,
};

/** 小机灵的行为概率：偶尔抓住胜机 / 偶尔记得堵人 / 偶尔往中间靠。 */
export const ROBOT_EASY = {
  winChance: 0.68,
  blockChance: 0.55,
  centerChance: 0.35,
};

export const ROBOT_DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];

export const ROBOT_DIFFICULTIES = {
  easy: {
    id: 'easy',
    name: '小机灵',
    tag: '随性',
    multiplier: 1,
    accent: '#ffd166',
    short: '随机落子，偶尔犯迷糊',
    description:
      '大部分时候凭心情乱点一列，偶尔才想起要赢棋或堵你。想轻松拿下第一阵，找它准没错。',
    thinkMs: 420,
    thinkLine: '正在乱翻零件',
  },
  medium: {
    id: 'medium',
    name: '稳当当',
    tag: '稳准',
    multiplier: 1.5,
    accent: '#7fd6ff',
    short: '先赢先堵，落子偏爱中路',
    description:
      '能赢就赢、该堵就堵，还会评估每一列留下的局面。不会犯低级错误，但只看得到眼前一两步。',
    thinkMs: 520,
    thinkLine: '正在衡量局势',
  },
  hard: {
    id: 'hard',
    name: '天算',
    tag: '深算',
    multiplier: 2,
    accent: '#ff9b84',
    short: '五手推演，杀棋绝不漏算',
    description:
      '用 minimax + alpha-beta 向后推演 5 手，能算出的杀棋绝不会漏。想赢它，得比它多看一步。',
    thinkMs: 640,
    thinkLine: '正在推演棋路',
  },
};

export const ROBOT_ROUND_BASE = 100;
export const ROBOT_ROUND_STEP = 10;
export const ROBOT_SPEED_BASE = 12;
export const ROBOT_SPEED_STEP = 5;

const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/** 中心优先的列顺序：3, 2, 4, 1, 5, 0, 6。 */
const CENTER_OUT = [3, 2, 4, 1, 5, 0, 6];

const WIN_SCORE = 1000000;

// 所有可能的四格窗口（横 / 竖 / 两条斜线），共 69 个。
const ROBOT_WINDOWS = (() => {
  const windows = [];
  for (let r = 0; r < ROBOT_ROWS; r += 1) {
    for (let c = 0; c < ROBOT_COLS; c += 1) {
      for (const [dr, dc] of DIRECTIONS) {
        const endR = r + dr * (ROBOT_CONNECT - 1);
        const endC = c + dc * (ROBOT_CONNECT - 1);
        if (endR < 0 || endR >= ROBOT_ROWS || endC < 0 || endC >= ROBOT_COLS) continue;
        const cells = [];
        for (let k = 0; k < ROBOT_CONNECT; k += 1) cells.push([r + dr * k, c + dc * k]);
        windows.push(cells);
      }
    }
  }
  return windows;
})();

function inBounds(row, col) {
  return row >= 0 && row < ROBOT_ROWS && col >= 0 && col < ROBOT_COLS;
}

function clampRound(round) {
  const value = Math.floor(Number(round));
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(ROBOT_MAX_ROUNDS, value));
}

function normalizeDifficulty(difficulty) {
  return ROBOT_DIFFICULTIES[difficulty] ? difficulty : 'medium';
}

/** 难度倍率更低的那个（用于「本阵按最低难度结算」）。 */
function lowerDifficulty(a, b) {
  const first = ROBOT_DIFFICULTIES[normalizeDifficulty(a)];
  const second = ROBOT_DIFFICULTIES[normalizeDifficulty(b)];
  return first.multiplier <= second.multiplier ? first.id : second.id;
}

export function emptyRobotBoard() {
  return Array.from({ length: ROBOT_ROWS }, () => new Array(ROBOT_COLS).fill(ROBOT_EMPTY));
}

export function cloneRobotBoard(board) {
  return board.map((row) => row.slice());
}

export function countRobotDiscs(board, player = ROBOT_PLAYER) {
  let count = 0;
  for (let r = 0; r < ROBOT_ROWS; r += 1) {
    for (let c = 0; c < ROBOT_COLS; c += 1) {
      if (board[r][c] === player) count += 1;
    }
  }
  return count;
}

export function robotPlayerDrops(board) {
  return countRobotDiscs(board, ROBOT_PLAYER);
}

/** 某列最下面空位的行号；列满或列号非法时返回 -1。 */
export function robotDropRow(board, col) {
  if (!Number.isInteger(col) || col < 0 || col >= ROBOT_COLS) return -1;
  for (let r = ROBOT_ROWS - 1; r >= 0; r -= 1) {
    if (board[r][col] === ROBOT_EMPTY) return r;
  }
  return -1;
}

/**
 * 经过 (row, col) 的四连（可能多于 4 枚）；没有则返回 null。
 * 返回的是格子坐标数组 [[r, c], ...]，用于高亮获胜棋子。
 */
export function robotLineThrough(board, row, col) {
  if (!inBounds(row, col)) return null;
  const player = board[row][col];
  if (!player) return null;
  for (const [dr, dc] of DIRECTIONS) {
    const cells = [[row, col]];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (inBounds(r, c) && board[r][c] === player) {
        if (sign === 1) cells.push([r, c]);
        else cells.unshift([r, c]);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (cells.length >= ROBOT_CONNECT) return cells;
  }
  return null;
}

/** 全盘扫描第一个四连；没有则返回 null。 */
export function findRobotWinner(board) {
  for (let r = 0; r < ROBOT_ROWS; r += 1) {
    for (let c = 0; c < ROBOT_COLS; c += 1) {
      const player = board[r][c];
      if (!player) continue;
      for (const [dr, dc] of DIRECTIONS) {
        const cells = [];
        let matched = true;
        for (let k = 0; k < ROBOT_CONNECT; k += 1) {
          const rr = r + dr * k;
          const cc = c + dc * k;
          if (!inBounds(rr, cc) || board[rr][cc] !== player) {
            matched = false;
            break;
          }
          cells.push([rr, cc]);
        }
        if (matched) return { player, cells };
      }
    }
  }
  return null;
}

/** 如果 player 现在落子到 col，是否会立刻四连（列满返回 false）。 */
export function wouldRobotWin(board, col, player) {
  if (!Number.isInteger(col) || col < 0 || col >= ROBOT_COLS) return false;
  const row = robotDropRow(board, col);
  if (row < 0) return false;
  for (const [dr, dc] of DIRECTIONS) {
    let count = 1;
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (inBounds(r, c) && board[r][c] === player) {
        count += 1;
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (count >= ROBOT_CONNECT) return true;
  }
  return false;
}

/** 当前立刻能赢的列（不考虑到过载，调用方自行过滤）。 */
export function winningRobotColumns(board, player) {
  const columns = [];
  for (let c = 0; c < ROBOT_COLS; c += 1) {
    if (wouldRobotWin(board, c, player)) columns.push(c);
  }
  return columns;
}

/**
 * 创建一个回合状态。正式游戏只需要 { round, difficulty }；
 * 测试 / QA 可以直接传入 board / turn / plies / fault 摆出任意局面。
 */
export function createRobotRound({
  round = 1,
  difficulty = 'medium',
  board = null,
  turn = null,
  plies = null,
  fault = null,
  floorDifficulty = null,
} = {}) {
  const nextBoard = board ? cloneRobotBoard(board) : emptyRobotBoard();
  const filled = ROBOT_CELLS - nextBoard.reduce((sum, row) => sum + row.filter((v) => v === 0).length, 0);
  const nextPlies = Number.isInteger(plies) ? plies : filled;
  const nextDifficulty = normalizeDifficulty(difficulty);

  let status = 'playing';
  let winner = 0;
  let winLine = null;
  const win = findRobotWinner(nextBoard);
  if (win) {
    winner = win.player;
    winLine = win.cells;
    status = winner === ROBOT_PLAYER ? 'won' : 'lost';
  } else if (nextPlies >= ROBOT_CELLS || filled >= ROBOT_CELLS) {
    status = 'draw';
  }

  let nextFault = null;
  if (
    fault &&
    Number.isInteger(fault.column) &&
    fault.column >= 0 &&
    fault.column < ROBOT_COLS &&
    Number.isInteger(fault.pliesLeft) &&
    fault.pliesLeft > 0
  ) {
    nextFault = { column: fault.column, pliesLeft: Math.min(ROBOT_FAULT_PLIES, fault.pliesLeft) };
  }

  return {
    board: nextBoard,
    turn: turn === ROBOT_BOT ? ROBOT_BOT : turn === ROBOT_PLAYER ? ROBOT_PLAYER : nextPlies % 2 === 0 ? ROBOT_PLAYER : ROBOT_BOT,
    plies: nextPlies,
    round: clampRound(round),
    difficulty: nextDifficulty,
    floorDifficulty: normalizeDifficulty(floorDifficulty || nextDifficulty),
    fault: nextFault,
    status,
    winner,
    winLine,
    lastMove: null,
  };
}

/** 当前可以落子的列（非满、且不在过载中）；仅在进行中返回。 */
export function legalRobotColumns(state) {
  if (!state || state.status !== 'playing') return [];
  const columns = [];
  for (let c = 0; c < ROBOT_COLS; c += 1) {
    if (robotDropRow(state.board, c) < 0) continue;
    if (state.fault && state.fault.column === c) continue;
    columns.push(c);
  }
  return columns;
}

export function canRobotDrop(state, col) {
  if (!state || state.status !== 'playing') return false;
  if (!Number.isInteger(col) || col < 0 || col >= ROBOT_COLS) return false;
  if (robotDropRow(state.board, col) < 0) return false;
  if (state.fault && state.fault.column === col) return false;
  return true;
}

/** 过载列候选：非满、不会立刻帮任何一方赢、且过载期间仍有足够格子可下。 */
export function robotFaultEligibleColumns(board) {
  const nonFull = [];
  const empties = new Array(ROBOT_COLS).fill(0);
  for (let c = 0; c < ROBOT_COLS; c += 1) {
    let count = 0;
    for (let r = 0; r < ROBOT_ROWS; r += 1) {
      if (board[r][c] === ROBOT_EMPTY) count += 1;
    }
    empties[c] = count;
    if (count > 0) nonFull.push(c);
  }
  if (nonFull.length < 2) return [];
  const eligible = [];
  for (const c of nonFull) {
    let outside = 0;
    for (const other of nonFull) {
      if (other !== c) outside += empties[other];
    }
    if (outside < ROBOT_FAULT_PLIES) continue;
    if (wouldRobotWin(board, c, ROBOT_PLAYER)) continue;
    if (wouldRobotWin(board, c, ROBOT_BOT)) continue;
    eligible.push(c);
  }
  return eligible;
}

/** 随机挑一列过载；没有合适列时返回 -1。 */
export function chooseRobotFaultColumn(board, rng = Math.random) {
  const eligible = robotFaultEligibleColumns(board);
  if (!eligible.length) return -1;
  const roll = Number(rng());
  const safe = Number.isFinite(roll) ? roll : 0;
  const index = Math.min(eligible.length - 1, Math.max(0, Math.floor(safe * eligible.length)));
  return eligible[index];
}

/**
 * 落子（玩家或机器人由 state.turn 决定）。纯函数：不修改传入的 state。
 * 返回 { ok, state, reason? }；reason ∈ over / invalid / fault / full。
 */
export function dropRobotDisc(state, col, rng = Math.random) {
  if (!state || state.status !== 'playing') return { ok: false, reason: 'over', state };
  const column = Number(col);
  if (!Number.isInteger(column) || column < 0 || column >= ROBOT_COLS) {
    return { ok: false, reason: 'invalid', state };
  }
  if (state.fault && state.fault.column === column) {
    return { ok: false, reason: 'fault', state };
  }
  const row = robotDropRow(state.board, column);
  if (row < 0) return { ok: false, reason: 'full', state };

  const player = state.turn === ROBOT_BOT ? ROBOT_BOT : ROBOT_PLAYER;
  const board = cloneRobotBoard(state.board);
  board[row][column] = player;
  const plies = state.plies + 1;

  let status = 'playing';
  let winner = 0;
  let winLine = null;
  const line = robotLineThrough(board, row, column);
  if (line) {
    winner = player;
    winLine = line;
    status = player === ROBOT_PLAYER ? 'won' : 'lost';
  } else if (plies >= ROBOT_CELLS) {
    status = 'draw';
  }

  let fault = state.fault ? { column: state.fault.column, pliesLeft: state.fault.pliesLeft - 1 } : null;
  if (fault && fault.pliesLeft <= 0) fault = null;
  if (status !== 'playing') {
    fault = null;
  } else if (!fault && plies % ROBOT_FAULT_EVERY === 0) {
    const faultColumn = chooseRobotFaultColumn(board, rng);
    if (faultColumn >= 0) fault = { column: faultColumn, pliesLeft: ROBOT_FAULT_PLIES };
  }

  // 安全网：万一过载列成了唯一能落子的列（正常选列不会发生），立即解除过载。
  if (status === 'playing' && fault) {
    let hasMove = false;
    for (let c = 0; c < ROBOT_COLS; c += 1) {
      if (c !== fault.column && robotDropRow(board, c) >= 0) {
        hasMove = true;
        break;
      }
    }
    if (!hasMove) fault = null;
  }

  const next = {
    ...state,
    board,
    plies,
    turn: status === 'playing' ? (player === ROBOT_PLAYER ? ROBOT_BOT : ROBOT_PLAYER) : player,
    status,
    winner,
    winLine,
    fault,
    lastMove: { player, column, row, ply: plies },
  };
  return { ok: true, state: next, row, player };
}

/**
 * 切换机器人难度。本阵倍率按「本阵用过的最低难度」结算：
 * - 机器人还没落过子：换成什么，本阵就按什么结算；
 * - 机器人已经落过子：只能往下调（换更简单的机器人会降低本阵倍率，换更难的不会提高）。
 */
export function applyRobotDifficulty(state, difficulty) {
  if (!ROBOT_DIFFICULTIES[difficulty]) return state;
  const next = normalizeDifficulty(difficulty);
  if (!state) return state;
  if (next === state.difficulty && next === state.floorDifficulty) return state;
  const botMoved = state.board.some((row) => row.includes(ROBOT_BOT));
  const floor = botMoved ? lowerDifficulty(state.floorDifficulty, next) : next;
  return { ...state, difficulty: next, floorDifficulty: floor };
}

/** 评估一个局面（从 me 的视角，正数对 me 有利）。 */
export function evaluateRobotBoard(board, me = ROBOT_BOT) {
  const opp = me === ROBOT_BOT ? ROBOT_PLAYER : ROBOT_BOT;
  let score = 0;
  for (const cells of ROBOT_WINDOWS) {
    let mine = 0;
    let theirs = 0;
    for (const [r, c] of cells) {
      const value = board[r][c];
      if (value === me) mine += 1;
      else if (value === opp) theirs += 1;
    }
    score += ROBOT_EVAL.mine[mine] - ROBOT_EVAL.theirs[theirs];
  }
  for (let r = 0; r < ROBOT_ROWS; r += 1) {
    for (let c = 0; c < ROBOT_COLS; c += 1) {
      const value = board[r][c];
      if (value === me) score += ROBOT_EVAL.center[c];
      else if (value === opp) score -= ROBOT_EVAL.center[c];
    }
  }
  return score;
}

function centerOrder(columns) {
  return [...columns].sort((a, b) => Math.abs(a - ROBOT_CENTER_COL) - Math.abs(b - ROBOT_CENTER_COL) || a - b);
}

function centerMost(columns) {
  return centerOrder(columns)[0];
}

function pickRandom(list, rng) {
  const roll = Number(rng());
  const safe = Number.isFinite(roll) ? roll : 0;
  const index = Math.min(list.length - 1, Math.max(0, Math.floor(safe * list.length)));
  return list[index];
}

function simulateDrop(board, col, player) {
  const row = robotDropRow(board, col);
  const next = cloneRobotBoard(board);
  if (row >= 0) next[row][col] = player;
  return { board: next, row };
}

// ---------------------------------------------------------------------------
// 小机灵：随机为主，偶尔抓住胜机 / 记得堵人 / 往中间靠
// ---------------------------------------------------------------------------

export function chooseEasyRobotMove(state, rng = Math.random) {
  const legal = legalRobotColumns(state);
  if (!legal.length) return -1;
  if (legal.length === 1) return legal[0];
  const board = state.board;

  const wins = winningRobotColumns(board, ROBOT_BOT).filter((c) => legal.includes(c));
  if (wins.length && rng() < ROBOT_EASY.winChance) return pickRandom(wins, rng);

  const blocks = winningRobotColumns(board, ROBOT_PLAYER).filter((c) => legal.includes(c));
  if (blocks.length && rng() < ROBOT_EASY.blockChance) return pickRandom(blocks, rng);

  if (rng() < ROBOT_EASY.centerChance) return centerMost(legal);
  return pickRandom(legal, rng);
}

// ---------------------------------------------------------------------------
// 稳当当（以及轻松模式的军师提示）：先赢、再堵、再按 2 层启发式选列
// ---------------------------------------------------------------------------

function chooseHeuristicMove(state, me) {
  const opp = me === ROBOT_BOT ? ROBOT_PLAYER : ROBOT_BOT;
  const legal = legalRobotColumns(state);
  if (!legal.length) return -1;
  if (legal.length === 1) return legal[0];
  const board = state.board;

  const wins = winningRobotColumns(board, me).filter((c) => legal.includes(c));
  if (wins.length) return centerMost(wins);

  const blocks = winningRobotColumns(board, opp).filter((c) => legal.includes(c));
  if (blocks.length) {
    let best = blocks[0];
    let bestScore = -Infinity;
    for (const c of centerOrder(blocks)) {
      const next = simulateDrop(board, c, me).board;
      const score = evaluateRobotBoard(next, me);
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  let best = legal[0];
  let bestScore = -Infinity;
  for (const c of centerOrder(legal)) {
    const next = simulateDrop(board, c, me).board;
    let score = evaluateRobotBoard(next, me);
    // 这一步如果让对手下一手立刻能赢，基本不能走。
    if (winningRobotColumns(next, opp).length) score -= ROBOT_EVAL.opponentWinPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

export function chooseMediumRobotMove(state) {
  return chooseHeuristicMove(state, ROBOT_BOT);
}

/** 轻松模式的「军师提示」：用同一套 2 层启发式帮玩家挑一列。 */
export function suggestRobotPlayerMove(state) {
  return chooseHeuristicMove(state, ROBOT_PLAYER);
}

// ---------------------------------------------------------------------------
// 天算：minimax + alpha-beta（默认 5 层；尊重当前过载窗口）
// ---------------------------------------------------------------------------

function searchRobotMove(board, toMove, depth, alpha, beta, pliesFromRoot, blockedColumn, blockedForPlies) {
  const legal = [];
  for (const c of CENTER_OUT) {
    if (robotDropRow(board, c) < 0) continue;
    if (c === blockedColumn && pliesFromRoot < blockedForPlies) continue;
    legal.push(c);
  }
  if (!legal.length) return 0;

  if (depth <= 0) {
    // 叶子上先看一步战术：轮到谁、谁就能立刻赢的话，静态评估会低估。
    const wins = winningRobotColumns(board, toMove).filter((c) => legal.includes(c));
    if (wins.length) {
      return toMove === ROBOT_BOT ? WIN_SCORE - pliesFromRoot : -WIN_SCORE + pliesFromRoot;
    }
    return evaluateRobotBoard(board, ROBOT_BOT);
  }

  if (toMove === ROBOT_BOT) {
    let best = -Infinity;
    for (const c of legal) {
      const { board: next, row } = simulateDrop(board, c, ROBOT_BOT);
      let value;
      if (robotLineThrough(next, row, c)) {
        value = WIN_SCORE - (pliesFromRoot + 1);
      } else {
        value = searchRobotMove(next, ROBOT_PLAYER, depth - 1, alpha, beta, pliesFromRoot + 1, blockedColumn, blockedForPlies);
      }
      if (value > best) best = value;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  let best = Infinity;
  for (const c of legal) {
    const { board: next, row } = simulateDrop(board, c, ROBOT_PLAYER);
    let value;
    if (robotLineThrough(next, row, c)) {
      value = -WIN_SCORE + (pliesFromRoot + 1);
    } else {
      value = searchRobotMove(next, ROBOT_BOT, depth - 1, alpha, beta, pliesFromRoot + 1, blockedColumn, blockedForPlies);
    }
    if (value < best) best = value;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseHardRobotMove(state) {
  const legal = legalRobotColumns(state);
  if (!legal.length) return -1;
  if (legal.length === 1) return legal[0];
  const board = state.board;
  const blockedColumn = state.fault ? state.fault.column : -1;
  const blockedForPlies = state.fault ? state.fault.pliesLeft : 0;

  let bestCol = legal[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;
  for (const c of centerOrder(legal)) {
    const { board: next, row } = simulateDrop(board, c, ROBOT_BOT);
    let score;
    if (robotLineThrough(next, row, c)) {
      score = WIN_SCORE;
    } else {
      score = searchRobotMove(next, ROBOT_PLAYER, ROBOT_HARD_DEPTH - 1, alpha, beta, 1, blockedColumn, blockedForPlies);
    }
    if (score > bestScore) {
      bestScore = score;
      bestCol = c;
    }
    if (score > alpha) alpha = score;
  }
  return bestCol;
}

/** 按当前难度选一手；没有合法列时返回 -1。 */
export function chooseRobotMove(state, rng = Math.random) {
  if (!state || state.status !== 'playing') return -1;
  if (state.difficulty === 'easy') return chooseEasyRobotMove(state, rng);
  if (state.difficulty === 'hard') return chooseHardRobotMove(state);
  return chooseMediumRobotMove(state);
}

// ---------------------------------------------------------------------------
// 计分
// ---------------------------------------------------------------------------

/**
 * 本阵奖励 =（底分 + 速胜奖励）× 难度倍率。
 * - 底分：100 + (阵数 - 1) × 10
 * - 速胜奖励：12 手内落子，每少 1 手 +5（最多 +40）
 * - 倍率：小机灵 ×1 / 稳当当 ×1.5 / 天算 ×2
 */
export function robotRoundReward({ round = 1, playerDrops = 0, difficulty = 'medium' } = {}) {
  const info = ROBOT_DIFFICULTIES[normalizeDifficulty(difficulty)];
  const safeRound = clampRound(round);
  const drops = Math.max(0, Math.floor(Number(playerDrops) || 0));
  const base = ROBOT_ROUND_BASE + (safeRound - 1) * ROBOT_ROUND_STEP;
  const speed = Math.max(0, ROBOT_SPEED_BASE - drops) * ROBOT_SPEED_STEP;
  return Math.round((base + speed) * info.multiplier);
}

/** 距离下一次过载窗口还有几手（无过载时用于界面提示）。 */
export function robotNextFaultIn(plies) {
  const value = Math.max(0, Math.floor(Number(plies) || 0));
  const remainder = value % ROBOT_FAULT_EVERY;
  return remainder === 0 ? ROBOT_FAULT_EVERY : ROBOT_FAULT_EVERY - remainder;
}
