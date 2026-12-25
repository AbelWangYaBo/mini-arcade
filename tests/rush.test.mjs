import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RUSH_MODES,
  createRushLevel,
  moveRushCar,
  rushExitBlockers,
  rushExitClear,
  rushHint,
  rushIsSolved,
  rushMoveOptions,
  solveRushLevel,
} from '../src/logic/rush.js';

function seededRng(seed = 20261224) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('a random rush level always contains a red car and a valid exit row', () => {
  const level = createRushLevel('easy', 0, seededRng(5));
  const red = level.cars.find((car) => car.isRed);
  assert.ok(red);
  assert.equal(red.orientation, 'h');
  assert.equal(red.length, 2);
  assert.equal(level.exitRow, red.row);
  assert.equal(level.size, 6);
  assert.ok(level.cars.length >= RUSH_MODES.easy.baseCars);
});

test('a horizontal car slides along its row until a blocker, and cannot leave its lane', () => {
  const level = {
    size: 6,
    exitRow: 2,
    cars: [
      { id: 1, row: 2, col: 0, length: 2, orientation: 'h', isRed: true },
      { id: 2, row: 2, col: 4, length: 2, orientation: 'h', isRed: false },
      { id: 3, row: 1, col: 1, length: 2, orientation: 'v', isRed: false },
    ],
  };
  const options = rushMoveOptions(level, 1);
  assert.deepEqual(options, [{ row: 2, col: 1 }, { row: 2, col: 2 }]);
  assert.equal(moveRushCar(level, 1, 2, 2)?.cars[0].col, 2);
  assert.equal(moveRushCar(level, 1, 2, 3), null);
  assert.equal(moveRushCar(level, 1, 1, 0), null);
});

test('the red car is solved only after it reaches the right edge', () => {
  const level = {
    size: 6,
    exitRow: 2,
    cars: [{ id: 1, row: 2, col: 3, length: 2, orientation: 'h', isRed: true }],
  };
  assert.equal(rushIsSolved(level), false);
  const next = moveRushCar(level, 1, 2, 4);
  assert.equal(rushIsSolved(next), true);
  assert.equal(rushExitClear(next), true);
});

test('the exit is clear as soon as the lane ahead of the red car is empty', () => {
  const blocked = {
    size: 6,
    exitRow: 2,
    cars: [
      { id: 1, row: 2, col: 0, length: 2, orientation: 'h', isRed: true },
      { id: 2, row: 1, col: 3, length: 2, orientation: 'v', isRed: false },
    ],
  };
  assert.equal(rushExitClear(blocked), false);
  assert.equal(rushIsSolved(blocked), false);
  assert.deepEqual(rushExitBlockers(blocked).map((car) => car.id), [2]);

  // Sliding the vertical blocker up opens the lane while the red car is still
  // sitting in column 0: this is exactly the state that triggers auto-exit.
  const opened = moveRushCar(blocked, 2, 0, 3);
  assert.equal(rushExitClear(opened), true);
  assert.equal(rushIsSolved(opened), false);
  assert.equal(opened.cars.find((car) => car.isRed).col, 0);
  assert.deepEqual(rushExitBlockers(opened), []);
});

test('a horizontal car parked in the red car lane blocks the exit only once', () => {
  const level = {
    size: 6,
    exitRow: 2,
    cars: [
      { id: 1, row: 2, col: 0, length: 2, orientation: 'h', isRed: true },
      { id: 2, row: 2, col: 3, length: 2, orientation: 'h', isRed: false },
    ],
  };
  assert.deepEqual(rushExitBlockers(level).map((car) => car.id), [2]);
  assert.equal(rushExitClear(level), false);
});

test('the solver clears the exit lane without parking the red car at the last column', () => {
  const level = {
    size: 6,
    exitRow: 2,
    cars: [
      { id: 1, row: 2, col: 0, length: 2, orientation: 'h', isRed: true },
      { id: 2, row: 1, col: 3, length: 2, orientation: 'v', isRed: false },
      { id: 3, row: 4, col: 3, length: 2, orientation: 'h', isRed: false },
    ],
  };
  const result = solveRushLevel(level, 100000);
  assert.equal(result.solved, true);
  assert.deepEqual(result.path, [{ carId: 2, row: 0, col: 3 }]);
  assert.ok(result.path.every((step) => step.carId !== 1));

  let next = level;
  for (const step of result.path) {
    next = moveRushCar(next, step.carId, step.row, step.col);
    assert.ok(next);
  }
  assert.equal(rushExitClear(next), true);
  assert.equal(rushIsSolved(next), false);
  assert.equal(next.cars.find((car) => car.isRed).col, 0);
});

test('random rush levels are solvable and the solver returns the next hint move', () => {
  for (const mode of ['easy', 'standard']) {
    for (let levelIndex = 0; levelIndex < 4; levelIndex += 1) {
      const level = createRushLevel(mode, levelIndex, seededRng(31 + levelIndex));
      const result = solveRushLevel(level, 100000);
      assert.equal(result.solved, true, `${mode} ${levelIndex}`);
      assert.ok(result.path.length > 0);
      const hint = rushHint(level);
      assert.ok(hint);
      assert.ok(level.cars.some((car) => car.id === hint.carId));
      // The hint should free the lane; moving the red car itself is never needed.
      assert.equal(level.cars.find((car) => car.id === hint.carId).isRed, false);
    }
  }
});

test('following the solver path opens the exit for auto-exit on a generated board', () => {
  let level = createRushLevel('easy', 2, seededRng(17));
  const result = solveRushLevel(level, 100000);
  assert.equal(result.solved, true);
  assert.ok(result.path.length >= 3);
  for (const step of result.path) {
    const next = moveRushCar(level, step.carId, step.row, step.col);
    assert.ok(next, `step ${JSON.stringify(step)}`);
    level = next;
  }
  assert.equal(rushExitClear(level), true);
  assert.equal(rushIsSolved(level), false);
  assert.equal(level.cars.find((car) => car.isRed).col, 0);
});

test('rush keeps generating solvable random boards at high endless levels', () => {
  for (const mode of ['easy', 'standard']) {
    for (const levelIndex of [30, 100, 500]) {
      const level = createRushLevel(mode, levelIndex, seededRng(700 + levelIndex));
      assert.equal(solveRushLevel(level, 100000).solved, true, `${mode} ${levelIndex}`);
      assert.ok(level.cars.length <= RUSH_MODES[mode].maxCars);
    }
  }
});

test('the fallback board is never already clear and is solvable through the exit lane', () => {
  const level = createRushLevel('easy', 0, () => 0.999);
  const red = level.cars.find((car) => car.isRed);
  assert.equal(red.col, 0);
  assert.equal(rushExitClear(level), false);
  assert.ok(rushExitBlockers(level).length > 0);

  const result = solveRushLevel(level, 100000);
  assert.equal(result.solved, true);
  assert.ok(result.path.length >= 2);
  let next = level;
  for (const step of result.path) {
    next = moveRushCar(next, step.carId, step.row, step.col);
    assert.ok(next, `step ${JSON.stringify(step)}`);
  }
  assert.equal(rushExitClear(next), true);
});
