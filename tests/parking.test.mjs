import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PARKING_CHAPTERS,
  PARKING_CHAPTER_SIZE,
  PARKING_DRIVERS,
  PARKING_HINTS,
  PARKING_LEVEL_TOTAL,
  PARKING_MODES,
  PARKING_SIZE,
  createParkingBoard,
  createParkingLevel,
  parkingBreakIce,
  parkingBlocker,
  parkingCanExit,
  parkingCarCells,
  parkingCarFront,
  parkingCarPoints,
  parkingChapterFor,
  parkingClampLevel,
  parkingClearableCars,
  parkingDriverFor,
  parkingExitInfo,
  parkingExitPath,
  parkingHint,
  parkingIsSolved,
  parkingIsValidCar,
  parkingLevelBonus,
  parkingLevelConfig,
  parkingModeConfig,
  parkingPlacements,
  parkingRemoveCar,
  parkingRevealCar,
  parkingSpecialConfig,
  solveParkingLevel,
} from '../src/logic/parking.js';

function seededRng(seed = 20261225) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function car(partial) {
  return { id: 1, row: 0, col: 0, length: 2, orientation: 'h', direction: 'right', ...partial };
}

function assertValidLevel(level) {
  assert.equal(level.size, PARKING_SIZE);
  assert.ok(Array.isArray(level.cars));
  assert.ok(level.cars.length > 0);
  const ids = new Set();
  const occupied = new Set();
  for (const item of level.cars) {
    assert.ok(parkingIsValidCar(item), `valid car ${JSON.stringify(item)}`);
    assert.ok(!ids.has(item.id), `duplicate id ${item.id}`);
    ids.add(item.id);
    for (const cell of parkingCarCells(item)) {
      const key = `${cell.row},${cell.col}`;
      assert.ok(!occupied.has(key), `overlap at ${key}`);
      occupied.add(key);
    }
  }
  assert.equal(level.cars.length, ids.size);
  for (let i = 0; i < level.cars.length; i += 1) {
    const item = level.cars[i];
    assert.ok(item.id >= 1 && item.id <= level.cars.length, `id ${item.id} in 1..${level.cars.length}`);
  }
}

function assertClearsInOrder(level, order) {
  let current = level;
  const seen = new Set();
  for (const id of order) {
    const item = current.cars.find((entry) => entry.id === id);
    assert.ok(item, `car ${id} still on the lot`);
    assert.ok(parkingCanExit(item, current.cars, current.size), `car ${id} should be clearable`);
    const next = parkingRemoveCar(current, id);
    assert.ok(next, `car ${id} should be removable`);
    current = next;
    seen.add(id);
  }
  assert.equal(seen.size, level.cars.length);
  assert.equal(parkingIsSolved(current), true);
  return current;
}

test('parking geometry: cells, front cell and exit path for all four directions', () => {
  const right = car({ row: 1, col: 1, length: 2, orientation: 'h', direction: 'right' });
  assert.deepEqual(parkingCarCells(right), [
    { row: 1, col: 1 },
    { row: 1, col: 2 },
  ]);
  assert.deepEqual(parkingCarFront(right), { row: 1, col: 2 });
  assert.deepEqual(parkingExitPath(right), [
    { row: 1, col: 3 },
    { row: 1, col: 4 },
    { row: 1, col: 5 },
  ]);

  const left = car({ row: 1, col: 2, length: 2, orientation: 'h', direction: 'left' });
  assert.deepEqual(parkingCarCells(left), [
    { row: 1, col: 2 },
    { row: 1, col: 3 },
  ]);
  assert.deepEqual(parkingCarFront(left), { row: 1, col: 2 });
  assert.deepEqual(parkingExitPath(left), [
    { row: 1, col: 1 },
    { row: 1, col: 0 },
  ]);

  const down = car({ row: 1, col: 4, length: 3, orientation: 'v', direction: 'down' });
  assert.deepEqual(parkingCarCells(down), [
    { row: 1, col: 4 },
    { row: 2, col: 4 },
    { row: 3, col: 4 },
  ]);
  assert.deepEqual(parkingCarFront(down), { row: 3, col: 4 });
  assert.deepEqual(parkingExitPath(down), [
    { row: 4, col: 4 },
    { row: 5, col: 4 },
  ]);

  const up = car({ row: 2, col: 0, length: 2, orientation: 'v', direction: 'up' });
  assert.deepEqual(parkingCarCells(up), [
    { row: 2, col: 0 },
    { row: 3, col: 0 },
  ]);
  assert.deepEqual(parkingCarFront(up), { row: 2, col: 0 });
  assert.deepEqual(parkingExitPath(up), [
    { row: 1, col: 0 },
    { row: 0, col: 0 },
  ]);

  // 车头已经贴着边界、箭头朝外：出口路径为空，随时可以开走。
  assert.deepEqual(parkingExitPath(car({ row: 0, col: 0, orientation: 'h', direction: 'left' })), []);
  assert.deepEqual(parkingExitPath(car({ row: 0, col: 5, orientation: 'v', direction: 'up' })), []);
});

