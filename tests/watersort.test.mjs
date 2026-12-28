import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WATER_SORT_MODES,
  waterSortModeConfig,
  createWaterSortLevel,
  pourWaterSort,
  isWaterSortSolved,
  findWaterSortHint,
  waterSortScore,
  waterSortBreakIce,
  waterSortRevealFog,
  waterSortSpecialConfig,
  waterSortStars,
  cloneWaterSortState,
  getWaterSortTopColor,
  getWaterSortTopRun,
  waterSortLegalMoves,
  solveWaterSort,
} from '../src/logic/watersort.js';

function seededRng(seed = 654321) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function replaySolution(level) {
  let state = level;
  for (const move of level.solution) {
    const result = pourWaterSort(state, move.from, move.to);
    assert.equal(result.changed, true, `solution move ${move.from}->${move.to} should be legal`);
    assert.ok(result.moved >= 1);
    state = result.state;
  }
  return state;
}

function isRelocation(state, move) {
  return (
    state.tubes[move.to].length === 0 &&
    move.moved === state.tubes[move.from].length
  );
}

function nonRelocationMoves(state) {
  return waterSortLegalMoves(state).filter((move) => !isRelocation(state, move));
}

test('water sort modes offer an approachable easy mode and a harder standard mode', () => {
  assert.equal(WATER_SORT_MODES.easy.name, '轻松');
  assert.equal(WATER_SORT_MODES.standard.name, '挑战');
  for (const config of Object.values(WATER_SORT_MODES)) {
    assert.equal(config.capacity, 4);
    assert.equal(config.emptyTubes, 2);
    assert.ok(config.colors >= 4);
  }
  assert.equal(waterSortModeConfig('easy').colors, 5);
  assert.equal(waterSortModeConfig('standard').colors, 7);
  assert.ok(waterSortModeConfig('standard').colors > waterSortModeConfig('easy').colors);
  assert.equal(waterSortModeConfig('unknown'), WATER_SORT_MODES.easy);
});

test('generated levels keep color counts, capacity, empty tubes and are not solved', () => {
  for (const mode of ['easy', 'standard']) {
    const config = waterSortModeConfig(mode);
    for (const levelIndex of [0, 1, 3]) {
      for (let seed = 1; seed <= 5; seed += 1) {
        const level = createWaterSortLevel(mode, levelIndex, seededRng(seed * 37 + levelIndex));
        assert.equal(level.mode, mode);
        assert.equal(level.levelIndex, levelIndex);
        assert.equal(level.capacity, 4);
        assert.equal(level.colors, config.colors);
        assert.equal(level.emptyTubes, config.emptyTubes);
        assert.equal(level.tubes.length, config.colors + config.emptyTubes);

        const counts = new Map();
        for (const tube of level.tubes) {
          assert.ok(Array.isArray(tube));
          assert.ok(tube.length <= level.capacity);
          for (const color of tube) counts.set(color, (counts.get(color) || 0) + 1);
        }
        for (let color = 0; color < config.colors; color += 1) {
          assert.equal(counts.get(color), 4, `color ${color} should appear 4 times`);
        }
        assert.equal(counts.size, config.colors, 'no unexpected colors');

        const empties = level.tubes.filter((tube) => tube.length === 0).length;
        assert.equal(empties, config.emptyTubes);
        const mixed = level.tubes.filter((tube) => new Set(tube).size > 1).length;
        assert.ok(mixed >= config.minMixed, `expected mixed tubes, got ${mixed}`);
        assert.equal(isWaterSortSolved(level), false);

        assert.ok(Array.isArray(level.solution));
        assert.ok(level.solution.length > 0);
        assert.equal(level.par, level.solution.length);
      }
    }
  }
});

test('level generation is deterministic for the same seeded rng and varies by levelIndex', () => {
  for (const mode of ['easy', 'standard']) {
    const first = createWaterSortLevel(mode, 2, seededRng(2024));
    const second = createWaterSortLevel(mode, 2, seededRng(2024));
    assert.deepEqual(first, second);
    assert.equal(JSON.stringify(first), JSON.stringify(second));

    const otherIndex = createWaterSortLevel(mode, 3, seededRng(2024));
    assert.notDeepEqual(first.tubes, otherIndex.tubes);

    const otherSeed = createWaterSortLevel(mode, 2, seededRng(2025));
    assert.notDeepEqual(first.tubes, otherSeed.tubes);
  }
  const fallbackMode = createWaterSortLevel('unknown-mode', 0, seededRng(7));
  assert.equal(fallbackMode.mode, 'easy');
  assert.equal(fallbackMode.colors, waterSortModeConfig('easy').colors);
});

