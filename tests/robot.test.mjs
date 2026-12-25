import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/lib/qa.js';
import {
  ROBOT_BOT,
  ROBOT_COLS,
  ROBOT_DIFFICULTIES,
  ROBOT_DIFFICULTY_ORDER,
  ROBOT_EASY,
  ROBOT_FAULT_EVERY,
  ROBOT_FAULT_PLIES,
  ROBOT_HARD_DEPTH,
  ROBOT_MAX_ROUNDS,
  ROBOT_PLAYER,
  ROBOT_ROWS,
  applyRobotDifficulty,
  chooseEasyRobotMove,
  chooseHardRobotMove,
  chooseMediumRobotMove,
  chooseRobotFaultColumn,
  chooseRobotMove,
  cloneRobotBoard,
  createRobotRound,
  dropRobotDisc,
  emptyRobotBoard,
  evaluateRobotBoard,
  findRobotWinner,
  legalRobotColumns,
  robotDropRow,
  robotFaultEligibleColumns,
  robotLineThrough,
  robotNextFaultIn,
  robotPlayerDrops,
  robotRoundReward,
  suggestRobotPlayerMove,
  winningRobotColumns,
  wouldRobotWin,
} from '../src/logic/robot.js';

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

/** Tiny deterministic LCG used by the recorded draw sequence below. */
function lcg(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

/** Build a board by dropping the listed columns in order (player starts). */
function boardFromMoves(moves) {
  const board = emptyRobotBoard();
  const heights = new Array(ROBOT_COLS).fill(0);
  moves.forEach((col, index) => {
    const row = ROBOT_ROWS - 1 - heights[col];
    heights[col] += 1;
    board[row][col] = index % 2 === 0 ? ROBOT_PLAYER : ROBOT_BOT;
  });
  return board;
}

function stateFromMoves(moves, difficulty = 'medium', extra = {}) {
  const board = boardFromMoves(moves);
  return createRobotRound({ board, difficulty, plies: moves.length, ...extra });
}

function randomPlayer(state, rng) {
  const legal = legalRobotColumns(state);
  return legal[Math.floor(rng() * legal.length)];
}

function playSeededGame(difficulty, playerFn, seed) {
  const rng = mulberry32(seed);
  let state = createRobotRound({ round: 1, difficulty });
  let guard = 0;
  while (state.status === 'playing' && guard < 100) {
    guard += 1;
    const col = state.turn === ROBOT_PLAYER ? playerFn(state, rng) : chooseRobotMove(state, rng);
    assert.ok(legalRobotColumns(state).includes(col), `move ${col} must be legal at ply ${state.plies}`);
    const result = dropRobotDisc(state, col, rng);
    assert.equal(result.ok, true, `move ${col} must be accepted (${result.reason})`);
    state = result.state;
  }
  return state;
}

function assertBoardInvariants(state) {
  const flat = state.board.flat();
  const players = flat.filter((value) => value === ROBOT_PLAYER).length;
  const bots = flat.filter((value) => value === ROBOT_BOT).length;
  assert.ok(players === bots || players === bots + 1, `disc counts must stay legal (${players}/${bots})`);
  for (let c = 0; c < ROBOT_COLS; c += 1) {
    let sawEmpty = false;
    for (let r = ROBOT_ROWS - 1; r >= 0; r -= 1) {
      if (state.board[r][c] === 0) sawEmpty = true;
      else assert.equal(sawEmpty, false, 'no disc may float above an empty cell');
    }
  }
  if (state.fault) {
    const { column, pliesLeft } = state.fault;
    assert.ok(column >= 0 && column < ROBOT_COLS);
    assert.ok(robotDropRow(state.board, column) >= 0, 'overloaded column must not be full');
    assert.ok(pliesLeft >= 1 && pliesLeft <= ROBOT_FAULT_PLIES);
    assert.ok(state.plies % ROBOT_FAULT_EVERY <= 1, `fault only lives in the first two plies of a window (ply ${state.plies})`);
    assert.ok(!legalRobotColumns(state).includes(column));
    assert.ok(!winningRobotColumns(state.board, ROBOT_PLAYER).includes(column));
    assert.ok(!winningRobotColumns(state.board, ROBOT_BOT).includes(column));
  }
}

// A recorded 42-move draw (player starts, no four in a row for either side).
const DRAW_MOVES = [
  3, 5, 1, 1, 5, 4, 4, 5, 4, 2, 4, 3, 1, 3, 6, 3, 2, 4, 2, 5, 0, 5, 5, 6, 1, 4, 2, 0, 3, 6, 0, 6, 6, 2, 1, 6, 3, 0,
  0, 2, 0, 1,
];
const DRAW_SEED = 1100015;

// A 41-disc board where (5,3) is the only empty cell and dropping there wins.
const WIN_ON_FULL_BOARD = [
  [1, 1, 1, 2, 1, 2, 1],
  [1, 2, 1, 2, 1, 1, 2],
  [1, 1, 2, 1, 2, 1, 2],
  [2, 1, 1, 1, 2, 1, 1],
  [2, 2, 1, 2, 1, 2, 2],
  [1, 1, 1, 0, 2, 1, 2],
];

// 36 discs in columns 0-5, column 6 empty, no winner yet.
const SKIP_FAULT_BOARD = [
  [1, 1, 2, 1, 1, 1, 0],
  [1, 2, 2, 1, 2, 2, 0],
  [1, 2, 1, 2, 1, 1, 0],
  [2, 2, 1, 1, 1, 2, 0],
  [1, 1, 2, 2, 2, 1, 0],
  [2, 1, 1, 1, 2, 1, 0],
];

// 40 discs: columns 1-5 full, column 0 has 5 discs, column 6 has 4 discs.
// Dropping in column 0 never wins immediately; column 6 is a winning column and
// also leaves fewer than two playable cells outside, so only column 0 is eligible.
const LATE_FAULT_BOARD = [
  [0, 2, 1, 2, 1, 1, 0],
  [2, 2, 1, 2, 2, 1, 0],
  [1, 2, 1, 1, 1, 2, 2],
  [1, 1, 1, 2, 2, 2, 2],
  [1, 2, 2, 2, 1, 1, 2],
  [1, 1, 1, 2, 2, 1, 2],
];

// 40 discs: columns 1-5 full, columns 0 and 6 each have a single empty cell and
// neither side can win immediately. Overloading either column would leave only
// one playable cell for a two-ply window, so no fault may be scheduled.
const TWO_SINGLE_EMPTY_BOARD = [
  [0, 2, 1, 1, 2, 1, 0],
  [2, 2, 1, 2, 2, 2, 1],
  [1, 2, 1, 2, 2, 1, 2],
  [2, 1, 2, 1, 1, 1, 2],
  [2, 2, 2, 2, 2, 2, 1],
  [2, 2, 2, 1, 1, 1, 2],
];

// ---------------------------------------------------------------------------
// board & state basics
// ---------------------------------------------------------------------------

test('the arena is 7 columns by 6 rows and a fresh round waits for the player', () => {
  assert.equal(ROBOT_COLS, 7);
  assert.equal(ROBOT_ROWS, 6);
  assert.equal(ROBOT_HARD_DEPTH, 5);
  assert.equal(ROBOT_MAX_ROUNDS, 999);
  assert.equal(ROBOT_FAULT_EVERY, 4);
  assert.equal(ROBOT_FAULT_PLIES, 2);

  const board = emptyRobotBoard();
  assert.equal(board.length, 6);
  assert.ok(board.every((row) => row.length === 7 && row.every((cell) => cell === 0)));

  const state = createRobotRound();
  assert.equal(state.turn, ROBOT_PLAYER, 'the player always moves first');
  assert.equal(state.status, 'playing');
  assert.equal(state.plies, 0);
  assert.equal(state.round, 1);
  assert.equal(state.difficulty, 'medium');
  assert.equal(state.floorDifficulty, 'medium');
  assert.equal(state.fault, null);
  assert.equal(state.winner, 0);
  assert.deepEqual(state.board, emptyRobotBoard());
  assert.equal(legalRobotColumns(state).length, 7);

  assert.equal(createRobotRound({ round: 0 }).round, 1);
  assert.equal(createRobotRound({ round: 5000 }).round, 999);
  assert.equal(createRobotRound({ difficulty: 'nope' }).difficulty, 'medium');

  assert.deepEqual(ROBOT_DIFFICULTY_ORDER, ['easy', 'medium', 'hard']);
  assert.deepEqual(
    ROBOT_DIFFICULTY_ORDER.map((id) => ROBOT_DIFFICULTIES[id].name),
    ['小机灵', '稳当当', '天算'],
  );
  assert.deepEqual(
    ROBOT_DIFFICULTY_ORDER.map((id) => ROBOT_DIFFICULTIES[id].multiplier),
    [1, 1.5, 2],
  );
});

test('createRobotRound can describe custom, finished and faulted boards', () => {
  const winningBoard = boardFromMoves([0, 6, 1, 5, 2, 4, 3]);
  const won = createRobotRound({ board: winningBoard });
  assert.equal(won.status, 'won');
  assert.equal(won.winner, ROBOT_PLAYER);
  assert.equal(won.winLine.length, 4);

  const lostBoard = boardFromMoves([6, 0, 5, 1, 6, 2, 4, 3]);
  const lost = createRobotRound({ board: lostBoard });
  assert.equal(lost.status, 'lost');
  assert.equal(lost.winner, ROBOT_BOT);

  const drawBoard = boardFromMoves(DRAW_MOVES);
  const draw = createRobotRound({ board: drawBoard, plies: 42 });
  assert.equal(draw.status, 'draw');
  assert.equal(draw.winner, 0);

  const custom = createRobotRound({
    board: boardFromMoves([0, 1]),
    plies: 2,
    fault: { column: 4, pliesLeft: 2 },
    floorDifficulty: 'easy',
    difficulty: 'hard',
  });
  assert.equal(custom.turn, ROBOT_PLAYER);
  assert.deepEqual(custom.fault, { column: 4, pliesLeft: 2 });
  assert.equal(custom.difficulty, 'hard');
  assert.equal(custom.floorDifficulty, 'easy');
  assert.equal(createRobotRound({ fault: { column: 99, pliesLeft: 2 } }).fault, null);
  assert.equal(createRobotRound({ fault: { column: 2, pliesLeft: 0 } }).fault, null);
});

test('discs stack from the bottom and every rejected drop explains why', () => {
  let state = createRobotRound({ round: 3, difficulty: 'easy' });
  assert.equal(robotDropRow(state.board, 3), 5);
  assert.equal(robotDropRow(state.board, -1), -1);
  assert.equal(robotDropRow(state.board, 7), -1);

  const first = dropRobotDisc(state, 3, () => 0.5);
  assert.equal(first.ok, true);
  assert.equal(first.row, 5);
  assert.equal(first.player, ROBOT_PLAYER);
  assert.equal(first.state.board[5][3], ROBOT_PLAYER);
  assert.equal(first.state.turn, ROBOT_BOT);
  assert.equal(first.state.plies, 1);
  assert.equal(first.state.round, 3);
  assert.equal(first.state.board === state.board, false, 'drop returns a new board');
  assert.equal(state.board[5][3], 0, 'source state is never mutated');

  const second = dropRobotDisc(first.state, 3, () => 0.5);
  assert.equal(second.ok, true);
  assert.equal(second.row, 4);
  assert.equal(second.player, ROBOT_BOT);
  assert.equal(second.state.turn, ROBOT_PLAYER);
  assert.equal(robotDropRow(second.state.board, 3), 3);

  assert.equal(dropRobotDisc(state, -1).reason, 'invalid');
  assert.equal(dropRobotDisc(state, 7).reason, 'invalid');
  assert.equal(dropRobotDisc(state, 1.5).reason, 'invalid');
  assert.equal(dropRobotDisc(state, 'x').reason, 'invalid');

  // Fill column 0: player / robot alternate, no four-in-a-row appears.
  let filled = createRobotRound();
  for (let i = 0; i < 6; i += 1) {
    const result = dropRobotDisc(filled, 0, () => 0.5);
    assert.equal(result.ok, true);
    filled = result.state;
  }
  assert.equal(robotDropRow(filled.board, 0), -1);
  assert.equal(dropRobotDisc(filled, 0).reason, 'full');
  assert.equal(filled.board[0][0], ROBOT_BOT);
  assert.equal(filled.board[5][0], ROBOT_PLAYER);

  // A finished round refuses further drops.
  const done = stateFromMoves([0, 6, 1, 5, 2, 4, 3]);
  assert.equal(done.status, 'won');
  const after = dropRobotDisc(done, 0);
  assert.equal(after.ok, false);
  assert.equal(after.reason, 'over');
  assert.equal(after.state, done);
});

// ---------------------------------------------------------------------------
// winning / draw
// ---------------------------------------------------------------------------

test('four in a row is detected horizontally, vertically and on both diagonals', () => {
  const horizontal = emptyRobotBoard();
  for (let c = 0; c < 4; c += 1) horizontal[5][c] = ROBOT_PLAYER;
  assert.deepEqual(findRobotWinner(horizontal), {
    player: ROBOT_PLAYER,
    cells: [
      [5, 0],
      [5, 1],
      [5, 2],
      [5, 3],
    ],
  });

  const vertical = emptyRobotBoard();
  for (let r = 2; r < 6; r += 1) vertical[r][2] = ROBOT_BOT;
  assert.deepEqual(findRobotWinner(vertical), {
    player: ROBOT_BOT,
    cells: [
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
    ],
  });

  const downRight = emptyRobotBoard();
  for (let k = 0; k < 4; k += 1) downRight[2 + k][k] = ROBOT_PLAYER;
  assert.equal(findRobotWinner(downRight).player, ROBOT_PLAYER);
  assert.equal(findRobotWinner(downRight).cells.length, 4);

  const downLeft = emptyRobotBoard();
  for (let k = 0; k < 4; k += 1) downLeft[2 + k][3 - k] = ROBOT_BOT;
  assert.equal(findRobotWinner(downLeft).player, ROBOT_BOT);
  assert.equal(findRobotWinner(downLeft).cells.length, 4);

  const three = emptyRobotBoard();
  for (let c = 0; c < 3; c += 1) three[5][c] = ROBOT_PLAYER;
  assert.equal(findRobotWinner(three), null);
  assert.equal(findRobotWinner(emptyRobotBoard()), null);

  assert.equal(robotLineThrough(downRight, 3, 1)?.length, 4);
  assert.equal(robotLineThrough(downRight, 0, 0), null);
});

test('winningRobotColumns finds every column that wins right now without mutating the board', () => {
  const board = emptyRobotBoard();
  board[5][0] = ROBOT_PLAYER;
  board[5][1] = ROBOT_PLAYER;
  board[5][2] = ROBOT_PLAYER;
  board[5][4] = ROBOT_BOT;
  board[5][5] = ROBOT_BOT;
  board[5][6] = ROBOT_BOT;
  const snapshot = cloneRobotBoard(board);

  assert.deepEqual(winningRobotColumns(board, ROBOT_PLAYER), [3]);
  assert.deepEqual(winningRobotColumns(board, ROBOT_BOT), [3]);
  assert.equal(wouldRobotWin(board, 3, ROBOT_PLAYER), true);
  assert.equal(wouldRobotWin(board, 0, ROBOT_PLAYER), false);
  assert.equal(wouldRobotWin(board, 7, ROBOT_PLAYER), false);
  assert.deepEqual(board, snapshot, 'checking a hypothetical drop must not touch the board');

  // A full column can never be a winning drop.
  const full = emptyRobotBoard();
  for (let r = 0; r < 6; r += 1) full[r][6] = r % 2 ? ROBOT_PLAYER : ROBOT_BOT;
  full[5][3] = ROBOT_PLAYER;
  full[5][4] = ROBOT_PLAYER;
  full[5][5] = ROBOT_PLAYER;
  assert.equal(wouldRobotWin(full, 6, ROBOT_PLAYER), false);
  assert.ok(!winningRobotColumns(full, ROBOT_PLAYER).includes(6));
});

test('a winning drop ends the round and records the four discs', () => {
  // Player has bottom 0,1,2; robot has bottom 4,5,6. Player drops 3 and wins.
  const before = stateFromMoves([0, 6, 1, 5, 2, 4], 'medium');
  assert.equal(before.status, 'playing');
  assert.equal(before.turn, ROBOT_PLAYER);
  const result = dropRobotDisc(before, 3, () => 0.5);
  assert.equal(result.ok, true);
  const won = result.state;
  assert.equal(won.status, 'won');
  assert.equal(won.winner, ROBOT_PLAYER);
  assert.equal(won.turn, ROBOT_PLAYER);
  assert.equal(won.fault, null);
  assert.equal(won.lastMove.player, ROBOT_PLAYER);
  assert.equal(won.lastMove.column, 3);
  assert.equal(won.lastMove.row, 5);
  assert.deepEqual(won.winLine, [
    [5, 0],
    [5, 1],
    [5, 2],
    [5, 3],
  ]);

  // Robot has bottom 0,1,2; player has 4,5,6. Robot drops 3 and wins.
  const beforeLoss = stateFromMoves([6, 0, 5, 1, 6, 2, 4], 'medium');
  assert.equal(beforeLoss.turn, ROBOT_BOT);
  const lossResult = dropRobotDisc(beforeLoss, 3, () => 0.5);
  assert.equal(lossResult.ok, true);
  const lost = lossResult.state;
  assert.equal(lost.status, 'lost');
  assert.equal(lost.winner, ROBOT_BOT);
  assert.equal(lost.winLine.length, 4);
  assert.equal(lost.winLine[0][0], 5);
});

test('a full board without four is a draw, but a winning last drop still wins', () => {
  // Replay the recorded 42-move draw with the same RNG so fault columns line up.
  const rng = lcg(DRAW_SEED);
  let state = createRobotRound({ difficulty: 'medium' });
  for (const col of DRAW_MOVES) {
    rng(); // the recording consumed one roll to pick the column
    const result = dropRobotDisc(state, col, rng);
    assert.equal(result.ok, true, `recorded draw move ${col} must be legal at ply ${state.plies}`);
    state = result.state;
  }
  assert.equal(state.status, 'draw');
  assert.equal(state.plies, 42);
  assert.equal(state.winner, 0);
  assert.equal(state.winLine, null);
  assert.equal(state.fault, null);
  assert.ok(state.board.flat().every((value) => value !== 0));
  assert.equal(findRobotWinner(state.board), null);

  // Same position built directly: the 42nd drop turns the 41-disc board into a draw.
  const almost = createRobotRound({ board: boardFromMoves(DRAW_MOVES.slice(0, 41)), plies: 41 });
  assert.equal(almost.status, 'playing');
  assert.equal(almost.turn, ROBOT_BOT);
  const drawn = dropRobotDisc(almost, DRAW_MOVES[41], () => 0.5).state;
  assert.equal(drawn.status, 'draw');
  assert.equal(drawn.plies, 42);

  // Win takes priority when the last empty cell also completes a line.
  const winOnFull = createRobotRound({ board: WIN_ON_FULL_BOARD, plies: 41, turn: ROBOT_PLAYER });
  assert.equal(winOnFull.status, 'playing');
  assert.equal(findRobotWinner(WIN_ON_FULL_BOARD), null);
  const finished = dropRobotDisc(winOnFull, 3, () => 0.5).state;
  assert.equal(finished.plies, 42);
  assert.equal(finished.status, 'won');
  assert.equal(finished.winner, ROBOT_PLAYER);
  assert.equal(finished.winLine.length, 4);
});

// ---------------------------------------------------------------------------
// overloaded columns ("过载列")
// ---------------------------------------------------------------------------

test('an overloaded column opens every four plies, blocks both sides for two plies, then recovers', () => {
  const rng = mulberry32(123);
  let state = createRobotRound({ difficulty: 'medium' });
  const moves = [0, 1, 0, 1, 2, 3, 4, 5];

  for (let index = 0; index < moves.length; index += 1) {
    const col = moves[index];
    assert.ok(legalRobotColumns(state).includes(col), `scripted move ${col} at ply ${state.plies} should be legal`);
    const result = dropRobotDisc(state, col, rng);
    assert.equal(result.ok, true);
    state = result.state;

    if (state.plies === 1 || state.plies === 2 || state.plies === 3 || state.plies === 7) {
      assert.equal(state.fault, null, `no fault before the first window / between windows (ply ${state.plies})`);
    }
    if (state.plies === 4) {
      assert.ok(state.fault, 'a fault window opens after the fourth drop');
      assert.equal(state.fault.pliesLeft, 2);
      assert.ok(Number.isInteger(state.fault.column));
      assert.ok(legalRobotColumns(state).length === 6);
      assert.ok(!legalRobotColumns(state).includes(state.fault.column));
      const blocked = dropRobotDisc(state, state.fault.column, rng);
      assert.equal(blocked.ok, false);
      assert.equal(blocked.reason, 'fault');
      assert.equal(blocked.state, state, 'a rejected drop leaves the state untouched');
    }
    if (state.plies === 5) {
      assert.ok(state.fault, 'the overload is still active one ply later');
      assert.equal(state.fault.pliesLeft, 1);
      assert.ok(!legalRobotColumns(state).includes(state.fault.column));
    }
    if (state.plies === 6) {
      assert.equal(state.fault, null, 'the overload recovers after two plies');
    }
    if (state.plies === 8) {
      assert.ok(state.fault, 'the next window opens after four more plies');
      assert.equal(state.fault.pliesLeft, 2);
    }
  }
});

test('the fault chooser never picks a full column, a winning column, or a dead end', () => {
  // Player threatens 3; robot threatens 5. Neither may be overloaded.
  const bothWin = boardFromMoves([0, 5, 1, 5, 2, 5]);
  assert.deepEqual(winningRobotColumns(bothWin, ROBOT_PLAYER), [3]);
  assert.deepEqual(winningRobotColumns(bothWin, ROBOT_BOT), [5]);
  const eligible = robotFaultEligibleColumns(bothWin);
  assert.ok(eligible.length > 0);
  assert.ok(!eligible.includes(3));
  assert.ok(!eligible.includes(5));
  for (const roll of [0, 0.01, 0.2, 0.5, 0.8, 0.999]) {
    const chosen = chooseRobotFaultColumn(bothWin, () => roll);
    assert.ok(eligible.includes(chosen), `roll ${roll} picked ${chosen}`);
    assert.ok(chosen !== 3 && chosen !== 5);
  }

  // A full column is never a candidate: column 0 is full, so even roll 0 skips it.
  const fullFirst = emptyRobotBoard();
  for (let r = 5; r >= 0; r -= 1) fullFirst[r][0] = r % 2 ? ROBOT_PLAYER : ROBOT_BOT;
  assert.ok(!robotFaultEligibleColumns(fullFirst).includes(0));
  assert.notEqual(chooseRobotFaultColumn(fullFirst, () => 0), 0);
  assert.ok(robotFaultEligibleColumns(fullFirst).includes(1));

  // Only one column has room left: there is nothing fair to overload.
  const oneColumnLeft = emptyRobotBoard();
  for (let c = 0; c < 6; c += 1) {
    for (let r = 0; r < 6; r += 1) oneColumnLeft[r][c] = (r + c) % 2 ? ROBOT_PLAYER : ROBOT_BOT;
  }
  assert.deepEqual(robotFaultEligibleColumns(oneColumnLeft), []);
  assert.equal(chooseRobotFaultColumn(oneColumnLeft, () => 0.5), -1);

  // Late game: only column 0 is eligible (column 6 wins immediately and leaves
  // just one playable cell outside, which would dead-end the two-ply window).
  const late = robotFaultEligibleColumns(LATE_FAULT_BOARD);
  assert.deepEqual(late, [0]);
  assert.equal(chooseRobotFaultColumn(LATE_FAULT_BOARD, () => 0.99), 0);

  // Two single-empty columns: overloading either would leave only one playable
  // cell for two plies, so the scheduler must skip this window entirely.
  assert.deepEqual(winningRobotColumns(TWO_SINGLE_EMPTY_BOARD, ROBOT_PLAYER), []);
  assert.deepEqual(winningRobotColumns(TWO_SINGLE_EMPTY_BOARD, ROBOT_BOT), []);
  assert.deepEqual(robotFaultEligibleColumns(TWO_SINGLE_EMPTY_BOARD), []);
});

test('when no fair overload column exists the window is skipped', () => {
  // Columns 0-5 are full, column 6 is empty; dropping there does not win.
  const state = createRobotRound({ board: SKIP_FAULT_BOARD, plies: 39, turn: ROBOT_BOT });
  assert.equal(state.status, 'playing');
  const result = dropRobotDisc(state, 6, () => 0.5);
  assert.equal(result.ok, true);
  assert.equal(result.state.plies, 40);
  assert.equal(result.state.status, 'playing');
  assert.equal(result.state.fault, null, 'no column can be overloaded without blocking the only move');
});

test('robotNextFaultIn counts down to the next window', () => {
  assert.equal(robotNextFaultIn(0), 4);
  assert.equal(robotNextFaultIn(1), 3);
  assert.equal(robotNextFaultIn(2), 2);
  assert.equal(robotNextFaultIn(3), 1);
  assert.equal(robotNextFaultIn(4), 4);
  assert.equal(robotNextFaultIn(5), 3);
  assert.equal(robotNextFaultIn(8), 4);
});

// ---------------------------------------------------------------------------
// 小机灵 (easy)
// ---------------------------------------------------------------------------

test('小机灵 usually takes a win, but can miss it', () => {
  // Robot can win at column 3; the player also threatens 3.
  const state = stateFromMoves([6, 0, 5, 1, 6, 2, 4], 'easy');
  assert.equal(state.turn, ROBOT_BOT);
  assert.deepEqual(winningRobotColumns(state.board, ROBOT_BOT), [3]);

  assert.equal(chooseEasyRobotMove(state, () => 0), 3, 'roll 0 takes the win');
  assert.equal(chooseEasyRobotMove(state, () => ROBOT_EASY.winChance - 0.01), 3);
  const missed = chooseEasyRobotMove(state, () => 0.99);
  assert.notEqual(missed, 3, 'a high roll lets the easy robot miss its own win');
  assert.ok(legalRobotColumns(state).includes(missed));
});

test('小机灵 sometimes blocks and sometimes forgets to', () => {
  // Player has bottom 0,1,2 and wins at 3; the robot has no immediate win.
  const state = stateFromMoves([0, 6, 1, 6, 2], 'easy');
  assert.equal(state.turn, ROBOT_BOT);
  assert.deepEqual(winningRobotColumns(state.board, ROBOT_BOT), []);
  assert.deepEqual(winningRobotColumns(state.board, ROBOT_PLAYER), [3]);

  assert.equal(chooseEasyRobotMove(state, () => 0.3), 3, 'a roll under blockChance blocks');
  const missed = chooseEasyRobotMove(state, () => 0.9);
  assert.notEqual(missed, 3, 'a high roll forgets to block');
  assert.ok(legalRobotColumns(state).includes(missed));
});

test('小机灵 always returns a legal column, even when a column is overloaded', () => {
  // Robot win at 3, but column 3 is overloaded for two plies.
  const state = stateFromMoves([6, 0, 5, 1, 6, 2, 4], 'easy', { fault: { column: 3, pliesLeft: 2 } });
  const legal = legalRobotColumns(state);
  assert.ok(!legal.includes(3));
  for (let seed = 1; seed <= 40; seed += 1) {
    const col = chooseEasyRobotMove(state, mulberry32(seed));
    assert.ok(legal.includes(col), `seed ${seed} returned illegal column ${col}`);
  }
  // Only column 6 has room left: even the random robot has just one choice.
  const single = createRobotRound({ board: SKIP_FAULT_BOARD, turn: ROBOT_BOT, plies: 39 });
  assert.deepEqual(legalRobotColumns(single), [6]);
  assert.equal(chooseEasyRobotMove(single, () => 0.99), 6);
});

// ---------------------------------------------------------------------------
// 稳当当 (medium)
// ---------------------------------------------------------------------------

test('稳当当 takes its own win before blocking the player', () => {
  // Robot wins at 6; the player threatens 3.
  const state = stateFromMoves([0, 6, 1, 6, 2, 6, 4], 'medium');
  assert.equal(state.turn, ROBOT_BOT);
  assert.deepEqual(winningRobotColumns(state.board, ROBOT_PLAYER), [3]);
  assert.deepEqual(winningRobotColumns(state.board, ROBOT_BOT), [6]);
  assert.equal(chooseMediumRobotMove(state), 6);
  assert.equal(chooseHardRobotMove(state), 6);
  assert.equal(chooseEasyRobotMove(state, () => 0), 6);
});

test('稳当当 blocks an immediate threat and otherwise prefers the centre', () => {
  const threat = stateFromMoves([0, 6, 1, 6, 2], 'medium');
  assert.equal(threat.turn, ROBOT_BOT);
  assert.deepEqual(winningRobotColumns(threat.board, ROBOT_PLAYER), [3]);
  assert.equal(chooseMediumRobotMove(threat), 3);

  // After the player's first drop in column 0, the centre column is the best spot.
  const opened = dropRobotDisc(createRobotRound({ difficulty: 'medium' }), 0, () => 0.5).state;
  assert.equal(opened.turn, ROBOT_BOT);
  assert.equal(chooseMediumRobotMove(opened), 3);
  assert.equal(suggestRobotPlayerMove(createRobotRound({ difficulty: 'medium' })), 3);

  // Deterministic: no hidden randomness in the steady heuristic.
  assert.equal(chooseMediumRobotMove(opened), chooseMediumRobotMove(opened));
});

test('稳当当 only considers legal columns when a winning column is overloaded', () => {
  const state = stateFromMoves([6, 0, 5, 1, 6, 2, 4], 'medium', { fault: { column: 3, pliesLeft: 2 } });
  const legal = legalRobotColumns(state);
  assert.ok(!legal.includes(3));
  const col = chooseMediumRobotMove(state);
  assert.ok(legal.includes(col));
  assert.notEqual(col, 3);
  // After the player's next move the fault expires, so the robot can win at 3.
  let next = dropRobotDisc(state, col, () => 0.5).state;
  assert.equal(next.fault?.column, 3);
  assert.equal(next.fault?.pliesLeft, 1);
  next = dropRobotDisc(next, suggestRobotPlayerMove(next), () => 0.5).state;
  assert.equal(next.fault, null);
  assert.deepEqual(winningRobotColumns(next.board, ROBOT_BOT), [3]);
});

test('稳当当 does not walk into a move that lets the player win next turn', () => {
  // Player bottom 0,1,2 (win at 3); robot has no win. The robot must block 3.
  const state = stateFromMoves([0, 6, 1, 6, 2], 'medium');
  const col = chooseMediumRobotMove(state);
  assert.equal(col, 3);
  const after = dropRobotDisc(state, col, () => 0.5).state;
  assert.deepEqual(winningRobotColumns(after.board, ROBOT_PLAYER), []);
});

// ---------------------------------------------------------------------------
// 天算 (hard)
// ---------------------------------------------------------------------------

test('天算 takes wins, blocks threats and respects an overloaded winning column', () => {
  const win = stateFromMoves([6, 0, 5, 1, 6, 2, 4], 'hard');
  assert.equal(chooseHardRobotMove(win), 3);
  assert.equal(chooseHardRobotMove(win), chooseHardRobotMove(win), 'the search is deterministic');

  const block = stateFromMoves([0, 6, 1, 6, 2, 5], 'hard');
  assert.equal(chooseHardRobotMove(block), 3);

  // Both sides can win at column 3, but column 3 is overloaded for two plies.
  // The robot cannot take it now, nor can the player on the following ply; after
  // that the fault clears and the robot takes column 3 to win.
  const blocked = stateFromMoves([6, 0, 5, 1, 6, 2, 4], 'hard', { fault: { column: 3, pliesLeft: 2 } });
  const legal = legalRobotColumns(blocked);
  const col = chooseHardRobotMove(blocked);
  assert.ok(legal.includes(col));
  assert.notEqual(col, 3);
  let next = dropRobotDisc(blocked, col, () => 0.5).state;
  assert.equal(next.fault?.pliesLeft, 1);
  assert.deepEqual(legalRobotColumns(next).filter((c) => winningRobotColumns(next.board, ROBOT_PLAYER).includes(c)), []);
  const reply = suggestRobotPlayerMove(next);
  assert.ok(legalRobotColumns(next).includes(reply));
  next = dropRobotDisc(next, reply, () => 0.5).state;
  assert.equal(next.fault, null);
  assert.equal(next.status, 'playing');
  assert.deepEqual(winningRobotColumns(next.board, ROBOT_BOT), [3]);
  assert.equal(chooseHardRobotMove(next), 3);
});

test('天算 beats a random player and a 稳当当-level player from the second seat', () => {
  for (let seed = 1; seed <= 6; seed += 1) {
    const vsRandom = playSeededGame('hard', randomPlayer, seed);
    assert.equal(vsRandom.status, 'lost', `hard should beat random player on seed ${seed} (got ${vsRandom.status})`);
    assert.equal(vsRandom.winner, ROBOT_BOT);
  }
  for (let seed = 1; seed <= 4; seed += 1) {
    const vsSteady = playSeededGame('hard', (state) => suggestRobotPlayerMove(state), seed);
    assert.equal(vsSteady.status, 'lost', `hard should beat the steady player on seed ${seed} (got ${vsSteady.status})`);
    assert.equal(vsSteady.winner, ROBOT_BOT);
  }
});

test('稳当当 beats a random player and every robot always returns a legal column', () => {
  for (let seed = 1; seed <= 6; seed += 1) {
    const result = playSeededGame('medium', randomPlayer, seed);
    assert.equal(result.status, 'lost', `medium should beat a random player on seed ${seed}`);
  }
  // On a contested board with an overloaded column, all three robots stay legal.
  const state = stateFromMoves([6, 0, 5, 1, 6, 2, 4], 'medium', { fault: { column: 3, pliesLeft: 2 } });
  const legal = legalRobotColumns(state);
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const next = { ...state, difficulty };
    const rng = mulberry32(31);
    for (let i = 0; i < 10; i += 1) {
      assert.ok(legal.includes(chooseRobotMove(next, rng)), `${difficulty} returned an illegal column`);
    }
  }
  assert.equal(chooseRobotMove(createRobotRound({ difficulty: 'medium' }), () => 0.5), 3);
  assert.equal(chooseRobotMove({ ...createRobotRound(), status: 'won' }), -1);
});