test('parkingIsValidCar rejects impossible shapes and directions', () => {
  assert.equal(parkingIsValidCar(car({ row: 0, col: 0, length: 2, orientation: 'h', direction: 'right' })), true);
  assert.equal(parkingIsValidCar(car({ row: 0, col: 0, length: 3, orientation: 'v', direction: 'up' })), true);
  assert.equal(parkingIsValidCar(car({ length: 1 })), false);
  assert.equal(parkingIsValidCar(car({ length: 4 })), false);
  assert.equal(parkingIsValidCar(car({ orientation: 'h', direction: 'up' })), false);
  assert.equal(parkingIsValidCar(car({ orientation: 'v', direction: 'right' })), false);
  assert.equal(parkingIsValidCar(car({ row: 5, col: 0, length: 2, orientation: 'v', direction: 'down' })), false);
  assert.equal(parkingIsValidCar(car({ row: 0, col: 5, length: 2, orientation: 'h', direction: 'right' })), false);
  assert.equal(parkingIsValidCar(null), false);
});

test('a car can exit only when its forward path is completely empty', () => {
  const target = car({ id: 1, row: 2, col: 2, length: 2, orientation: 'h', direction: 'right' });
  const onPath = car({ id: 2, row: 2, col: 4, length: 2, orientation: 'h', direction: 'right' });
  const behind = car({ id: 3, row: 2, col: 0, length: 2, orientation: 'h', direction: 'right' });
  const side = car({ id: 4, row: 1, col: 4, length: 2, orientation: 'h', direction: 'left' });
  // 车尾后面的车不挡路；旁边一行的车也不挡路。
  const level = { size: 6, cars: [target, behind, side] };
  assert.equal(parkingCanExit(target, level.cars, 6), true);
  assert.equal(parkingBlocker(target, level.cars, 6), null);

  // 正前方压到路径上的车才是挡路者，并且返回路径上第一辆。
  const blocked = { size: 6, cars: [target, onPath, behind, side] };
  assert.equal(parkingCanExit(target, blocked.cars, 6), false);
  assert.equal(parkingBlocker(target, blocked.cars, 6), onPath);
  const info = parkingExitInfo(blocked, 1);
  assert.equal(info.canExit, false);
  assert.equal(info.blocker.id, 2);
  assert.equal(info.path.length, 2);
  assert.equal(parkingExitInfo(blocked, 99), null);
});

test('only clearable cars can be removed, and removing one frees the car behind it', () => {
  const front = car({ id: 1, row: 0, col: 2, length: 2, orientation: 'h', direction: 'right' });
  const back = car({ id: 2, row: 0, col: 0, length: 2, orientation: 'h', direction: 'right' });
  const level = { size: 6, cars: [front, back] };
  assert.equal(parkingIsSolved(level), false);
  assert.deepEqual(parkingClearableCars(level).map((item) => item.id), [1]);
  assert.equal(parkingRemoveCar(level, 2), null);
  assert.equal(level.cars.length, 2, 'original level must stay immutable');

  const after = parkingRemoveCar(level, 1);
  assert.ok(after);
  assert.equal(after.cars.length, 1);
  assert.deepEqual(parkingClearableCars(after).map((item) => item.id), [2]);
  const empty = parkingRemoveCar(after, 2);
  assert.ok(empty);
  assert.equal(parkingIsSolved(empty), true);
  assert.equal(parkingRemoveCar(empty, 2), null);
});

