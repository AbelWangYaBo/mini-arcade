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
  easy: { levelCount: 999, undoLimit: 999, name: '轻松' },
  standard: { levelCount: 999, undoLimit: 30, name: '挑战' },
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
  return parseSokobanLevel(index < SOKOBAN_LEVELS.length ? SOKOBAN_LEVELS[index] : generateSokobanRows(index));
}

/**
 * Endless Sokoban levels after the ten handcrafted rooms.
 *
 * Start from a solved state (every box on a goal) and apply random reverse
 * moves: a player step backwards, or a "pull" which is the exact inverse of a
 * forward push. Reversing the recorded walk therefore always yields a valid
 * solution. We verify with the BFS solver and retry if a walk accidentally
 * leaves the room solved or produces a trivial puzzle.
 */
export function generateSokobanRows(levelIndex = SOKOBAN_LEVELS.length, rng = Math.random) {
  const index = Math.max(0, Math.floor(levelIndex));
  const width = 9;
  const height = 8;
  const dirs = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const key = (r, c) => `${r},${c}`;
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const wall = Array.from({ length: height }, () => Array(width).fill(false));
    for (let r = 0; r < height; r += 1) {
      for (let c = 0; c < width; c += 1) {
        if (r === 0 || c === 0 || r === height - 1 || c === width - 1) wall[r][c] = true;
      }
    }
    const interior = [];
    for (let r = 1; r < height - 1; r += 1) {
      for (let c = 1; c < width - 1; c += 1) interior.push([r, c]);
    }
    const wallCount = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < wallCount; i += 1) {
      const [r, c] = interior.splice(Math.floor(rng() * interior.length), 1)[0];
      wall[r][c] = true;
    }
    const floors = [];
    for (let r = 1; r < height - 1; r += 1) {
      for (let c = 1; c < width - 1; c += 1) {
        if (!wall[r][c]) floors.push([r, c]);
      }
    }
    const goalCount = 2 + Math.floor(rng() * (index >= 80 ? 3 : 2));
    const goals = shuffle([...floors]).slice(0, goalCount);
    const boxes = new Set(goals.map(([r, c]) => key(r, c)));
    let player = floors[Math.floor(rng() * floors.length)];
    while (boxes.has(key(player[0], player[1]))) player = floors[Math.floor(rng() * floors.length)];
    const floor = (r, c) => r > 0 && r < height - 1 && c > 0 && c < width - 1 && !wall[r][c];
    const steps = 25 + Math.min(60, Math.floor(index / 3));
    for (let step = 0; step < steps; step += 1) {
      const options = [];
      for (const [dr, dc] of dirs) {
        const nr = player[0] + dr;
        const nc = player[1] + dc;
        if (floor(nr, nc) && !boxes.has(key(nr, nc))) options.push({ type: 'move', dr, dc });
      }
      for (const box of boxes) {
        const [br, bc] = box.split(',').map(Number);
        for (const [dr, dc] of dirs) {
          const pr = br - dr;
          const pc = bc - dc;
          const tr = br - 2 * dr;
          const tc = bc - 2 * dc;
          if (player[0] === pr && player[1] === pc && floor(tr, tc) && !boxes.has(key(tr, tc))) {
            options.push({ type: 'pull', box, dr, dc });
          }
        }
      }
      if (!options.length) break;
      const option = options[Math.floor(rng() * options.length)];
      if (option.type === 'move') {
        player = [player[0] + option.dr, player[1] + option.dc];
      } else {
        const [br, bc] = option.box.split(',').map(Number);
        const pr = br - option.dr;
        const pc = bc - option.dc;
        boxes.delete(option.box);
        boxes.add(key(pr, pc));
        player = [br - 2 * option.dr, bc - 2 * option.dc];
      }
    }
    const rows = [];
    for (let r = 0; r < height; r += 1) {
      let row = '';
      for (let c = 0; c < width; c += 1) {
        const goal = goals.some(([gr, gc]) => gr === r && gc === c);
        const box = boxes.has(key(r, c));
        const atPlayer = player[0] === r && player[1] === c;
        if (wall[r][c]) row += '#';
        else if (atPlayer) row += goal ? '+' : '@';
        else if (box) row += goal ? '*' : '$';
        else row += goal ? '.' : ' ';
      }
      rows.push(row);
    }
    const start = parseSokobanLevel(rows);
    if (isSokobanSolved(start)) continue;
    const solved = solveSokoban(rows, 120000);
    if (solved.solved && solved.moves >= 4) return rows;
  }
  return SOKOBAN_LEVELS[Math.min(SOKOBAN_LEVELS.length - 1, index % SOKOBAN_LEVELS.length)];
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