// ---------------------------------------------------------------------------
// hints, difficulty switching, scoring
// ---------------------------------------------------------------------------

test('the easy-mode hint takes wins, blocks threats and otherwise likes the centre', () => {
  const threat = stateFromMoves([0, 6, 1, 6, 2, 5], 'easy');
  assert.equal(threat.turn, ROBOT_PLAYER);
  assert.deepEqual(winningRobotColumns(threat.board, ROBOT_PLAYER), [3]);
  assert.equal(suggestRobotPlayerMove(threat), 3);

  const mustBlock = stateFromMoves([6, 0, 5, 1, 6, 2], 'easy');
  assert.equal(mustBlock.turn, ROBOT_PLAYER);
  assert.deepEqual(winningRobotColumns(mustBlock.board, ROBOT_BOT), [3]);
  assert.equal(suggestRobotPlayerMove(mustBlock), 3);

  assert.equal(suggestRobotPlayerMove(createRobotRound({ difficulty: 'easy' })), 3);

  const blocked = stateFromMoves([0, 6, 1, 6, 2, 5], 'easy', { fault: { column: 3, pliesLeft: 1 } });
  const hint = suggestRobotPlayerMove(blocked);
  assert.ok(legalRobotColumns(blocked).includes(hint));
  assert.notEqual(hint, 3);
});