test('the greedy solver clears any solvable board and reports a valid order', () => {
  const level = {
    size: 6,
    cars: [
      car({ id: 1, row: 0, col: 0, length: 2, direction: 'right' }),
      car({ id: 2, row: 0, col: 2, length: 2, direction: 'right' }),
      car({ id: 3, row: 2, col: 4, length: 2, orientation: 'v', direction: 'down' }),
      car({ id: 4, row: 4, col: 3, length: 2, direction: 'left' }),
      car({ id: 5, row: 4, col: 0, length: 2, direction: 'left' }),
      car({ id: 6, row: 0, col: 5, length: 2, orientation: 'v', direction: 'up' }),
    ],
  };
  const result = solveParkingLevel(level);
  assert.equal(result.solved, true);
  assert.equal(result.remaining, 0);
  assert.equal(result.order.length, 6);
  assertClearsInOrder(level, result.order);
});

test('the solver detects a fully blocked cycle and the hint declines to guess', () => {
  // A 挡 D、D 挡 C、C 挡 B、B 挡 A：四辆车互相卡死。
  const level = {
    size: 6,
    cars: [
      car({ id: 1, row: 2, col: 0, length: 2, orientation: 'h', direction: 'right' }),
      car({ id: 2, row: 2, col: 2, length: 2, orientation: 'v', direction: 'down' }),
      car({ id: 3, row: 4, col: 1, length: 2, orientation: 'h', direction: 'left' }),
      car({ id: 4, row: 4, col: 0, length: 2, orientation: 'v', direction: 'up' }),
    ],
  };
  assert.deepEqual(parkingClearableCars(level), []);
  for (const item of level.cars) {
    assert.equal(parkingCanExit(item, level.cars, 6), false);
    assert.ok(parkingBlocker(item, level.cars, 6));
  }
  const result = solveParkingLevel(level);
  assert.equal(result.solved, false);
  assert.equal(result.remaining, 4);
  assert.deepEqual(result.order, []);
  assert.equal(parkingHint(level), null);
  assert.equal(parkingRemoveCar(level, 1), null);
});

test('createParkingLevel builds valid 6x6 layouts for both modes across the 999 levels', () => {
  const indices = [0, 1, 2, 5, 10, 25, 60, 120, 180, 360, 600, 998];
  for (const mode of ['easy', 'standard']) {
    for (const levelIndex of indices) {
      const level = createParkingLevel(mode, levelIndex, seededRng(500 + levelIndex * 31));
      assert.equal(level.mode, mode);
      assert.equal(level.levelIndex, levelIndex);
      assertValidLevel(level);
      const cfg = parkingLevelConfig(mode, levelIndex);
      assert.equal(level.cars.length, cfg.cars, `${mode} ${levelIndex} car count`);
      assert.ok(level.cars.length >= PARKING_MODES[mode].baseCars);
      assert.ok(level.cars.length <= PARKING_MODES[mode].maxCars);
      const clearable = parkingClearableCars(level).length;
      assert.ok(clearable >= 1, `${mode} ${levelIndex} has at least one way out`);
      assert.equal(clearable, level.clearableAtStart);
      assert.ok(clearable < level.cars.length, `${mode} ${levelIndex} is not trivially all-clearable`);
      assert.ok(clearable <= cfg.maxClearable, `${mode} ${levelIndex} clearable cap`);
      assert.ok(clearable >= cfg.minClearable, `${mode} ${levelIndex} clearable floor`);
    }
  }
  // 3 格车应该出现在关卡池里，但低关不必每关都有。
  let hasThree = false;
  for (let levelIndex = 0; levelIndex < 20 && !hasThree; levelIndex += 1) {
    const level = createParkingLevel('standard', levelIndex, seededRng(88 + levelIndex));
    hasThree = level.cars.some((item) => item.length === 3);
  }
  assert.equal(hasThree, true);
});

