import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATCHPARK_COLORS,
  MATCHPARK_DELTAS,
  MATCHPARK_DIRS,
  MATCHPARK_LEVEL_TOTAL,
  MATCHPARK_MAX_HINTS,
  MATCHPARK_MODES,
  MATCHPARK_SCORE,
  MATCHPARK_SIZE,
  MATCHPARK_SLOT_CAPACITY,
  applyMatchParkExit,
  buildMatchParkLevel,
  cloneMatchParkState,
  createMatchParkState,
  findMatchParkHint,
  matchParkCellIndex,
  matchParkColorCounts,
  matchParkCountRemaining,
  matchParkHintsLeft,
  matchParkLevelBonus,
  matchParkLevelConfig,
  matchParkLevelTotal,
  matchParkModeConfig,
  matchParkPathClear,
  matchParkRemainingColorCounts,
  matchParkRemovableIds,
  matchParkSlotColorCounts,
  matchParkTripleScore,
  matchParkWouldFail,
  solveMatchPark,
  spendMatchParkHint,
} from '../src/logic/matchpark.js';

function seededRng(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function levelRng(mode, levelIndex, seed = 0x9e3779b9) {
  return seededRng((seed ^ Math.imul(levelIndex + 1, 2654435761)) >>> 0 ^ (mode === 'standard' ? 0x1234567 : 0));
}

/** 用 [r, c, color, dir] 列表手工搭一个小关卡。 */
function makeLevel(cells, options = {}) {
  const size = options.size || MATCHPARK_SIZE;
  const grid = Array.from({ length: size }, () => Array(size).fill(-1));
  const cars = cells.map(([r, c, color, dir], id) => {
    assert.equal(grid[r][c], -1, `cell ${r},${c} used twice`);
    grid[r][c] = id;
    return { id, r, c, color, dir };
  });
  return {
    mode: options.mode || 'easy',
    levelIndex: options.levelIndex ?? 0,
    levelTotal: options.levelTotal ?? MATCHPARK_LEVEL_TOTAL,
    size,
    cars,
    grid,
    count: cars.length,
    total: cars.length,
    hints: options.hints ?? MATCHPARK_MAX_HINTS,
    assist: options.assist ?? true,
  };
}

function playSequence(state, ids) {
  let current = state;
  const results = [];
  for (const id of ids) {
    const result = applyMatchParkExit(current, id);
    assert.equal(result.changed, true, `exit ${id} should be legal`);
    current = result.state;
    results.push(result);
  }
  return { state: current, results };
}

/** 12 辆全可驶出的车：第一行 6 辆朝上，最后一行 6 辆朝下。 */
function allRemovableLevel() {
  const row0 = [0, 0, 1, 1, 2, 2];
  const row5 = [3, 3, 0, 1, 2, 3];
  const cells = [];
  for (let c = 0; c < 6; c += 1) cells.push([0, c, row0[c], 'up']);
  for (let c = 0; c < 6; c += 1) cells.push([5, c, row5[c], 'down']);
  return makeLevel(cells);
}

function replaySolution(level, order = level.solution) {
  let state = createMatchParkState(level);
  for (const id of order) {
    const result = applyMatchParkExit(state, id);
    assert.equal(result.changed, true, `car ${id} should be removable during replay`);
    assert.ok(result.state.slots.length <= MATCHPARK_SLOT_CAPACITY, 'replay must never overflow');
    state = result.state;
  }
  return state;
}

/* ------------------------------------------------------------------ */

test('matchpark is a 6×6, 4-color, 7-slot, 999-level game with easy/standard modes', () => {
  assert.equal(MATCHPARK_SIZE, 6);
  assert.equal(MATCHPARK_COLORS, 4);
  assert.equal(MATCHPARK_SLOT_CAPACITY, 7);
  assert.equal(MATCHPARK_LEVEL_TOTAL, 999);
  assert.equal(MATCHPARK_MAX_HINTS, 3);
  assert.equal(matchParkLevelTotal(), 999);
  assert.deepEqual(MATCHPARK_DIRS, ['up', 'right', 'down', 'left']);
  for (const dir of MATCHPARK_DIRS) {
    assert.equal(MATCHPARK_DELTAS[dir].length, 2);
  }

  assert.equal(MATCHPARK_MODES.easy.name, '轻松');
  assert.equal(MATCHPARK_MODES.standard.name, '挑战');
  assert.equal(MATCHPARK_MODES.easy.hints, 3);
  assert.equal(MATCHPARK_MODES.standard.hints, 3);
  assert.equal(matchParkModeConfig('standard'), MATCHPARK_MODES.standard);
  assert.equal(matchParkModeConfig('easy'), MATCHPARK_MODES.easy);
  assert.equal(matchParkModeConfig('unknown'), MATCHPARK_MODES.easy);

  // 轻松：车更少、生成解的等位压力更小，并且打开「会溢出」预警。
  assert.ok(MATCHPARK_MODES.standard.startCars > MATCHPARK_MODES.easy.startCars);
  assert.ok(MATCHPARK_MODES.standard.maxCars > MATCHPARK_MODES.easy.maxCars);
  assert.ok(MATCHPARK_MODES.standard.maxSlotUse > MATCHPARK_MODES.easy.maxSlotUse);
  assert.equal(MATCHPARK_MODES.easy.assist, true);
  assert.equal(MATCHPARK_MODES.standard.assist, false);

  assert.equal(matchParkLevelConfig('easy', 0).count, 12);
  assert.equal(matchParkLevelConfig('standard', 0).count, 15);
  assert.equal(matchParkLevelConfig('easy', 998).count, 24);
  assert.equal(matchParkLevelConfig('standard', 998).count, 30);
  assert.equal(matchParkLevelConfig('easy', -5).levelIndex, 0);
  assert.equal(matchParkLevelConfig('easy', 5000).levelIndex, 998);
  assert.equal(matchParkLevelConfig('standard', 'abc').levelIndex, 0);
  assert.equal(matchParkLevelConfig('nope', 10).mode, 'easy');

  let previousEasy = 0;
  let previousStandard = 0;
  for (let index = 0; index < MATCHPARK_LEVEL_TOTAL; index += 1) {
    const easy = matchParkLevelConfig('easy', index);
    const standard = matchParkLevelConfig('standard', index);
    assert.equal(easy.size, 6);
    assert.equal(easy.colors, 4);
    assert.ok(easy.count % 3 === 0, `easy count at ${index}`);
    assert.ok(standard.count % 3 === 0, `standard count at ${index}`);
    assert.ok(easy.count >= 12 && easy.count <= 24);
    assert.ok(standard.count >= 15 && standard.count <= 30);
    assert.ok(standard.count >= easy.count, `standard >= easy at ${index}`);
    assert.ok(easy.count >= previousEasy, 'easy count never shrinks');
    assert.ok(standard.count >= previousStandard, 'standard count never shrinks');
    previousEasy = easy.count;
    previousStandard = standard.count;
  }
});

test('level generation: 4 colors, counts are multiples of 3, cars fit the 6×6 grid', () => {
  for (const mode of ['easy', 'standard']) {
    for (const levelIndex of [0, 1, 15, 16, 48, 80, 200, 500, 998]) {
      for (let seed = 1; seed <= 4; seed += 1) {
        const level = buildMatchParkLevel(mode, levelIndex, seededRng(seed * 977 + levelIndex));
        const config = matchParkLevelConfig(mode, levelIndex);
        assert.equal(level.mode, mode);
        assert.equal(level.levelIndex, levelIndex);
        assert.equal(level.levelTotal, 999);
        assert.equal(level.size, 6);
        assert.equal(level.cars.length, level.total);
        assert.equal(level.total, level.count);
        assert.ok(level.count % 3 === 0);
        assert.ok(level.count <= config.count);
        assert.ok(level.count >= 12);
        assert.ok(level.grid.length === 6 && level.grid.every((row) => row.length === 6));

        const seenCells = new Set();
        const seenIds = new Set();
        for (const car of level.cars) {
          assert.ok(Number.isInteger(car.id));
          assert.equal(seenIds.has(car.id), false);
          seenIds.add(car.id);
          assert.ok(car.r >= 0 && car.r < 6 && car.c >= 0 && car.c < 6);
          const cellKey = `${car.r},${car.c}`;
          assert.equal(seenCells.has(cellKey), false, 'no two cars share a cell');
          seenCells.add(cellKey);
          assert.ok(MATCHPARK_DIRS.includes(car.dir));
          assert.ok(Number.isInteger(car.color) && car.color >= 0 && car.color < 4);
          assert.equal(level.grid[car.r][car.c], car.id);
        }
        assert.equal(matchParkCountRemaining(createMatchParkState(level)), level.total);

        const counts = matchParkColorCounts(level.cars);
        assert.deepEqual(level.colorCounts, counts);
        assert.equal(counts.reduce((sum, value) => sum + value, 0), level.total);
        for (const color of [0, 1, 2, 3]) {
          assert.ok(counts[color] >= 3, `${mode} L${levelIndex + 1}: color ${color} present`);
          assert.equal(counts[color] % 3, 0, `${mode} L${levelIndex + 1}: color ${color} multiple of 3`);
        }

        assert.ok(Array.isArray(level.solution));
        assert.equal(level.solution.length, level.total);
        assert.deepEqual([...level.solution].sort((a, b) => a - b), [...seenIds].sort((a, b) => a - b));
        assert.ok(matchParkRemovableIds(createMatchParkState(level)).length > 0);
      }
    }
  }
});

test('the generator guarantees a clearing order for all 999 levels in both modes', () => {
  for (const mode of ['easy', 'standard']) {
    for (let levelIndex = 0; levelIndex < MATCHPARK_LEVEL_TOTAL; levelIndex += 1) {
      const level = buildMatchParkLevel(mode, levelIndex, levelRng(mode, levelIndex));
      const config = matchParkLevelConfig(mode, levelIndex);
      assert.equal(level.count, config.count, `${mode} L${levelIndex + 1} count`);
      assert.equal(level.solution.length, level.count);

      // 反向放置给出的清场顺序：逐步合法、等位区永不溢出、最终清空。
      let state = createMatchParkState(level);
      let maxSlots = 0;
      let earned = 0;
      for (const id of level.solution) {
        const result = applyMatchParkExit(state, id);
        assert.equal(result.changed, true, `${mode} L${levelIndex + 1}: solution move ${id} blocked`);
        assert.ok(result.state.slots.length <= MATCHPARK_SLOT_CAPACITY);
        maxSlots = Math.max(maxSlots, result.state.slots.length);
        earned += result.gain;
        state = result.state;
      }
      assert.equal(state.phase, 'won', `${mode} L${levelIndex + 1} should be won`);
      assert.equal(state.slots.length, 0);
      assert.equal(state.removed.length, level.count);
      assert.equal(state.clearedTriples, level.count / 3);
      assert.equal(state.score, earned);
      assert.ok(earned >= level.count * MATCHPARK_SCORE.exit + (level.count / 3) * MATCHPARK_SCORE.triple);
      assert.ok(earned <= level.count * MATCHPARK_SCORE.exit + (level.count / 3) * matchParkTripleScore(3) + matchParkLevelBonus(levelIndex, 0, 999));
      assert.ok(maxSlots <= config.maxSlotUse, `${mode} L${levelIndex + 1}: solution respects maxSlotUse`);

      // 求解器也能找到一条清场顺序（不依赖生成时记录的那一条）。
      const solved = solveMatchPark(createMatchParkState(level));
      assert.equal(solved.solved, true, `${mode} L${levelIndex + 1} should be solvable`);
      assert.equal(solved.order.length, level.count);
      assert.equal(solved.aborted, false);
      const solvedState = replaySolution(level, solved.order);
      assert.equal(solvedState.phase, 'won');
      assert.equal(solvedState.slots.length, 0);
    }
  }
});

test('a car leaves only when its forward path to the boundary is clear', () => {
  const level = makeLevel([
    [0, 0, 0, 'right'], // 0: blocked by car 1
    [0, 2, 1, 'up'], // 1: clear (row 0, pointing out)
    [1, 1, 2, 'left'], // 2: clear
    [2, 3, 3, 'down'], // 3: blocked by car 4
    [4, 3, 0, 'right'], // 4: clear (blocks car 3)
    [5, 5, 1, 'left'], // 5: clear
  ]);
  const state = createMatchParkState(level);
  assert.equal(matchParkRemovableIds(state).join(','), '1,2,4,5');
  assert.equal(matchParkPathClear(state.grid, 0, 0, 'right'), false);
  assert.equal(matchParkPathClear(state.grid, 0, 0, 'up'), true);
  assert.equal(matchParkPathClear(state.grid, 0, 2, 'up'), true);
  assert.equal(matchParkPathClear(state.grid, 1, 1, 'left'), true);
  assert.equal(matchParkPathClear(state.grid, 2, 3, 'down'), false);
  assert.equal(matchParkPathClear(state.grid, 4, 3, 'right'), true);
  assert.equal(matchParkPathClear(state.grid, 5, 5, 'left'), true);
  assert.equal(matchParkCellIndex(state, 3), 2 * 6 + 3);

  // 被挡住：不能驶出，状态原样返回，也不改传入的 state。
  const snapshot = JSON.stringify(state);
  const blocked = applyMatchParkExit(state, 0);
  assert.equal(blocked.changed, false);
  assert.equal(blocked.reason, 'blocked');
  assert.equal(blocked.state, state);
  assert.equal(JSON.stringify(state), snapshot);

  // 先放走挡路的 1，0 就可以走了。
  const afterOne = applyMatchParkExit(state, 1);
  assert.equal(afterOne.changed, true);
  assert.equal(afterOne.state.grid[0][2], -1);
  assert.deepEqual(matchParkRemovableIds(afterOne.state), [0, 2, 4, 5]);
  assert.equal(applyMatchParkExit(afterOne.state, 0).changed, true);

  // 3 被 4 挡住；4 驶出后 3 才畅通。
  assert.equal(applyMatchParkExit(state, 3).changed, false);
  const afterFour = applyMatchParkExit(state, 4);
  assert.equal(afterFour.changed, true);
  assert.ok(matchParkRemovableIds(afterFour.state).includes(3));
  assert.equal(applyMatchParkExit(afterFour.state, 3).changed, true);

  // 非法输入。
  assert.equal(applyMatchParkExit(state, 99).changed, false);
  assert.equal(applyMatchParkExit(state, 99).reason, 'invalid');
  const empty = applyMatchParkExit(state, 1).state;
  assert.equal(applyMatchParkExit(empty, 1).changed, false);
  assert.equal(applyMatchParkExit(empty, 1).reason, 'invalid');
});

test('three same-color cars in the waiting bay clear at once and score', () => {
  const level = makeLevel([
    [0, 0, 0, 'up'],
    [0, 1, 0, 'up'],
    [0, 2, 0, 'up'],
    [5, 0, 1, 'down'],
    [5, 1, 1, 'down'],
    [5, 2, 1, 'down'],
  ]);
  let state = createMatchParkState(level);

  const first = applyMatchParkExit(state, 0);
  assert.equal(first.changed, true);
  assert.equal(first.cleared, null);
  assert.equal(first.state.slots.length, 1);
  assert.equal(first.gain, 10);
  assert.equal(first.state.score, 10);
  assert.equal(first.state.phase, 'playing');
  state = first.state;

  const second = applyMatchParkExit(state, 1);
  assert.equal(second.cleared, null);
  assert.equal(second.state.slots.length, 2);
  assert.equal(second.state.score, 20);
  state = second.state;

  const third = applyMatchParkExit(state, 2);
  assert.equal(third.changed, true);
  assert.ok(third.cleared);
  assert.equal(third.cleared.color, 0);
  assert.deepEqual(third.cleared.ids, [0, 1, 2]);
  assert.equal(third.cleared.score, 100);
  assert.equal(third.clearedCount, 1);
  assert.equal(third.gain, 110);
  assert.equal(third.state.slots.length, 0);
  assert.equal(third.state.score, 130);
  assert.equal(third.state.clearedTriples, 1);
  assert.equal(third.state.clearedIds.length, 3);
  assert.equal(third.state.phase, 'playing');
  assert.equal(third.state.combo, 1);
  state = third.state;

  const fourth = applyMatchParkExit(state, 3);
  const fifth = applyMatchParkExit(fourth.state, 4);
  assert.equal(fourth.cleared, null);
  assert.equal(fifth.state.slots.length, 2);
  const sixth = applyMatchParkExit(fifth.state, 5);
  assert.equal(sixth.won, true);
  assert.equal(sixth.state.phase, 'won');
  assert.equal(sixth.state.slots.length, 0);
  assert.equal(sixth.state.clearedTriples, 2);
  assert.equal(sixth.state.combo, 1);
  assert.equal(sixth.winBonus, matchParkLevelBonus(0, 0, 999));
  assert.equal(sixth.winBonus, 120);
  assert.equal(sixth.state.score, 130 + 10 + 10 + 10 + 100 + 120);
  assert.equal(sixth.state.score, 380);
  assert.equal(sixth.gain, 10 + 100 + 120);
});

test('a triple removes only same-color cars and keeps the remaining waiting order', () => {
  const level = makeLevel([
    [0, 0, 0, 'up'], // 0: A
    [0, 1, 1, 'up'], // 1: B
    [0, 2, 0, 'up'], // 2: A
    [0, 3, 2, 'up'], // 3: C
    [0, 4, 0, 'up'], // 4: A
    [5, 0, 1, 'down'], // 5: B
    [5, 1, 2, 'down'], // 6: C
    [5, 2, 3, 'down'], // 7: D
    [5, 3, 3, 'down'], // 8: D
    [5, 4, 3, 'down'], // 9: D
  ]);
  let state = createMatchParkState(level);
  const result = playSequence(state, [0, 1, 2, 3, 4]);
  state = result.state;
  const last = result.results[4];
  assert.equal(last.cleared.color, 0);
  assert.deepEqual(last.cleared.ids, [0, 2, 4]);
  assert.deepEqual(last.state.slots.map((slot) => slot.color), [1, 2]);
  assert.deepEqual(last.state.slots.map((slot) => slot.id), [1, 3]);
  assert.equal(matchParkSlotColorCounts(last.state).join(','), '0,1,1,0');
  assert.equal(matchParkRemainingColorCounts(last.state).join(','), '0,1,1,3');
});

test('back-to-back triples build a combo, and a non-clearing exit resets it', () => {
  assert.equal(matchParkTripleScore(1), 100);
  assert.equal(matchParkTripleScore(2), 150);
  assert.equal(matchParkTripleScore(3), 200);
  assert.equal(matchParkTripleScore(0), 100);

  const cells = [];
  // row 0: A A B B B A ; row 5: C C C D D D
  [0, 0, 1, 1, 1, 0].forEach((color, c) => cells.push([0, c, color, 'up']));
  [2, 2, 2, 3, 3, 3].forEach((color, c) => cells.push([5, c, color, 'down']));
  const level = makeLevel(cells);
  let state = createMatchParkState(level);

  // A, A, B, B, B → B 三连（combo 1）
  let step = playSequence(state, [0, 1, 2, 3, 4]);
  state = step.state;
  let last = step.results[4];
  assert.equal(last.cleared.color, 1);
  assert.equal(last.cleared.score, 100);
  assert.equal(state.combo, 1);
  assert.equal(state.score, 5 * 10 + 100);

  // A → A 三连（combo 2，+150）
  const next = applyMatchParkExit(state, 5);
  assert.equal(next.cleared.color, 0);
  assert.equal(next.cleared.score, 150);
  assert.equal(next.state.combo, 2);
  assert.equal(next.state.bestCombo, 2);
  assert.equal(next.state.score, 50 + 100 + 10 + 150);
  state = next.state;

  // C 三连之前先插一辆 C：没有三连，combo 清零。
  state = playSequence(state, [6]).state;
  assert.equal(state.combo, 0);
  const c2 = applyMatchParkExit(state, 7);
  assert.equal(c2.cleared, null);
  assert.equal(c2.state.combo, 0);
  const c3 = applyMatchParkExit(c2.state, 8);
  assert.equal(c3.cleared.color, 2);
  assert.equal(c3.cleared.score, 100); // combo 1 again
  assert.equal(c3.state.combo, 1);
  state = c3.state;

  // D D D → 最后一辆三连 + 过关奖励。
  const d1 = applyMatchParkExit(state, 9);
  assert.equal(d1.state.combo, 0);
  const d2 = applyMatchParkExit(d1.state, 10);
  const d3 = applyMatchParkExit(d2.state, 11);
  assert.equal(d3.won, true);
  assert.equal(d3.cleared.score, 100);
  assert.equal(d3.winBonus, matchParkLevelBonus(0, 0, 999));
  assert.equal(d3.state.bestCombo, 2);
  assert.equal(d3.state.score, 50 + 100 + 10 + 150 + 10 + 10 + 10 + 100 + 10 + 10 + 10 + 100 + 120);
});

test('a triple at a full waiting bay frees space instead of failing', () => {
  const level = allRemovableLevel(); // ids 0..5 row 0, ids 6..11 row 5
  let state = createMatchParkState(level);
  // 0:A 1:A 2:B 3:B 4:C 5:C → 等位区 A2 B2 C2（6 个）
  state = playSequence(state, [0, 1, 2, 3, 4, 5]).state;
  assert.deepEqual(matchParkSlotColorCounts(state), [2, 2, 2, 0]);
  assert.equal(state.phase, 'playing');

  // 6:D → 等位区 7 个：A2 B2 C2 D1。还可以走，但只有能三连的颜色才安全。
  const seven = applyMatchParkExit(state, 6);
  state = seven.state;
  assert.equal(state.slots.length, 7);
  assert.equal(state.phase, 'playing');
  assert.equal(seven.failed, false);
  assert.deepEqual(matchParkSlotColorCounts(state), [2, 2, 2, 1]);
  assert.equal(matchParkWouldFail(state, 7), true, 'D 只有 1 辆在等位区，再放 D 会变 8 辆');
  assert.equal(matchParkWouldFail(state, 8), false, 'A 已有 2 辆，放进去会三连');
  assert.equal(matchParkWouldFail(state, 9), false);
  assert.equal(matchParkWouldFail(state, 10), false);
  assert.equal(matchParkWouldFail(state, 11), true);
  // 只能放能三连的车；放 A（8）不会溢出，反而清掉 3 辆。
  assert.ok(matchParkRemovableIds(state).includes(8));

  // 8:A → 三连，等位区从 7 → 5，不失败。
  const cleared = applyMatchParkExit(state, 8);
  assert.equal(cleared.changed, true);
  assert.equal(cleared.failed, false);
  assert.equal(cleared.cleared.color, 0);
  assert.deepEqual(matchParkSlotColorCounts(cleared.state), [0, 2, 2, 1]);
  assert.equal(cleared.state.slots.length, 5);
  assert.equal(cleared.state.phase, 'playing');

  // 继续清场：7:D → D2；9:B 三连；10:C 三连；11:D 三连并过关。
  state = playSequence(cleared.state, [7, 9, 10, 11]).state;
  assert.equal(state.phase, 'won');
  assert.equal(state.slots.length, 0);
  assert.equal(state.clearedTriples, 4);
});

test('an eighth waiting car without a triple fails the level', () => {
  const level = allRemovableLevel();
  let state = createMatchParkState(level, { score: 500 });
  assert.equal(state.baseScore, 500);
  state = playSequence(state, [0, 1, 2, 3, 4, 5]).state;
  const seven = applyMatchParkExit(state, 6);
  state = seven.state;
  assert.equal(state.slots.length, 7);
  assert.equal(state.phase, 'playing');

  const overflow = applyMatchParkExit(state, 7);
  assert.equal(overflow.changed, true);
  assert.equal(overflow.failed, true);
  assert.equal(overflow.won, false);
  assert.equal(overflow.winBonus, 0);
  assert.equal(overflow.state.phase, 'failed');
  assert.equal(overflow.state.slots.length, 8);
  assert.deepEqual(matchParkSlotColorCounts(overflow.state), [2, 2, 2, 2]);
  assert.equal(overflow.gain, MATCHPARK_SCORE.exit);
  assert.equal(overflow.state.score, 500 + 8 * MATCHPARK_SCORE.exit);
  assert.equal(overflow.state.combo, 0);
  assert.equal(matchParkCountRemaining(overflow.state), 4);

  // 失败后不再接受操作，也没有提示 / 解。
  assert.deepEqual(matchParkRemovableIds(overflow.state), []);
  assert.equal(applyMatchParkExit(overflow.state, 8).changed, false);
  assert.equal(applyMatchParkExit(overflow.state, 8).reason, 'over');
  assert.equal(findMatchParkHint(overflow.state), null);
  assert.equal(solveMatchPark(overflow.state).solved, false);

  // 重试本关时只回到本关起始分（不会把失败那 80 分算进去）。
  const retry = createMatchParkState(level, { score: 500 });
  assert.equal(retry.score, 500);
  assert.equal(retry.phase, 'playing');
  assert.equal(retry.slots.length, 0);
});

test('a blocked-in losing state (7 waiting, only unsafe moves) has no hint', () => {
  // 剩余 5 辆车：A(0,0)→ 被 D1(0,2)↑ 挡住；B(1,0)→ 被 D2(1,1)↓ 挡住；
  // C(2,0)↑ 被 B 挡住；D1、D2 可以驶出，但此时等位区是 A2 B2 C2 D1，放 D 会变 8 辆。
  const cells = [
    [0, 0, 0, 'right'], // 0: A remaining
    [1, 0, 1, 'right'], // 1: B remaining
    [2, 0, 2, 'up'], // 2: C remaining
    [0, 2, 3, 'up'], // 3: D1 remaining
    [1, 1, 3, 'down'], // 4: D2 remaining
    // 已驶出 / 已消除的 7 辆（不在 grid 里，只用于凑齐总颜色数）：
    [3, 0, 0, 'down'],
    [3, 1, 0, 'down'],
    [3, 2, 1, 'down'],
    [3, 3, 1, 'down'],
    [3, 4, 2, 'down'],
    [3, 5, 2, 'down'],
    [4, 5, 3, 'down'],
  ];
  const level = makeLevel(cells);
  const state = createMatchParkState(level);
  // 手动摆出「已驶出 7 辆、等位区 A2 B2 C2 D1」的局面（不经过 applyExit，因为要的就是被卡死的布局）。
  state.grid = Array.from({ length: 6 }, () => Array(6).fill(-1));
  for (const id of [0, 1, 2, 3, 4]) {
    const car = state.cars[id];
    state.grid[car.r][car.c] = car.id;
  }
  state.removed = [5, 6, 7, 8, 9, 10, 11];
  state.slots = [
    { id: 5, color: 0 },
    { id: 6, color: 0 },
    { id: 7, color: 1 },
    { id: 8, color: 1 },
    { id: 9, color: 2 },
    { id: 10, color: 2 },
    { id: 11, color: 3 },
  ];
  state.score = 70;
  state.baseScore = 0;

  assert.equal(state.phase, 'playing');
  assert.deepEqual(matchParkSlotColorCounts(state), [2, 2, 2, 1]);
  assert.equal(matchParkCountRemaining(state), 5);
  // 只有 D1、D2 能动；A/B/C 都被挡住。
  assert.deepEqual(matchParkRemovableIds(state), [3, 4]);
  assert.equal(matchParkWouldFail(state, 3), true);
  assert.equal(matchParkWouldFail(state, 4), true);

  const solved = solveMatchPark(state);
  assert.equal(solved.solved, false);
  assert.deepEqual(solved.order, []);
  assert.equal(findMatchParkHint(state), null);

  // 硬走 D 就会溢出失败；重来本关才能重获生机。
  const fail = applyMatchParkExit(state, 3);
  assert.equal(fail.failed, true);
  assert.equal(fail.state.phase, 'failed');
  assert.equal(fail.state.slots.length, 8);

  // 而同一个关卡从开局重新打，是有解的。
  const fresh = createMatchParkState(level);
  assert.equal(solveMatchPark(fresh).solved, true);
});

test('hints always point at a removable, non-failing car and lead to a clear', () => {
  for (const mode of ['easy', 'standard']) {
    for (const levelIndex of [0, 17, 44, 81, 250]) {
      for (let seed = 1; seed <= 3; seed += 1) {
        const level = buildMatchParkLevel(mode, levelIndex, seededRng(seed * 313 + levelIndex));
        let state = createMatchParkState(level);
        let guard = 0;
        while (state.phase === 'playing' && guard < 100) {
          guard += 1;
          const hint = findMatchParkHint(state);
          assert.notEqual(hint, null, `${mode} L${levelIndex + 1}: hint should exist`);
          assert.ok(matchParkRemovableIds(state).includes(hint), 'hint must be removable');
          assert.equal(matchParkWouldFail(state, hint), false, 'hint must not overflow');
          const result = applyMatchParkExit(state, hint);
          assert.equal(result.changed, true);
          state = result.state;
        }
        assert.equal(state.phase, 'won');
        assert.equal(state.slots.length, 0);
      }
    }
  }
});

test('solver also works from deviated states (random legal moves, then finish with hints)', () => {
  for (const mode of ['easy', 'standard']) {
    for (const levelIndex of [2, 33, 70]) {
      const level = buildMatchParkLevel(mode, levelIndex, seededRng(levelIndex * 17 + 5));
      for (let trial = 1; trial <= 6; trial += 1) {
        const walkRng = seededRng(trial * 7919 + levelIndex);
        let state = createMatchParkState(level);
        const steps = 1 + Math.floor(walkRng() * Math.min(8, level.total - 1));
        for (let step = 0; step < steps && state.phase === 'playing'; step += 1) {
          const removable = matchParkRemovableIds(state);
          if (!removable.length) break;
          const safe = removable.filter((id) => !matchParkWouldFail(state, id));
          const pool = safe.length && walkRng() < 0.75 ? safe : removable;
          const pick = pool[Math.floor(walkRng() * pool.length)];
          state = applyMatchParkExit(state, pick).state;
        }
        if (state.phase !== 'playing') continue;
        const solved = solveMatchPark(state);
        if (!solved.solved) {
          assert.equal(findMatchParkHint(state), null);
          continue;
        }
        assert.ok(solved.order.length > 0);
        let cursor = state;
        for (const id of solved.order) {
          const result = applyMatchParkExit(cursor, id);
          assert.equal(result.changed, true);
          cursor = result.state;
        }
        assert.equal(cursor.phase, 'won');
        assert.equal(cursor.slots.length, 0);
      }
    }
  }
});

test('hint usage costs points, is limited to 3 per level, and never goes negative', () => {
  const level = allRemovableLevel();
  let state = createMatchParkState(level, { score: 500 });
  assert.equal(state.baseScore, 500);
  assert.equal(matchParkHintsLeft(state), 3);

  const first = spendMatchParkHint(state);
  assert.equal(first.spent, true);
  assert.equal(first.state.hintsUsed, 1);
  assert.equal(first.state.score, 480);
  assert.equal(matchParkHintsLeft(first.state), 2);
  assert.equal(state.hintsUsed, 0, 'input state is not mutated');
  state = first.state;

  // 先得 10 分，再花一次提示。
  state = applyMatchParkExit(state, 0).state; // 490
  const second = spendMatchParkHint(state);
  assert.equal(second.spent, true);
  assert.equal(second.state.score, 470);
  state = second.state;

  const third = spendMatchParkHint(state);
  assert.equal(third.spent, true);
  assert.equal(third.state.score, 450);
  assert.equal(matchParkHintsLeft(third.state), 0);
  state = third.state;

  const fourth = spendMatchParkHint(state);
  assert.equal(fourth.spent, false);
  assert.equal(fourth.state, state);
  assert.equal(state.hintsUsed, 3);

  // 不会把总分扣成负数；总分不够 20 时只扣到 0。
  const poor = createMatchParkState(level, { score: 0 });
  const poorHint = spendMatchParkHint(poor);
  assert.equal(poorHint.spent, true);
  assert.equal(poorHint.state.score, 0);
  assert.equal(poorHint.state.hintsUsed, 1);
  const edge = createMatchParkState(level, { score: 500 });
  edge.score = 505;
  assert.equal(spendMatchParkHint(edge).state.score, 485);

  // 用过提示就没有「无提示过关奖励」。
  assert.equal(matchParkLevelBonus(5, 0), matchParkLevelBonus(5, 1) + MATCHPARK_SCORE.cleanBonus);
});

test('scoring rules: exits, triples, combos, clean bonus and the final-level bonus', () => {
  assert.equal(MATCHPARK_SCORE.exit, 10);
  assert.equal(MATCHPARK_SCORE.triple, 100);
  assert.equal(MATCHPARK_SCORE.hint, 20);
  assert.equal(matchParkLevelBonus(0, 0, 999), 80 + 40);
  assert.equal(matchParkLevelBonus(0, 1, 999), 80);
  assert.equal(matchParkLevelBonus(10, 0, 999), 80 + 40 + 40);
  assert.equal(matchParkLevelBonus(10, 1, 999), 80 + 40);
  assert.equal(matchParkLevelBonus(50, 0, 999), 80 + 200 + 40);
  assert.equal(matchParkLevelBonus(998, 0, 999), 80 + 200 + 40 + 1000);
  assert.equal(matchParkLevelBonus(998, 1, 999), 80 + 200 + 1000);
  assert.equal(matchParkLevelBonus(997, 0, 999), 80 + 200 + 40);
  assert.equal(matchParkLevelBonus(4, 0, 5), 80 + 16 + 40 + 1000);
  assert.equal(matchParkLevelBonus(4, 1, 5), 80 + 16 + 1000);
  assert.equal(matchParkLevelBonus(3, 0, 5), 80 + 12 + 40);

  // 一关 6 辆 2 色（各 3 辆），按 A A A B B B 清场：无连消。
  const level = makeLevel([
    [0, 0, 0, 'up'],
    [0, 1, 0, 'up'],
    [0, 2, 0, 'up'],
    [5, 0, 1, 'down'],
    [5, 1, 1, 'down'],
    [5, 2, 1, 'down'],
  ]);
  const state = playSequence(createMatchParkState(level), [0, 1, 2, 3, 4, 5]).state;
  assert.equal(state.phase, 'won');
  assert.equal(state.clearedTriples, 2);
  assert.equal(state.bestCombo, 1);
  assert.equal(state.score, 6 * 10 + 2 * 100 + 120);
});

test('generation is deterministic for a given rng and differs across seeds / levels / modes', () => {
  const a = buildMatchParkLevel('standard', 37, seededRng(123));
  const b = buildMatchParkLevel('standard', 37, seededRng(123));
  assert.deepEqual(a, b);
  assert.deepEqual(a.cars, b.cars);
  assert.deepEqual(a.grid, b.grid);
  assert.deepEqual(a.solution, b.solution);
  assert.deepEqual(a.colorCounts, b.colorCounts);

  const otherSeed = buildMatchParkLevel('standard', 37, seededRng(124));
  assert.notDeepEqual(otherSeed.cars, a.cars);

  const otherLevel = buildMatchParkLevel('standard', 60, seededRng(123));
  assert.notDeepEqual(otherLevel.cars, a.cars);

  const easy = buildMatchParkLevel('easy', 37, seededRng(123));
  assert.notDeepEqual(easy.cars, a.cars);

  // 同一个 rng 连续生成两关（模拟一局里连打两关）也应当稳定复现。
  const stream1 = seededRng(20261225);
  const l1a = buildMatchParkLevel('easy', 0, stream1);
  const l2a = buildMatchParkLevel('easy', 1, stream1);
  const stream2 = seededRng(20261225);
  const l1b = buildMatchParkLevel('easy', 0, stream2);
  const l2b = buildMatchParkLevel('easy', 1, stream2);
  assert.deepEqual(l1a, l1b);
  assert.deepEqual(l2a, l2b);

  // 只依赖传入的 rng：传入固定序列时不受 Math.random 影响。
  const fixed = () => 0.42;
  const f1 = buildMatchParkLevel('easy', 3, fixed);
  const f2 = buildMatchParkLevel('easy', 3, fixed);
  assert.deepEqual(f1, f2);
  assert.equal(f1.count % 3, 0);
});

test('clone, remaining counts and helper utilities stay consistent', () => {
  const level = allRemovableLevel();
  const state = createMatchParkState(level, { score: 42 });
  const clone = cloneMatchParkState(state);
  assert.notEqual(clone, state);
  assert.notEqual(clone.grid, state.grid);
  assert.notEqual(clone.grid[0], state.grid[0]);
  assert.notEqual(clone.cars, state.cars);
  assert.deepEqual(clone, state);
  clone.grid[0][0] = -1;
  clone.slots.push({ id: 99, color: 0 });
  assert.equal(state.grid[0][0], 0);
  assert.equal(state.slots.length, 0);

  assert.deepEqual(matchParkRemainingColorCounts(state), [3, 3, 3, 3]);
  assert.deepEqual(matchParkSlotColorCounts(state), [0, 0, 0, 0]);
  assert.equal(matchParkCountRemaining(state), 12);
  assert.equal(matchParkHintsLeft(state), 3);

  const after = applyMatchParkExit(state, 0).state;
  assert.deepEqual(matchParkRemainingColorCounts(after), [2, 3, 3, 3]);
  assert.deepEqual(matchParkSlotColorCounts(after), [1, 0, 0, 0]);
  assert.equal(matchParkCountRemaining(after), 11);
  assert.equal(matchParkRemovableIds(after).includes(0), false);

  // 已通关的局面：解为空、没有提示、不再接受操作。
  // 先清掉 A，再放第二辆 D，避免 8 辆同时挤在等位区。
  const wonState = replaySolution(level, [0, 1, 2, 3, 4, 5, 6, 8, 7, 9, 10, 11]);
  assert.equal(wonState.phase, 'won');
  assert.deepEqual(solveMatchPark(wonState), { solved: true, order: [], nodes: 0, aborted: false });
  assert.equal(findMatchParkHint(wonState), null);
  assert.equal(applyMatchParkExit(wonState, 0).changed, false);
  assert.equal(applyMatchParkExit(wonState, 0).reason, 'over');
});
