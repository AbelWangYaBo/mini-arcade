import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RUSH_MODES,
  createRushLevel,
  moveRushCar,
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
    }
  }
});

test('following the solver path clears a generated board', () => {
  let level = createRushLevel('easy', 2, seededRng(17));
  const result = solveRushLevel(level, 100000);
  assert.equal(result.solved, true);
  for (const step of result.path) {
    const next = moveRushCar(level, step.carId, step.row, step.col);
    assert.ok(next, `step ${JSON.stringify(step)}`);
    level = next;
  }
  assert.equal(rushIsSolved(level), true);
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