test('later water sort levels add colors gradually, capped at nine', () => {
  const easy100 = createWaterSortLevel('easy', 100, seededRng(11));
  assert.equal(easy100.colors, 6);
  assert.equal(easy100.tubes.length, 8);
  assert.equal(isWaterSortSolved(easy100), false);
  const easy200 = createWaterSortLevel('easy', 200, seededRng(12));
  assert.equal(easy200.colors, 7);
  const standard200 = createWaterSortLevel('standard', 200, seededRng(13));
  assert.equal(standard200.colors, 9);
  assert.equal(standard200.tubes.length, 11);
  assert.equal(isWaterSortSolved(standard200), false);
  const standard999 = createWaterSortLevel('standard', 999, seededRng(14));
  assert.equal(standard999.colors, 9);
  assert.ok(standard999.solution.length > 0);
});

test('a sample of generated levels is solvable by replaying the recorded solution', () => {
  let checked = 0;
  for (const mode of ['easy', 'standard']) {
    for (let seed = 1; seed <= 8; seed += 1) {
      const level = createWaterSortLevel(mode, seed % 3, seededRng(seed * 101));
      assert.equal(isWaterSortSolved(level), false);
      const finalState = replaySolution(level);
      assert.equal(isWaterSortSolved(finalState), true, `${mode} seed ${seed} should be solved`);
      assert.equal(finalState.solution.length, 0);
      assert.equal(level.solution.length, level.par);

      const solved = solveWaterSort(level);
      assert.equal(solved.status, 'solved');
      assert.equal(solved.moves.length, level.par);
      checked += 1;
    }
  }
  assert.equal(checked, 16);
});

test('pourWaterSort merges same-color blocks and moves as much as fits', () => {
  // 同色合并：顶部 1 个 1 倒到已有 1 个 1 的管里。
  const merge = { capacity: 4, tubes: [[0, 1], [1], [], []] };
  const merged = pourWaterSort(merge, 0, 1);
  assert.equal(merged.changed, true);
  assert.equal(merged.moved, 1);
  assert.deepEqual(merged.state.tubes, [[0], [1, 1], [], []]);
  assert.notEqual(merged.state, merge);
  assert.deepEqual(merge.tubes, [[0, 1], [1], [], []]);

  // 目标只剩 1 格空间，源顶部连续 3 个 1：只倒 1 个。
  const partial = { capacity: 4, tubes: [[0, 1, 1, 1], [1, 1, 1], []] };
  const partialResult = pourWaterSort(partial, 0, 1);
  assert.equal(partialResult.changed, true);
  assert.equal(partialResult.moved, 1);
  assert.deepEqual(partialResult.state.tubes, [[0, 1, 1], [1, 1, 1, 1], []]);

  // 整段顶部色块都能装下。
  const wholeRun = { capacity: 4, tubes: [[2, 0, 0], [0], []] };
  const wholeRunResult = pourWaterSort(wholeRun, 0, 1);
  assert.equal(wholeRunResult.moved, 2);
  assert.deepEqual(wholeRunResult.state.tubes, [[2], [0, 0, 0], []]);

  // 倒进空管：整段顶部色块一起移动。
  const toEmpty = { capacity: 4, tubes: [[0, 1, 1], [], []] };
  const emptyResult = pourWaterSort(toEmpty, 0, 1);
  assert.equal(emptyResult.changed, true);
  assert.equal(emptyResult.moved, 2);
  assert.deepEqual(emptyResult.state.tubes, [[0], [1, 1], []]);
});

test('pourWaterSort rejects illegal moves without mutating the state', () => {
  const base = { capacity: 4, tubes: [[], [1], [2], [0, 0, 0, 0], [0, 1]] };
  const before = JSON.stringify(base.tubes);

  const cases = [
    [0, 1, 'empty source'],
    [1, 3, 'full target'],
    [1, 2, 'different color'],
    [1, 1, 'same tube'],
    [-1, 1, 'negative from'],
    [1, 9, 'out of range to'],
    [1.5, 2, 'non-integer index'],
  ];
  for (const [from, to, label] of cases) {
    const result = pourWaterSort(base, from, to);
    assert.equal(result.changed, false, label);
    assert.equal(result.moved, 0, label);
    assert.deepEqual(result.state.tubes, base.tubes, label);
    assert.equal(JSON.stringify(base.tubes), before, label);
  }
  assert.equal(pourWaterSort(null, 0, 1).changed, false);
});

