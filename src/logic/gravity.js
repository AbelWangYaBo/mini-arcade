export const GRAVITY_ROWS = 6;
export const GRAVITY_COLS = 6;

export const GRAVITY_KINDS = {
  jade: { name: '青苔', base: '#69b496', dark: '#2d6d58', ink: '#173e33' },
  coral: { name: '珊瑚', base: '#e77b5d', dark: '#9f452f', ink: '#4c1f16' },
  amber: { name: '琥珀', base: '#e8bb54', dark: '#9a741f', ink: '#493711' },
  aqua: { name: '湖蓝', base: '#66a9c0', dark: '#2f6179', ink: '#163441' },
  violet: { name: '紫晶', base: '#9c83ca', dark: '#584180', ink: '#2c1e49', special: 'cross' },
  ember: { name: '熔橙', base: '#dc7043', dark: '#8b3e1c', ink: '#431b0b', special: 'blast' },
};

export const GRAVITY_NORMAL_KINDS = ['jade', 'coral', 'amber', 'aqua'];
export const GRAVITY_SPECIAL_KINDS = ['violet', 'ember'];

export const GRAVITY_MODES = {
  easy: { name: '轻松', moves: 26, target: 2000 },
  standard: { name: '挑战', moves: 20, target: 3000 },
};

function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

function makeTile(kind, rng) {
  if (kind === 'violet' || kind === 'ember') {
    return { kind, special: GRAVITY_KINDS[kind].special };
  }
  return { kind, special: null };
}

function randomTile(rng, allowSpecial = true) {
  if (allowSpecial && rng() < 0.12) return makeTile(pick(GRAVITY_SPECIAL_KINDS, rng), rng);
  return makeTile(pick(GRAVITY_NORMAL_KINDS, rng), rng);
}

export function createGravityBoard(rng = Math.random) {
  const board = Array.from({ length: GRAVITY_ROWS }, () =>
    Array.from({ length: GRAVITY_COLS }, () => []),
  );
  let specialCount = 0;
  for (let r = 0; r < GRAVITY_ROWS; r += 1) {
    for (let c = 0; c < GRAVITY_COLS; c += 1) {
      const depth = 1 + (rng() < 0.82 ? 1 : 0) + (rng() < 0.34 ? 1 : 0);
      for (let d = 0; d < depth; d += 1) {
        const tile = randomTile(rng);
        if (tile.special) specialCount += 1;
        board[r][c].push(tile);
      }
    }
  }
  // Guarantee a few special tiles so the layered rules show up in a short session.
  let guard = 0;
  while (specialCount < 5 && guard < 200) {
    guard += 1;
    const r = Math.floor(rng() * GRAVITY_ROWS);
    const c = Math.floor(rng() * GRAVITY_COLS);
    const stack = board[r][c];
    if (!stack.length) continue;
    const index = Math.floor(rng() * stack.length);
    if (stack[index].special) continue;
    const kind = specialCount % 2 === 0 ? 'violet' : 'ember';
    stack[index] = makeTile(kind, rng);
    specialCount += 1;
  }
  return board;
}

export function cloneGravityBoard(board) {
  return board.map((row) => row.map((stack) => stack.map((tile) => ({ ...tile }))));
}

export function getTopTile(board, r, c) {
  const stack = board[r]?.[c];
  return stack && stack.length ? stack[stack.length - 1] : null;
}

function inBounds(r, c) {
  return r >= 0 && r < GRAVITY_ROWS && c >= 0 && c < GRAVITY_COLS;
}

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function findGravityGroup(board, r, c) {
  const start = getTopTile(board, r, c);
  if (!start) return [];
  const seen = new Set([`${r},${c}`]);
  const queue = [[r, c]];
  const group = [];
  while (queue.length) {
    const [cr, cc] = queue.shift();
    group.push({ r: cr, c: cc });
    for (const [dr, dc] of DIRS) {
      const nr = cr + dr;
      const nc = cc + dc;
      const key = `${nr},${nc}`;
      if (!inBounds(nr, nc) || seen.has(key)) continue;
      const tile = getTopTile(board, nr, nc);
      if (!tile || tile.kind !== start.kind) continue;
      seen.add(key);
      queue.push([nr, nc]);
    }
  }
  return group.length >= 2 ? group : [];
}

