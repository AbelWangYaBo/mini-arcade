export const SOKOBAN_LEVELS = [
  [
    '#######',
    '#  .  #',
    '#  $  #',
    '#  @  #',
    '#######',
  ],
  [
    '#######',
    '#  .  #',
    '#  $  #',
    '#  @  #',
    '#  $  #',
    '#  .  #',
    '#######',
  ],
  [
    '########',
    '#  .   #',
    '#  $   #',
    '#  @ $ #',
    '#   .  #',
    '#      #',
    '########',
  ],
  [
    '#######',
    '# .   #',
    '# #   #',
    '# $   #',
    '# @   #',
    '#     #',
    '#######',
  ],
  [
    '########',
    '# .  . #',
    '#      #',
    '#  $$  #',
    '#  @   #',
    '#      #',
    '########',
  ],
  [
    '#########',
    '# . .   #',
    '# # #   #',
    '#  $$   #',
    '#   @   #',
    '#       #',
    '#########',
  ],
  [
    '#########',
    '# . . . #',
    '#       #',
    '#  $$$  #',
    '#   @   #',
    '#       #',
    '#########',
  ],
  [
    '#########',
    '# .   . #',
    '#   #   #',
    '#  $ $  #',
    '#   @   #',
    '#  $ .  #',
    '#########',
  ],
  [
    '#########',
    '# . . . #',
    '#  #    #',
    '#  $$$  #',
    '#   @   #',
    '#       #',
    '#########',
  ],
  [
    '##########',
    '# . .  . #',
    '#        #',
    '#  #  #  #',
    '#  $$$   #',
    '#   @    #',
    '#        #',
    '##########',
  ],
];

export const SOKOBAN_MODES = {
  easy: { levelCount: 6, undoLimit: 999, name: '轻松' },
  standard: { levelCount: 10, undoLimit: 30, name: '挑战' },
};

export const SOKOBAN_DELTAS = {
  up: [-1, 0],
  right: [0, 1],
  down: [1, 0],
  left: [0, -1],
};

export const SOKOBAN_DIRS = ['up', 'right', 'down', 'left'];

export function sokobanKey(r, c) {
  return `${r},${c}`;
}

export function parseSokobanLevel(rows) {
  const walls = new Set();
  const goals = new Set();
  const boxes = new Set();
  let player = null;
  let width = 0;
  rows.forEach((row, r) => {
    width = Math.max(width, row.length);
    [...row].forEach((char, c) => {
      const key = sokobanKey(r, c);
      if (char === '#') walls.add(key);
      if (char === '.' || char === '*' || char === '+') goals.add(key);
      if (char === '$' || char === '*') boxes.add(key);
      if (char === '@' || char === '+') player = { r, c };
    });
  });
  return {
    rows: rows.map((row) => row.padEnd(width, ' ')),
    width,
    height: rows.length,
    walls,
    goals,
    boxes,
    player,
    moves: 0,
    pushes: 0,
  };
}

export function cloneSokobanState(state) {
  return {
    ...state,
    walls: new Set(state.walls),
    goals: new Set(state.goals),
    boxes: new Set(state.boxes),
    player: state.player ? { ...state.player } : null,
  };
}

export function moveSokoban(state, dir) {
  const delta = SOKOBAN_DELTAS[dir];
  if (!delta || !state.player) return null;
  const [dr, dc] = delta;
  const next = { r: state.player.r + dr, c: state.player.c + dc };
  const nextKey = sokobanKey(next.r, next.c);
  if (state.walls.has(nextKey)) return null;
  const after = { r: next.r + dr, c: next.c + dc };
  const afterKey = sokobanKey(after.r, after.c);
  let pushed = false;
  const boxes = new Set(state.boxes);
  if (boxes.has(nextKey)) {
    if (state.walls.has(afterKey) || boxes.has(afterKey)) return null;
    boxes.delete(nextKey);
    boxes.add(afterKey);
    pushed = true;
  }
  return {
    ...state,
    boxes,
    player: next,
    moves: state.moves + 1,
    pushes: state.pushes + (pushed ? 1 : 0),
  };
}

export function isSokobanSolved(state) {
  if (!state || state.boxes.size !== state.goals.size) return false;
  for (const box of state.boxes) {
    if (!state.goals.has(box)) return false;
  }
  return true;
}

export function sokobanCellKind(state, r, c) {
  const key = sokobanKey(r, c);
  if (state.walls.has(key)) return 'wall';
  const goal = state.goals.has(key);
  const box = state.boxes.has(key);
  const player = state.player && state.player.r === r && state.player.c === c;
  if (player && goal) return 'player-goal';
  if (player) return 'player';
  if (box && goal) return 'box-goal';
  if (box) return 'box';
  if (goal) return 'goal';
  return 'floor';
}

export function sokobanStateKey(state) {
  return `${state.player?.r ?? -1},${state.player?.c ?? -1}|${[...state.boxes].sort().join(';')}`;
}

export function sokobanModeConfig(mode) {
  return SOKOBAN_MODES[mode] || SOKOBAN_MODES.easy;
}

export function sokobanLevelForMode(mode, levelIndex) {
  const config = sokobanModeConfig(mode);
  const index = Math.max(0, Math.min(config.levelCount - 1, levelIndex));
  return parseSokobanLevel(SOKOBAN_LEVELS[index]);
}

export function solveSokoban(rows, maxVisited = 200000) {
  const start = parseSokobanLevel(rows);
  if (!start.player) return { solved: false, moves: 0 };
  if (isSokobanSolved(start)) return { solved: true, moves: 0 };
  const queue = [{ state: start, path: [] }];
  const seen = new Set([sokobanStateKey(start)]);
  let head = 0;
  while (head < queue.length && seen.size < maxVisited) {
    const current = queue[head];
    head += 1;
    for (const dir of SOKOBAN_DIRS) {
      const next = moveSokoban(current.state, dir);
      if (!next) continue;
      const key = sokobanStateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      const path = [...current.path, dir];
      if (isSokobanSolved(next)) return { solved: true, moves: path.length, path };
      queue.push({ state: next, path });
    }
  }
  return { solved: false, moves: 0, visited: seen.size };
}