test('reverse placement guarantees at least one clearing order for every sampled level', () => {
  const indices = [0, 3, 7, 12, 30, 55, 90, 150, 240, 400, 550, 720, 880, 998];
  for (const mode of ['easy', 'standard']) {
    for (const levelIndex of indices) {
      const level = createParkingLevel(mode, levelIndex, seededRng(7000 + levelIndex * 13));
      assert.equal(level.solution.length, level.cars.length);
      assert.equal(new Set(level.solution).size, level.cars.length);
      // 反向放置顺序倒过来，就是一条每一步都合法的清场顺序。
      assertClearsInOrder(level, level.solution);
      // 贪心求解也必须能清空（清车是单调的，不会越走越死）。
      const solved = solveParkingLevel(level);
      assert.equal(solved.solved, true, `${mode} ${levelIndex} solver`);
      assert.equal(solved.order.length, level.cars.length);
      assertClearsInOrder(level, solved.order);
    }
  }
});

test('following hints clears a level one car at a time', () => {
  for (const mode of ['easy', 'standard']) {
    for (const levelIndex of [0, 9, 77, 400, 998]) {
      let level = createParkingLevel(mode, levelIndex, seededRng(1234 + levelIndex));
      let guard = 0;
      while (level.cars.length && guard < 30) {
        guard += 1;
        const hint = parkingHint(level);
        assert.ok(hint, `${mode} ${levelIndex} hint at step ${guard}`);
        const target = level.cars[hint.index];
        assert.equal(target.id, hint.carId);
        assert.equal(parkingCanExit(target, level.cars, level.size), true);
        assert.deepEqual(hint.path, parkingExitPath(target, level.size));
        level = parkingRemoveCar(level, hint.carId);
        assert.ok(level);
      }
      assert.equal(level.cars.length, 0, `${mode} ${levelIndex} cleared via hints`);
      assert.equal(guard, createParkingLevel(mode, levelIndex, seededRng(1234 + levelIndex)).cars.length);
    }
  }
});

test('level generation is deterministic for the same rng and varies with the seed', () => {
  for (const mode of ['easy', 'standard']) {
    const first = createParkingLevel(mode, 42, seededRng(2026));
    const second = createParkingLevel(mode, 42, seededRng(2026));
    assert.deepEqual(first, second);
    const other = createParkingLevel(mode, 42, seededRng(2027));
    assert.notDeepEqual(first.cars, other.cars);
  }

  // 每日挑战：main.js 会在挂载前给 Math.random 播种；默认 rng 必须只走 Math.random。
  const nativeRandom = Math.random;
  try {
    Math.random = seededRng(31415);
    const dailyA = createParkingLevel('standard', 5);
    Math.random = seededRng(31415);
    const dailyB = createParkingLevel('standard', 5);
    assert.deepEqual(dailyA, dailyB);
    Math.random = seededRng(27182);
    const anotherDay = createParkingLevel('standard', 5);
    assert.notDeepEqual(dailyA.cars, anotherDay.cars);
  } finally {
    Math.random = nativeRandom;
  }
});