test('isWaterSortSolved only accepts full monochrome tubes plus empty tubes', () => {
  const solved = { capacity: 4, tubes: [[0, 0, 0, 0], [1, 1, 1, 1], []] };
  assert.equal(isWaterSortSolved(solved), true);
  assert.equal(isWaterSortSolved({ capacity: 4, tubes: [[0, 0, 0, 0], [1, 1, 1, 1]] }), true);

  const partial = { capacity: 4, tubes: [[0, 0, 0], [1, 1, 1, 1], []] };
  assert.equal(isWaterSortSolved(partial), false);
  const mixed = { capacity: 4, tubes: [[0, 0, 0, 1], [1, 1, 1, 1], []] };
  assert.equal(isWaterSortSolved(mixed), false);
  const notFull = { capacity: 4, tubes: [[0, 0, 0, 0], [1, 1, 1], []] };
  assert.equal(isWaterSortSolved(notFull), false);

  const level = createWaterSortLevel('easy', 0, seededRng(13));
  assert.equal(isWaterSortSolved(level), false);
  assert.equal(isWaterSortSolved(replaySolution(level)), true);
});

test('hint returns legal, non-trivial moves and following hints solves generated levels', () => {
  for (const mode of ['easy', 'standard']) {
    for (let seed = 1; seed <= 5; seed += 1) {
      const level = createWaterSortLevel(mode, 0, seededRng(seed * 53));
      let state = level;
      let steps = 0;
      while (!isWaterSortSolved(state) && steps < 80) {
        const hint = findWaterSortHint(state);
        assert.ok(hint, `${mode} seed ${seed}: hint should exist at step ${steps}`);
        assert.ok(Number.isInteger(hint.from) && Number.isInteger(hint.to));
        const result = pourWaterSort(state, hint.from, hint.to);
        assert.equal(result.changed, true, `${mode} seed ${seed}: hint must be legal`);
        assert.equal(isRelocation(state, { from: hint.from, to: hint.to, moved: result.moved }), false);
        state = result.state;
        steps += 1;
      }
      assert.equal(isWaterSortSolved(state), true, `${mode} seed ${seed} solved by hints`);
      assert.equal(steps, level.par, 'following hints should stay on a shortest path');
    }
  }
});

test('hint prefers completing a tube and merging same colors', () => {
  // 两个走法都能完成一根管：0->1 或 1->0。
  const completingState = { capacity: 4, tubes: [[1, 1, 1], [1], [0, 0, 0], [0], []] };
  const completingHint = findWaterSortHint(completingState);
  assert.ok(completingHint);
  assert.ok(
    (completingHint.from === 0 && completingHint.to === 1) ||
      (completingHint.from === 1 && completingHint.to === 0),
  );
  const afterComplete = pourWaterSort(completingState, completingHint.from, completingHint.to).state;
  assert.equal(
    afterComplete.tubes.some((tube) => tube.length === 4 && tube.every((color) => color === tube[0])),
    true,
  );

  // 没有能完成的走法时，优先同色合并而不是倒进空管。
  const mergeState = { capacity: 4, tubes: [[0, 1], [1], [0], [], []] };
  const mergeHint = findWaterSortHint(mergeState);
  assert.ok(mergeHint);
  assert.equal(
    (mergeHint.from === 0 && mergeHint.to === 1) ||
      (mergeHint.from === 1 && mergeHint.to === 0),
    true,
  );

  // 已通关返回 null；只剩等价搬移时也没有可提示的进度走法。
  assert.equal(findWaterSortHint({ capacity: 4, tubes: [[0, 0, 0, 0], [1, 1, 1, 1], []] }), null);
  assert.equal(findWaterSortHint({ capacity: 4, tubes: [[0, 0], [1, 1], [], []] }), null);
});