test('switching difficulty keeps the round multiplier at the easiest robot used', () => {
  const fresh = createRobotRound({ difficulty: 'medium' });
  const upgraded = applyRobotDifficulty(fresh, 'hard');
  assert.equal(upgraded.difficulty, 'hard');
  assert.equal(upgraded.floorDifficulty, 'hard', 'before the robot moves, the new choice sets the round multiplier');
  assert.equal(fresh.difficulty, 'medium', 'source state is not mutated');

  let played = dropRobotDisc(upgraded, 3, () => 0.5).state;
  played = dropRobotDisc(played, 3, () => 0.5).state;
  assert.equal(played.floorDifficulty, 'hard');
  const downgraded = applyRobotDifficulty(played, 'easy');
  assert.equal(downgraded.difficulty, 'easy');
  assert.equal(downgraded.floorDifficulty, 'easy', 'switching down lowers the round multiplier');
  const backUp = applyRobotDifficulty(downgraded, 'hard');
  assert.equal(backUp.difficulty, 'hard');
  assert.equal(backUp.floorDifficulty, 'easy', 'switching back up does not raise the multiplier again');
  assert.equal(applyRobotDifficulty(backUp, 'bogus'), backUp, 'unknown difficulty is ignored');

  // Before any robot move the floor simply follows the chosen difficulty.
  const beforeBot = applyRobotDifficulty(createRobotRound({ difficulty: 'easy' }), 'hard');
  assert.equal(beforeBot.floorDifficulty, 'hard');
  assert.equal(beforeBot.difficulty, 'hard');
});