test('parkingLevelConfig ramps difficulty and clamps the 999 level range', () => {
  assert.equal(PARKING_SIZE, 6);
  assert.equal(PARKING_LEVEL_TOTAL, 999);
  assert.equal(PARKING_HINTS, 3);
  assert.equal(parkingClampLevel(-12), 0);
  assert.equal(parkingClampLevel(0), 0);
  assert.equal(parkingClampLevel(998), 998);
  assert.equal(parkingClampLevel(5000), 998);
  assert.equal(parkingClampLevel('abc'), 0);

  const easyStart = parkingLevelConfig('easy', 0);
  const easyEnd = parkingLevelConfig('easy', 998);
  const standardStart = parkingLevelConfig('standard', 0);
  const standardEnd = parkingLevelConfig('standard', 998);
  assert.equal(easyStart.cars, PARKING_MODES.easy.baseCars);
  assert.equal(standardStart.cars, PARKING_MODES.standard.baseCars);
  assert.equal(easyEnd.cars, PARKING_MODES.easy.maxCars);
  assert.equal(standardEnd.cars, PARKING_MODES.standard.maxCars);
  assert.ok(easyEnd.cars > easyStart.cars);
  assert.ok(standardStart.cars > easyStart.cars);
  assert.ok(standardEnd.cars > easyEnd.cars);
  assert.ok(easyEnd.threeChance > easyStart.threeChance);
  assert.ok(standardStart.threeChance > easyStart.threeChance);
  // 未知模式退回轻松配置；所有 999 关的配置都在上下界内。
  assert.equal(parkingModeConfig('nope'), PARKING_MODES.easy);
  for (let i = 0; i < PARKING_LEVEL_TOTAL; i += 1) {
    for (const mode of ['easy', 'standard']) {
      const cfg = parkingLevelConfig(mode, i);
      assert.ok(cfg.cars >= PARKING_MODES[mode].baseCars && cfg.cars <= PARKING_MODES[mode].maxCars);
      assert.ok(cfg.threeChance >= 0 && cfg.threeChance <= 1);
    }
  }
  // 越界的关卡号会被夹到 998 关，而不是报错。
  const clamped = createParkingLevel('easy', 5000, seededRng(5));
  assert.equal(clamped.levelIndex, 998);
  assert.equal(clamped.cars.length, easyEnd.cars);
});

test('parkingPlacements only enumerates candidates whose exit lane is already empty', () => {
  const existing = [
    car({ id: 1, row: 2, col: 4, length: 2, orientation: 'h', direction: 'right' }),
    car({ id: 2, row: 4, col: 1, length: 2, orientation: 'v', direction: 'up' }),
  ];
  const placements = parkingPlacements(existing, 6);
  assert.ok(placements.length > 0);
  for (const placement of placements) {
    const candidate = { ...placement, id: 99 };
    assert.ok(parkingIsValidCar(candidate));
    assert.equal(parkingCanExit(candidate, [...existing, candidate], 6), true);
    for (const cell of parkingCarCells(candidate)) {
      assert.ok(!existing.some((other) => parkingCarCells(other).some((c) => c.row === cell.row && c.col === cell.col)));
    }
  }
  // 在 row 2 向右放的任何车都会被 (2,4) 的车挡住，不可能成为反向放置的候选。
  assert.equal(
    placements.some((item) => item.row === 2 && item.direction === 'right' && item.orientation === 'h'),
    false,
  );
  // 已有车本身的格子也不能再放车。
  assert.equal(
    placements.some((item) => parkingCarCells(item).some((cell) => cell.row === 2 && cell.col === 4)),
    false,
  );
});

test('scoring rewards longer cars, saved hints and clean play', () => {
  assert.equal(parkingCarPoints({ length: 2 }), 10);
  assert.equal(parkingCarPoints({ length: 3 }), 15);

  const base = parkingLevelBonus({ mode: 'easy', hintsLeft: 3, blockedClicks: 0, levelIndex: 0 });
  assert.equal(base, 170);
  assert.equal(
    parkingLevelBonus({ mode: 'standard', hintsLeft: 3, blockedClicks: 0, levelIndex: 0 }),
    base + 40,
  );
  assert.equal(parkingLevelBonus({ mode: 'easy', hintsLeft: 0, blockedClicks: 0, levelIndex: 0 }), 110);
  assert.equal(parkingLevelBonus({ mode: 'easy', hintsLeft: 3, blockedClicks: 3, levelIndex: 0 }), 155);
  assert.equal(parkingLevelBonus({ mode: 'easy', hintsLeft: 3, blockedClicks: 99, levelIndex: 0 }), 140);
  assert.ok(
    parkingLevelBonus({ mode: 'easy', hintsLeft: 3, blockedClicks: 0, levelIndex: 100 }) >
      base,
  );
  assert.equal(
    parkingLevelBonus({ mode: 'easy', hintsLeft: 3, blockedClicks: 0, levelIndex: 998 }),
    80 + 60 + 60 + 30,
  );
  assert.equal(
    parkingLevelBonus({ mode: 'easy', hintsLeft: 3, blockedClicks: 0, levelIndex: 998 }),
    parkingLevelBonus({ mode: 'easy', hintsLeft: 3, blockedClicks: 0, levelIndex: 2000 }),
  );
  // 提示数/撞墙数越界也要安全夹紧。
  assert.equal(
    parkingLevelBonus({ mode: 'easy', hintsLeft: 99, blockedClicks: -5, levelIndex: -3 }),
    base,
  );
  assert.ok(parkingLevelBonus({ mode: 'easy', hintsLeft: 0, blockedClicks: 99, levelIndex: 0 }) > 0);
});