test('hint stays legal after the player leaves the recorded solution', () => {
  const level = createWaterSortLevel('standard', 0, seededRng(77));
  const first = level.solution[0];
  const alternatives = nonRelocationMoves(level).filter(
    (move) => !(move.from === first.from && move.to === first.to),
  );
  assert.ok(alternatives.length > 0, 'level should offer a move other than the reference solution');
  const deviated = pourWaterSort(level, alternatives[0].from, alternatives[0].to);
  assert.equal(deviated.changed, true);
  assert.equal(deviated.state.solution, null, 'leaving the reference path invalidates the cached solution');

  let state = deviated.state;
  let steps = 0;
  while (!isWaterSortSolved(state) && steps < 120) {
    const hint = findWaterSortHint(state);
    if (!hint) {
      assert.equal(
        nonRelocationMoves(state).length,
        0,
        'hint should only be null when no progress move remains',
      );
      break;
    }
    const result = pourWaterSort(state, hint.from, hint.to);
    assert.equal(result.changed, true, 'hint after deviation must stay legal');
    state = result.state;
    steps += 1;
  }
  // 这次偏离后仍可解，提示应把局面带回通关态。
  assert.equal(isWaterSortSolved(state), true);
});

test('pourWaterSort advances a matching recorded solution and drops it on deviation', () => {
  const level = createWaterSortLevel('easy', 0, seededRng(9));
  const first = level.solution[0];
  const followed = pourWaterSort(level, first.from, first.to);
  assert.equal(followed.changed, true);
  assert.equal(followed.state.solution.length, level.solution.length - 1);
  assert.deepEqual(followed.state.solution, level.solution.slice(1));
  assert.equal(level.solution.length, followed.state.solution.length + 1, 'original level untouched');

  const alternative = nonRelocationMoves(level).find(
    (move) => !(move.from === first.from && move.to === first.to),
  );
  assert.ok(alternative);
  const deviated = pourWaterSort(level, alternative.from, alternative.to);
  assert.equal(deviated.state.solution, null);
  assert.equal(level.solution.length, followed.state.solution.length + 1);
});

test('water sort score is deterministic, rewards winning, speed and fewer moves', () => {
  const easyFast = waterSortScore({ seconds: 30, moves: 15, mode: 'easy', won: true });
  const easySlow = waterSortScore({ seconds: 300, moves: 15, mode: 'easy', won: true });
  const easyManyMoves = waterSortScore({ seconds: 30, moves: 80, mode: 'easy', won: true });
  const easyLoss = waterSortScore({ seconds: 30, moves: 15, mode: 'easy', won: false });
  const standardFast = waterSortScore({ seconds: 30, moves: 15, mode: 'standard', won: true });
  const standardSlow = waterSortScore({ seconds: 300, moves: 15, mode: 'standard', won: true });

  assert.equal(easyFast, waterSortScore({ seconds: 30, moves: 15, mode: 'easy', won: true }));
  assert.ok(easyFast > easySlow, 'faster win scores higher');
  assert.ok(easyFast > easyManyMoves, 'fewer moves score higher');
  assert.ok(easyFast > easyLoss, 'winning beats losing with the same stats');
  assert.ok(standardFast > standardSlow, 'standard also rewards speed');
  assert.ok(standardFast > easyFast, 'standard has a higher base');
  assert.ok(standardSlow > easySlow, 'standard has a higher base for slow wins too');

  assert.equal(waterSortScore({ seconds: 999999, moves: 999999, mode: 'standard', won: true }), 100);
  assert.equal(waterSortScore({ seconds: -10, moves: -5, mode: 'easy', won: false }), WATER_SORT_MODES.easy.base);
  assert.ok(waterSortScore() >= 100);
  assert.ok(waterSortScore({ seconds: NaN, moves: NaN, mode: 'nope' }) >= 100);
});

test('water sort helpers expose top color, top run and deep cloning', () => {
  assert.equal(getWaterSortTopColor([1, 2, 2]), 2);
  assert.equal(getWaterSortTopColor([]), null);
  assert.equal(getWaterSortTopRun([1, 2, 2, 2]), 3);
  assert.equal(getWaterSortTopRun([1, 2]), 1);
  assert.equal(getWaterSortTopRun([]), 0);

  const state = { capacity: 4, tubes: [[0, 1], [1], []], solution: [{ from: 0, to: 1 }] };
  const clone = cloneWaterSortState(state);
  clone.tubes[0].push(9);
  clone.solution[0].from = 99;
  assert.deepEqual(state.tubes, [[0, 1], [1], []]);
  assert.deepEqual(state.solution, [{ from: 0, to: 1 }]);

  assert.deepEqual(
    waterSortLegalMoves({ capacity: 4, tubes: [[0, 1], [1], [], []] }).map((m) => `${m.from}>${m.to}:${m.moved}`).sort(),
    ['0>1:1', '0>2:1', '0>3:1', '1>0:1', '1>2:1', '1>3:1'].sort(),
  );
});