export function getAllGravityGroups(board) {
  const seen = new Set();
  const groups = [];
  for (let r = 0; r < GRAVITY_ROWS; r += 1) {
    for (let c = 0; c < GRAVITY_COLS; c += 1) {
      const key = `${r},${c}`;
      if (seen.has(key)) continue;
      const group = findGravityGroup(board, r, c);
      if (group.length) {
        for (const cell of group) seen.add(`${cell.r},${cell.c}`);
        groups.push(group);
      } else {
        seen.add(key);
      }
    }
  }
  return groups;
}

export function hasGravityMove(board) {
  return getAllGravityGroups(board).length > 0;
}

function clearWave(board, seedCells) {
  const queue = seedCells.map(({ r, c }) => ({ r, c }));
  const processed = new Set();
  const cleared = [];
  let specials = 0;
  while (queue.length) {
    const { r, c } = queue.shift();
    if (!inBounds(r, c)) continue;
    const key = `${r},${c}`;
    if (processed.has(key)) continue;
    const stack = board[r][c];
    if (!stack || !stack.length) continue;
    const tile = stack.pop();
    processed.add(key);
    cleared.push({ r, c, tile: { ...tile } });
    if (tile.special === 'blast') {
      specials += 1;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          if (inBounds(r + dr, c + dc)) queue.push({ r: r + dr, c: c + dc });
        }
      }
    } else if (tile.special === 'cross') {
      specials += 1;
      for (let cc = 0; cc < GRAVITY_COLS; cc += 1) queue.push({ r, c: cc });
      for (let rr = 0; rr < GRAVITY_ROWS; rr += 1) queue.push({ r: rr, c });
    }
  }
  return { cleared, specials };
}

function scoreCleared(cleared, specials, combo) {
  return (cleared * 20 + specials * 15) * combo;
}

function resolveChains(board, comboStart, firstCleared, firstSpecials) {
  const allCleared = [...firstCleared];
  let specials = firstSpecials;
  let gained = scoreCleared(firstCleared.length, firstSpecials, comboStart);
  let chains = 0;
  let maxCombo = comboStart;
  let changed = firstCleared
    .filter((cell) => board[cell.r][cell.c].length > 0)
    .map(({ r, c }) => ({ r, c }));
  let guard = 0;
  while (guard < 24 && changed.length) {
    guard += 1;
    // Only groups that include a newly exposed tile are chain reactions.
    // Pre-existing groups elsewhere on the board stay put until the player clicks them.
    const groups = [];
    const groupKeys = new Set();
    for (const cell of changed) {
      const group = findGravityGroup(board, cell.r, cell.c);
      if (!group.length) continue;
      const key = group
        .map((item) => `${item.r},${item.c}`)
        .sort()
        .join('|');
      if (groupKeys.has(key)) continue;
      groupKeys.add(key);
      groups.push(group);
    }
    if (!groups.length) break;
    const seeds = [];
    const seedKeys = new Set();
    for (const group of groups) {
      for (const cell of group) {
        const key = `${cell.r},${cell.c}`;
        if (!seedKeys.has(key)) {
          seedKeys.add(key);
          seeds.push(cell);
        }
      }
    }
    const result = clearWave(board, seeds);
    if (!result.cleared.length) break;
    chains += 1;
    const combo = Math.min(comboStart + chains, 6);
    maxCombo = Math.max(maxCombo, combo);
    gained += scoreCleared(result.cleared.length, result.specials, combo);
    specials += result.specials;
    allCleared.push(...result.cleared);
    changed = result.cleared
      .filter((cell) => board[cell.r][cell.c].length > 0)
      .map(({ r, c }) => ({ r, c }));
  }
  return { gained, cleared: allCleared, specials, chains, maxCombo };
}