test('createParkingBoard maps every cell to the car occupying it', () => {
  const cars = [
    car({ id: 1, row: 0, col: 0, length: 2, direction: 'right' }),
    car({ id: 2, row: 2, col: 3, length: 3, orientation: 'v', direction: 'down' }),
  ];
  const board = createParkingBoard(cars, 6);
  assert.equal(board.length, 6);
  assert.equal(board[0][0], 1);
  assert.equal(board[0][1], 1);
  assert.equal(board[0][2], null);
  assert.equal(board[2][3], 2);
  assert.equal(board[3][3], 2);
  assert.equal(board[4][3], 2);
  assert.equal(board[5][3], null);
  assert.equal(board.flat().filter((value) => value !== null).length, 5);
});

test('parking chapters split 999 levels into 80-level themed chapters with echoes after 320', () => {
  assert.equal(PARKING_CHAPTER_SIZE, 80);
  assert.equal(PARKING_CHAPTERS.length, 4);
  assert.equal(parkingChapterFor(0).name, '晨光停车场');
  assert.equal(parkingChapterFor(0).chapterNumber, 1);
  assert.equal(parkingChapterFor(0).number, 1);
  assert.equal(parkingChapterFor(79).chapterNumber, 1);
  assert.equal(parkingChapterFor(79).number, 80);
  assert.equal(parkingChapterFor(80).name, '森林木屋');
  assert.equal(parkingChapterFor(80).chapterNumber, 2);
  assert.equal(parkingChapterFor(80).number, 1);
  assert.equal(parkingChapterFor(160).name, '海边小镇');
  assert.equal(parkingChapterFor(240).name, '夜市灯火');
  assert.equal(parkingChapterFor(319).chapterNumber, 4);
  const echo = parkingChapterFor(320);
  assert.equal(echo.name, '晨光停车场');
  assert.equal(echo.chapterNumber, 5);
  assert.equal(echo.echo, true);
  assert.equal(echo.loop, 1);
  assert.equal(parkingChapterFor(998).chapterNumber, 13);
  assert.equal(parkingChapterFor(-5).chapterNumber, 1);
  assert.equal(parkingChapterFor(99999).chapterNumber, 13);
  assert.ok(PARKING_CHAPTERS.every((chapter) => chapter.banner.endsWith('.webp') && chapter.tagline));
});

test('parking drivers are deterministic per car and rotate between chapters', () => {
  assert.equal(PARKING_DRIVERS.length, 8);
  assert.equal(parkingDriverFor({ id: 1 }, 0).id, 'bear');
  assert.equal(parkingDriverFor({ id: 2 }, 0).id, 'rabbit');
  assert.equal(parkingDriverFor({ id: 1 }, 0).id, parkingDriverFor({ id: 1 }, 79).id);
  assert.equal(parkingDriverFor({ id: 1 }, 80).id, PARKING_DRIVERS[3].id);
  assert.equal(parkingDriverFor({ id: 1 }, 320).id, PARKING_DRIVERS[4].id);
  assert.equal(parkingDriverFor({ id: 9 }, 0).id, 'bear');
  assert.equal(parkingDriverFor({ id: 0 }, 0).id, 'bear');
  assert.equal(new Set(PARKING_DRIVERS.map((driver) => driver.img)).size, PARKING_DRIVERS.length);
  assert.ok(PARKING_DRIVERS.every((driver) => driver.name && driver.img.startsWith('assets/parking/drivers/')));
});