test('round rewards combine round number, speed bonus and difficulty multiplier', () => {
  assert.equal(robotRoundReward({ round: 1, playerDrops: 4, difficulty: 'easy' }), 140);
  assert.equal(robotRoundReward({ round: 1, playerDrops: 4, difficulty: 'medium' }), 210);
  assert.equal(robotRoundReward({ round: 1, playerDrops: 4, difficulty: 'hard' }), 280);
  assert.equal(robotRoundReward({ round: 1, playerDrops: 12, difficulty: 'medium' }), 150);
  assert.equal(robotRoundReward({ round: 1, playerDrops: 20, difficulty: 'medium' }), 150);
  assert.equal(robotRoundReward({ round: 3, playerDrops: 14, difficulty: 'medium' }), 180);
  assert.equal(robotRoundReward({ round: 2, playerDrops: 8, difficulty: 'hard' }), 260);
  assert.equal(robotRoundReward({ round: 999, playerDrops: 0, difficulty: 'hard' }), 20280);
  assert.equal(robotRoundReward({ round: 1, playerDrops: 4, difficulty: 'nope' }), 210);

  assert.ok(
    robotRoundReward({ round: 5, playerDrops: 6, difficulty: 'medium' }) >
      robotRoundReward({ round: 4, playerDrops: 6, difficulty: 'medium' }),
    'later rounds are worth more',
  );
  assert.ok(
    robotRoundReward({ round: 4, playerDrops: 6, difficulty: 'hard' }) >
      robotRoundReward({ round: 4, playerDrops: 6, difficulty: 'medium' }),
    'harder robots pay more',
  );

  const board = boardFromMoves([0, 6, 1, 5, 2, 4, 3]);
  assert.equal(robotPlayerDrops(board), 4);
  assert.equal(robotPlayerDrops(emptyRobotBoard()), 0);
});

