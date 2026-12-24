import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SOKOBAN_LEVELS,
  SOKOBAN_MODES,
  cloneSokobanState,
  generateSokobanRows,
  isSokobanSolved,
  moveSokoban,
  parseSokobanLevel,
  sokobanCellKind,
  sokobanLevelForMode,
  sokobanModeConfig,
  solveSokoban,
} from '../src/logic/sokoban.js';

function seededRng(seed = 424242) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('every level is rectangular, has one player, and equal boxes and goals', () => {
  assert.equal(SOKOBAN_LEVELS.length, 10);
  for (const rows of SOKOBAN_LEVELS) {
    const widths = new Set(rows.map((row) => row.length));
    assert.equal(widths.size, 1);
    const state = parseSokobanLevel(rows);
    assert.ok(state.player);
    assert.equal(state.boxes.size, state.goals.size);
    assert.ok(state.boxes.size >= 1);
  }
});

test('every level can be solved by the BFS solver', () => {
  for (let i = 0; i < SOKOBAN_LEVELS.length; i += 1) {
    const result = solveSokoban(SOKOBAN_LEVELS[i]);
    assert.equal(result.solved, true, `level ${i + 1} is unsolvable`);
    assert.ok(result.moves > 0);
  }
});

test('walls block the player and pushes into walls are rejected', () => {
  const state = parseSokobanLevel([
    '#####',
    '#@$ #',
    '#   #',
    '#####',
  ]);
  assert.equal(moveSokoban(state, 'up'), null);
  const pushed = moveSokoban(state, 'right');
  assert.equal(pushed.player.c, 2);
  assert.equal(pushed.boxes.has('1,3'), true);
  assert.equal(pushed.pushes, 1);
  const wallPush = parseSokobanLevel([
    '#####',
    '#@$##',
    '#   #',
    '#####',
  ]);
  assert.equal(moveSokoban(wallPush, 'right'), null);
});

test('moving without pushing is counted but does not increase pushes', () => {
  const state = parseSokobanLevel([
    '#####',
    '#@  #',
    '# $.#',
    '#####',
  ]);
  const moved = moveSokoban(state, 'right');
  assert.equal(moved.moves, 1);
  assert.equal(moved.pushes, 0);
  assert.equal(moved.player.c, 2);
});

test('a box on every goal is a win, and a box off-goal is not', () => {
  const state = parseSokobanLevel([
    '#####',
    '# *@#',
    '#   #',
    '#####',
  ]);
  assert.equal(isSokobanSolved(state), true);
  const moved = moveSokoban(state, 'left');
  assert.equal(isSokobanSolved(moved), false);
});

test('cell kinds distinguish boxes on goals, players, walls and floor', () => {
  const state = parseSokobanLevel([
    '#####',
    '#+$.#',
    '#   #',
    '#####',
  ]);
  assert.equal(sokobanCellKind(state, 0, 0), 'wall');
  assert.equal(sokobanCellKind(state, 1, 1), 'player-goal');
  assert.equal(sokobanCellKind(state, 1, 2), 'box');
  assert.equal(sokobanCellKind(state, 1, 3), 'goal');
  assert.equal(sokobanCellKind(state, 2, 2), 'floor');
});

test('cloning a state makes independent sets and player coordinates', () => {
  const state = parseSokobanLevel([
    '#####',
    '#@$.#',
    '#   #',
    '#####',
  ]);
  const copy = cloneSokobanState(state);
  copy.boxes.add('2,2');
  copy.player.c = 99;
  assert.equal(state.boxes.has('2,2'), false);
  assert.equal(state.player.c, 1);
  assert.equal(sokobanModeConfig('easy').levelCount, 999);
  assert.equal(sokobanModeConfig('standard').levelCount, 999);
});

test('sokoban generates verified endless rooms after the ten handcrafted levels', () => {
  for (const index of [10, 50, 200]) {
    const rows = generateSokobanRows(index, seededRng(index * 13 + 7));
    const state = parseSokobanLevel(rows);
    assert.ok(state.player);
    assert.equal(state.boxes.size, state.goals.size);
    assert.equal(isSokobanSolved(state), false);
    const result = solveSokoban(rows, 150000);
    assert.equal(result.solved, true, `generated level ${index + 1} should be solvable`);
    assert.ok(result.moves >= 4);
  }
  const state = sokobanLevelForMode('standard', 25);
  assert.ok(state.player);
  assert.equal(state.boxes.size, state.goals.size);
});