export function resolveGravitySelection(board, r, c) {
  const group = findGravityGroup(board, r, c);
  if (group.length < 2) return null;
  const next = cloneGravityBoard(board);
  const first = clearWave(next, group);
  const rest = resolveChains(next, 1, first.cleared, first.specials);
  return {
    board: next,
    gained: rest.gained,
    cleared: rest.cleared,
    specials: rest.specials,
    chains: rest.chains,
    maxCombo: rest.maxCombo,
    burstGain: rest.cleared.length * 2 + rest.specials * 8,
    groupSize: group.length,
  };
}

function mostCommonTopKind(board) {
  const counts = new Map();
  for (let r = 0; r < GRAVITY_ROWS; r += 1) {
    for (let c = 0; c < GRAVITY_COLS; c += 1) {
      const tile = getTopTile(board, r, c);
      if (!tile) continue;
      counts.set(tile.kind, (counts.get(tile.kind) || 0) + 1);
    }
  }
  let best = null;
  let bestCount = 0;
  for (const [kind, count] of counts) {
    if (count > bestCount) {
      best = kind;
      bestCount = count;
    }
  }
  return best;
}

export function resolveGravityBurst(board) {
  const kind = mostCommonTopKind(board);
  if (!kind) return null;
  const next = cloneGravityBoard(board);
  const seeds = [];
  for (let r = 0; r < GRAVITY_ROWS; r += 1) {
    for (let c = 0; c < GRAVITY_COLS; c += 1) {
      const tile = getTopTile(next, r, c);
      if (tile && tile.kind === kind) seeds.push({ r, c });
    }
  }
  const first = clearWave(next, seeds);
  const rest = resolveChains(next, 1, first.cleared, first.specials);
  return {
    board: next,
    gained: rest.gained,
    cleared: rest.cleared,
    specials: rest.specials,
    chains: rest.chains,
    maxCombo: rest.maxCombo,
    chosenKind: kind,
    groupSize: seeds.length,
  };
}

export function shuffleGravityTop(board, rng = Math.random) {
  const tops = [];
  const slots = [];
  for (let r = 0; r < GRAVITY_ROWS; r += 1) {
    for (let c = 0; c < GRAVITY_COLS; c += 1) {
      const stack = board[r][c];
      if (stack.length) {
        tops.push(stack.pop());
        slots.push([r, c]);
      }
    }
  }
  for (let i = tops.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [tops[i], tops[j]] = [tops[j], tops[i]];
  }
  for (let i = 0; i < slots.length; i += 1) {
    const [r, c] = slots[i];
    board[r][c].push(tops[i]);
  }
  return board;
}

export function ensureGravityMove(board, rng = Math.random) {
  if (hasGravityMove(board)) return { board, changed: false, refilled: false };
  // Try shuffling the exposed layer first.
  let next = shuffleGravityTop(cloneGravityBoard(board), rng);
  if (hasGravityMove(next)) return { board: next, changed: true, refilled: false };
  // If the board is nearly empty, add a new layer of stardust.
  for (let r = 0; r < GRAVITY_ROWS; r += 1) {
    for (let c = 0; c < GRAVITY_COLS; c += 1) {
      if (next[r][c].length) next[r][c].push(randomTile(rng, rng() < 0.1));
    }
  }
  if (!hasGravityMove(next)) {
    next = shuffleGravityTop(next, rng);
  }
  if (!hasGravityMove(next)) {
    // Last resort for a dead board: guarantee a pair of neighbours.
    next[0][0].push({ kind: 'jade', special: null });
    next[0][1].push({ kind: 'jade', special: null });
  }
  return { board: next, changed: true, refilled: true };
}

export function gravityTopCount(board) {
  let count = 0;
  for (const row of board) {
    for (const stack of row) {
      if (stack.length) count += 1;
    }
  }
  return count;
}

export function gravityTotalTiles(board) {
  let count = 0;
  for (const row of board) {
    for (const stack of row) count += stack.length;
  }
  return count;
}