test('water sort stars reward 3 stars at par, 2 stars within 1.5x par, else 1', () => {
  assert.equal(waterSortStars(11, 11), 3);
  assert.equal(waterSortStars(5, 11), 3);
  assert.equal(waterSortStars(16, 11), 2);
  assert.equal(waterSortStars(17, 11), 2, 'ceil(11 * 1.5) = 17 still counts as 2 stars');
  assert.equal(waterSortStars(18, 11), 1);
  assert.equal(waterSortStars(0, 1), 3);
  assert.equal(waterSortStars('x', 'y'), 3);
});

test('water sort specials start at level 5 with checkpoints and boss levels', () => {
  for (let index = 0; index < 4; index += 1) {
    const cfg = waterSortSpecialConfig(index);
    assert.equal(cfg.frozenChance, 0);
    assert.equal(cfg.fogChance, 0);
    assert.equal(cfg.checkpoint, false);
    assert.equal(cfg.boss, false);
  }
  const checkpoint = waterSortSpecialConfig(4);
  assert.equal(checkpoint.checkpoint, true);
  assert.equal(checkpoint.boss, false);
  assert.ok(checkpoint.frozenChance > 0);
  assert.equal(waterSortSpecialConfig(9).fogChance > 0, true);
  const boss = waterSortSpecialConfig(24);
  assert.equal(boss.boss, true);
  assert.equal(boss.checkpoint, true);
  assert.equal(waterSortSpecialConfig(998).frozenChance, 0.55);
  assert.equal(waterSortSpecialConfig(998).fogChance, 0.42);
});

test('generated levels add frozen and fog tubes at checkpoints and bosses without breaking the solution', () => {
  const early = createWaterSortLevel('easy', 2, seededRng(11));
  assert.deepEqual(early.frozen, []);
  assert.deepEqual(early.fog, []);

  const checkpoint = createWaterSortLevel('easy', 4, seededRng(12));
  assert.equal(checkpoint.special.checkpoint, true);
  assert.equal(checkpoint.special.boss, false);
  assert.ok(checkpoint.frozen.length >= 1, 'level 5 guarantees a frozen tube');
  assert.ok(checkpoint.frozen.every((index) => checkpoint.tubes[index].length > 0));

  const boss = createWaterSortLevel('easy', 24, seededRng(13));
  assert.equal(boss.special.boss, true);
  assert.equal(boss.frozen.length, 1);
  assert.equal(boss.fog.length, 1);
  assert.notEqual(boss.frozen[0], boss.fog[0]);
  assert.equal(isWaterSortSolved(replaySolution(boss)), true, 'solution still solves the level');

  const a = createWaterSortLevel('standard', 44, seededRng(2026));
  const b = createWaterSortLevel('standard', 44, seededRng(2026));
  assert.deepEqual(a, b, 'special tubes are deterministic for a seeded rng');
});

test('breaking ice and revealing fog are pure state transitions and survive cloning', () => {
  const level = createWaterSortLevel('easy', 24, seededRng(13));
  const frozenIndex = level.frozen[0];
  const fogIndex = level.fog[0];
  const broken = waterSortBreakIce(level, frozenIndex);
  assert.equal(broken.frozen.includes(frozenIndex), false);
  assert.equal(level.frozen.includes(frozenIndex), true, 'breakIce is pure');
  assert.equal(waterSortBreakIce(level, 999), null);
  assert.equal(waterSortBreakIce({ ...level, frozen: [] }, frozenIndex), null);

  const revealed = waterSortRevealFog(level, fogIndex);
  assert.equal(revealed.fog.includes(fogIndex), false);
  assert.equal(level.fog.includes(fogIndex), true, 'revealFog is pure');
  assert.equal(waterSortRevealFog(level, 999), null);
  assert.deepEqual(revealed.tubes, level.tubes);
  assert.deepEqual(revealed.solution, level.solution);

  const clone = cloneWaterSortState(level);
  clone.frozen.push(99);
  clone.fog.push(98);
  assert.equal(level.frozen.includes(99), false);
  assert.equal(level.fog.includes(98), false);
  assert.deepEqual(clone.frozen, [...level.frozen, 99]);
});