// ---------------------------------------------------------------------------
// long seeded runs
// ---------------------------------------------------------------------------

test('seeded full games keep the board, turn order and fault schedule consistent', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let seed = 1; seed <= 4; seed += 1) {
      const state = playSeededGame(difficulty, randomPlayer, seed);
      assert.ok(['won', 'lost', 'draw'].includes(state.status), `${difficulty} seed ${seed} should finish`);
      assertBoardInvariants(state);
      assert.ok(state.plies >= 7 && state.plies <= 42, `unexpected length ${state.plies}`);
      if (state.status === 'won') {
        assert.equal(state.winner, ROBOT_PLAYER);
        assert.ok(state.winLine && state.winLine.length >= 4);
      } else if (state.status === 'lost') {
        assert.equal(state.winner, ROBOT_BOT);
        assert.ok(state.winLine && state.winLine.length >= 4);
      } else {
        assert.equal(state.winner, 0);
        assert.equal(state.plies, 42);
      }
    }
  }
});

test('fault invariants hold after every single move of a long seeded game', () => {
  const rng = mulberry32(20261225);
  let state = createRobotRound({ difficulty: 'hard' });
  let guard = 0;
  let sawFault = false;
  while (state.status === 'playing' && guard < 80) {
    guard += 1;
    const col = state.turn === ROBOT_PLAYER ? randomPlayer(state, rng) : chooseHardRobotMove(state);
    const result = dropRobotDisc(state, col, rng);
    assert.equal(result.ok, true, `move ${col} rejected (${result.reason}) at ply ${state.plies}`);
    state = result.state;
    assertBoardInvariants(state);
    if (state.fault) {
      sawFault = true;
      assert.ok(state.plies % ROBOT_FAULT_EVERY <= 1);
      assert.ok(!legalRobotColumns(state).includes(state.fault.column));
      assert.equal(dropRobotDisc(state, state.fault.column, rng).reason, 'fault');
    }
  }
  assert.ok(sawFault, 'a 10+ ply game should see at least one fault window');
  assert.ok(['won', 'lost', 'draw'].includes(state.status));
});

