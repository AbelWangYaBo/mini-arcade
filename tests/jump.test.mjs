import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JUMP_MODES,
  JUMP_WORLD,
  advanceJumpCharge,
  awardJump,
  createJumpCourse,
  createJumpStartPlatform,
  createNextJumpPlatform,
  findJumpPower,
  jumpLandingBand,
  jumpModeConfig,
  jumpVelocity,
  simulateJumpLanding,
  simulateJumpTrajectory,
} from '../src/logic/jump.js';

function seededRng(seed = 123456789) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('holding longer makes the jump both faster and higher', () => {
  const low = jumpVelocity(0, 'easy');
  const high = jumpVelocity(1, 'easy');
  assert.ok(high.vx > low.vx);
  assert.ok(high.vy < low.vy);
  assert.deepEqual(jumpVelocity(-1, 'easy'), low);
  assert.deepEqual(jumpVelocity(2, 'easy'), high);
});

test('holding past full charge loops back to zero instead of sticking at 100%', () => {
  assert.deepEqual(advanceJumpCharge(0.5, 0.25, 1), { charge: 0.75, loops: 0 });
  const wrapped = advanceJumpCharge(0.9, 0.3, 1);
  assert.equal(wrapped.loops, 1);
  assert.ok(Math.abs(wrapped.charge - 0.2) < 1e-9);
  const big = advanceJumpCharge(0.9, 2.6, 1);
  assert.equal(big.loops, 3);
  assert.ok(big.charge >= 0 && big.charge < 1);
});

test('generated platforms move right and stay inside the world height', () => {
  const rng = seededRng(14);
  let previous = createJumpStartPlatform();
  for (let i = 0; i < 40; i += 1) {
    const next = createNextJumpPlatform(previous, 'standard', rng);
    assert.ok(next.x > previous.x + previous.width);
    assert.ok(next.width >= JUMP_MODES.standard.minWidth);
    assert.ok(next.width <= JUMP_MODES.standard.maxWidth);
    assert.ok(next.y >= JUMP_WORLD.minY && next.y <= JUMP_WORLD.maxY);
    previous = next;
  }
});

test('every platform in a generated course can be reached by some charge power', () => {
  for (const mode of ['easy', 'standard']) {
    for (let seed = 1; seed <= 30; seed += 1) {
      const platforms = createJumpCourse(mode, seededRng(seed), 6);
      assert.equal(platforms.length, 6, `${mode} seed ${seed}`);
      for (let i = 0; i < platforms.length - 1; i += 1) {
        const reachable = findJumpPower(platforms, i, mode);
        assert.ok(reachable, `${mode} seed ${seed} platform ${i + 1} unreachable`);
        assert.equal(reachable.landing.index, i + 1);
      }
    }
  }
});

test('simulated jumps can also land on a later platform or miss entirely', () => {
  const platforms = createJumpCourse('easy', seededRng(7), 5);
  let sawLater = false;
  let sawMiss = false;
  for (let power = 0; power <= 1; power += 0.01) {
    const landing = simulateJumpLanding(platforms, 0, power, 'easy');
    if (landing && landing.index > 1) sawLater = true;
    if (!landing) sawMiss = true;
  }
  assert.ok(sawLater || sawMiss);
});

test('the trajectory preview returns points and ends at the same landing as the physics result', () => {
  const platforms = createJumpCourse('easy', seededRng(7), 5);
  const reachable = findJumpPower(platforms, 0, 'easy');
  assert.ok(reachable);
  const trajectory = simulateJumpTrajectory(platforms, 0, reachable.power, 'easy');
  assert.ok(trajectory.points.length > 3);
  assert.ok(trajectory.landing);
  assert.equal(trajectory.landing.index, reachable.landing.index);
  assert.ok(Math.abs(trajectory.landing.x - reachable.landing.x) < 0.001);
  const last = trajectory.points[trajectory.points.length - 1];
  assert.ok(Math.abs(last.x - trajectory.landing.x) < 0.001);
  const miss = simulateJumpTrajectory(platforms, 0, 0, 'easy');
  assert.equal(miss.landing, null);
  assert.ok(miss.points.length > 3);
});

test('center landings build a streak and award more points', () => {
  const platform = { x: 100, y: 300, width: 120 };
  const center = platform.x + platform.width / 2;
  const first = awardJump(platform, center, 0, 'easy');
  assert.equal(first.perfect, true);
  assert.equal(first.perfectStreak, 1);
  assert.equal(first.gain, 4);
  const second = awardJump(platform, center, first.perfectStreak, 'easy');
  assert.equal(second.gain, 6);
  const edge = awardJump(platform, platform.x + 4, first.perfectStreak, 'easy');
  assert.equal(edge.perfect, false);
  assert.equal(edge.perfectStreak, 0);
  assert.equal(edge.gain, 1);
});

test('landing band matches the award rule', () => {
  const platform = { x: 100, y: 300, width: 150 };
  const center = platform.x + platform.width / 2;
  assert.equal(jumpLandingBand(platform, center, 'easy').perfect, true);
  assert.equal(jumpLandingBand(platform, center + 100, 'easy').perfect, false);
  assert.equal(jumpModeConfig('unknown'), JUMP_MODES.easy);
});