test('parking specials start after level 4 with checkpoints every five and bosses every forty', () => {
  for (let index = 0; index < 4; index += 1) {
    const cfg = parkingSpecialConfig(index);
    assert.equal(cfg.frozenChance, 0);
    assert.equal(cfg.mysteryChance, 0);
    assert.equal(cfg.checkpoint, false);
    assert.equal(cfg.boss, false);
  }
  const checkpoint = parkingSpecialConfig(4);
  assert.equal(checkpoint.checkpoint, true);
  assert.equal(checkpoint.boss, false);
  assert.ok(checkpoint.frozenChance > 0);
  assert.equal(parkingSpecialConfig(9).mysteryChance > 0, true);
  const boss = parkingSpecialConfig(39);
  assert.equal(boss.boss, true);
  assert.equal(boss.checkpoint, true);
  assert.equal(parkingSpecialConfig(998).frozenChance, 0.28);
  assert.equal(parkingSpecialConfig(998).mysteryChance, 0.2);
  assert.equal(parkingSpecialConfig(-3).checkpoint, false);
});

test('generated levels place frozen cars at checkpoints and frozen plus mystery cars at bosses', () => {
  const early = createParkingLevel('easy', 2, seededRng(11));
  assert.equal(early.cars.some((car) => car.ice || car.hidden), false);
  assert.equal(early.special.frozen, 0);
  assert.equal(early.special.mystery, 0);

  const checkpoint = createParkingLevel('easy', 4, seededRng(12));
  assert.equal(checkpoint.special.checkpoint, true);
  assert.equal(checkpoint.special.boss, false);
  assert.ok(checkpoint.cars.some((car) => car.ice), 'level 5 has at least one frozen car');

  const boss = createParkingLevel('easy', 39, seededRng(13));
  assert.equal(boss.special.boss, true);
  assert.ok(boss.cars.filter((car) => car.ice).length >= 2);
  assert.ok(boss.cars.some((car) => car.hidden));
  assert.equal(solveParkingLevel(boss).solved, true);

  const a = createParkingLevel('standard', 44, seededRng(2026));
  const b = createParkingLevel('standard', 44, seededRng(2026));
  assert.deepEqual(a, b, 'special assignment is deterministic for a seeded rng');
});

test('frozen and mystery cars need one reveal tap before normal exit checks', () => {
  const base = createParkingLevel('easy', 4, seededRng(12));
  const frozen = base.cars.find((car) => car.ice);
  assert.ok(frozen);
  const broken = parkingBreakIce(base, frozen.id);
  assert.equal(broken.cars.find((car) => car.id === frozen.id).ice, false);
  assert.equal(base.cars.find((car) => car.id === frozen.id).ice, true, 'breakIce is pure');
  assert.equal(parkingBreakIce(base, 999), null);
  const thawed = { ...base, cars: base.cars.map((car) => ({ ...car, ice: false })) };
  assert.equal(parkingBreakIce(thawed, frozen.id), null);
  const before = parkingExitInfo(base, frozen.id);
  const after = parkingExitInfo(broken, frozen.id);
  assert.equal(after.canExit, before.canExit);
  assert.equal(after.blocker?.id, before.blocker?.id);
  assert.deepEqual(broken.solution, base.solution);

  const boss = createParkingLevel('easy', 39, seededRng(13));
  const hidden = boss.cars.find((car) => car.hidden);
  assert.ok(hidden);
  const revealed = parkingRevealCar(boss, hidden.id);
  assert.equal(revealed.cars.find((car) => car.id === hidden.id).hidden, false);
  assert.equal(boss.cars.find((car) => car.id === hidden.id).hidden, true, 'revealCar is pure');
  assert.equal(parkingRevealCar(boss, 999), null);
  assert.deepEqual(revealed.solution, boss.solution);
});