test('evaluateRobotBoard rewards centre control and own lines', () => {
  const empty = emptyRobotBoard();
  assert.equal(evaluateRobotBoard(empty, ROBOT_BOT), 0);

  const centre = emptyRobotBoard();
  centre[5][3] = ROBOT_BOT;
  const edge = emptyRobotBoard();
  edge[5][0] = ROBOT_BOT;
  assert.ok(evaluateRobotBoard(centre, ROBOT_BOT) > evaluateRobotBoard(edge, ROBOT_BOT));

  const mirror = emptyRobotBoard();
  mirror[5][3] = ROBOT_PLAYER;
  assert.ok(evaluateRobotBoard(centre, ROBOT_BOT) > 0);
  assert.ok(evaluateRobotBoard(mirror, ROBOT_BOT) < 0);

  const three = emptyRobotBoard();
  three[5][0] = ROBOT_BOT;
  three[5][1] = ROBOT_BOT;
  three[5][2] = ROBOT_BOT;
  const two = emptyRobotBoard();
  two[5][0] = ROBOT_BOT;
  two[5][1] = ROBOT_BOT;
  assert.ok(evaluateRobotBoard(three, ROBOT_BOT) > evaluateRobotBoard(two, ROBOT_BOT));
});

test('the same seed and the same moves reproduce the same overloads and easy robot replies', () => {
  const run = (seed) => {
    const rng = mulberry32(seed);
    let state = createRobotRound({ difficulty: 'easy' });
    const log = [];
    let guard = 0;
    while (state.status === 'playing' && guard < 60) {
      guard += 1;
      const legal = legalRobotColumns(state);
      const col =
        state.turn === ROBOT_PLAYER
          ? legal[Math.floor(rng() * legal.length)]
          : chooseEasyRobotMove(state, rng);
      const result = dropRobotDisc(state, col, rng);
      assert.equal(result.ok, true, `seeded move ${col} rejected (${result.reason})`);
      state = result.state;
      if (state.fault) log.push(`f${state.plies}:${state.fault.column}:${state.fault.pliesLeft}`);
      if (state.lastMove) log.push(`m${state.lastMove.ply}:${state.lastMove.column}`);
    }
    return { log, status: state.status, plies: state.plies };
  };

  const first = run(20261225);
  const second = run(20261225);
  assert.deepEqual(first, second, 'same seed + same choices must replay identically');
  assert.ok(first.log.some((entry) => entry.startsWith('f')), 'the seeded run should include fault windows');
  assert.ok(first.log.some((entry) => entry.startsWith('m')), 'the seeded run should include robot moves');
  assert.notDeepEqual(first, run(20261226), 'a different seed should lead to a different sequence');
});
