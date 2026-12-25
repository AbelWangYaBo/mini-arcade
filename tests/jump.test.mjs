import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JUMP_STEP,
  JUMP_MODES,
  JUMP_WORLD,
  advanceJumpCharge,
  awardJump,
  createJumpFlight,
  createJumpCourse,
  createJumpStartPlatform,
  createNextJumpPlatform,
  describeJumpLanding,
  findJumpPower,
  findJumpTarget,
  jumpLandingBand,
  jumpModeConfig,
  jumpVelocity,
  simulateJumpLanding,
  simulateJumpTrajectory,
  stepJumpFlight,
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

test('live flight advanced at any frame pacing lands exactly where the preview says', () => {
  for (const mode of ['easy', 'standard']) {
    for (let seed = 1; seed <= 6; seed += 1) {
      const platforms = createJumpCourse(mode, seededRng(seed), 5);
      const fromIndex = seed % 3;
      const platform = platforms[fromIndex];
      const center = platform.x + platform.width / 2;
      // The hopper may stand off-centre after a plain landing; the preview must
      // start from that real position, not from the platform centre.
      const startX = center + (seed % 2 === 0 ? 17 : -13);
      const target = findJumpTarget(platforms, fromIndex, mode, startX);
      assert.ok(target, `${mode} seed ${seed}`);
      const preview = simulateJumpTrajectory(platforms, fromIndex, target.power, mode, startX);
      assert.ok(preview.landing);
      assert.equal(preview.landing.index, fromIndex + 1);

      // Emulate the game loop: variable frame deltas, fixed simulation steps.
      for (const frameDelta of [1 / 60, 1 / 120, 1 / 30, 0.021, 0.033]) {
        const flight = createJumpFlight(platforms, fromIndex, target.power, mode, startX);
        let accumulator = 0;
        let landing = null;
        for (let frame = 0; frame < 400 && !landing; frame += 1) {
          accumulator += frameDelta;
          while (accumulator >= JUMP_STEP) {
            accumulator -= JUMP_STEP;
            const result = stepJumpFlight(flight, platforms, mode);
            if (result) {
              landing = result;
              break;
            }
          }
        }
        assert.ok(landing, `${mode} seed ${seed} frame ${frameDelta}`);
        assert.equal(landing.index, preview.landing.index);
        assert.equal(landing.perfect, preview.landing.perfect);
        assert.ok(Math.abs(landing.x - preview.landing.x) < 1e-9);
        assert.ok(Math.abs(landing.time - preview.landing.time) < 1e-9);
      }
    }
  }
});

test('starting from an off-centre landing shifts the real landing by the same offset', () => {
  const platforms = createJumpCourse('standard', seededRng(21), 5);
  const platform = platforms[0];
  const center = platform.x + platform.width / 2;
  const power = findJumpTarget(platforms, 0, 'standard').power;
  const centered = simulateJumpLanding(platforms, 0, power, 'standard');
  const offset = 23;
  const shifted = simulateJumpLanding(platforms, 0, power, 'standard', center + offset);
  assert.ok(centered && shifted);
  assert.ok(Math.abs(shifted.x - centered.x - offset) < 1e-6);
  const preview = simulateJumpTrajectory(platforms, 0, power, 'standard', center + offset);
  const flight = createJumpFlight(platforms, 0, power, 'standard', center + offset);
  let landing = null;
  while (!landing) landing = stepJumpFlight(flight, platforms, 'standard');
  assert.ok(Math.abs(landing.x - preview.landing.x) < 1e-9);
});

test('the golden target window is exactly the set of powers that land in the perfect zone', () => {
  for (const mode of ['easy', 'standard']) {
    for (let seed = 1; seed <= 12; seed += 1) {
      const platforms = createJumpCourse(mode, seededRng(seed), 6);
      for (let i = 0; i < platforms.length - 1; i += 1) {
        const target = findJumpTarget(platforms, i, mode);
        assert.ok(target, `${mode} seed ${seed} platform ${i}`);
        assert.equal(target.perfect, true);
        assert.equal(target.landing.index, i + 1);
        assert.ok(target.landing.perfect);
        assert.ok(target.minPower <= target.power && target.power <= target.maxPower);
        for (const power of [target.minPower, target.power, target.maxPower]) {
          const landing = simulateJumpLanding(platforms, i, power, mode);
          assert.ok(landing && landing.perfect, `${mode} seed ${seed} platform ${i} power ${power}`);
        }
        const step = 1 / 160;
        if (target.minPower - step >= 0) {
          const before = simulateJumpLanding(platforms, i, target.minPower - step, mode);
          assert.ok(!before || before.index !== i + 1 || !before.perfect);
        }
        if (target.maxPower + step <= 1) {
          const after = simulateJumpLanding(platforms, i, target.maxPower + step, mode);
          assert.ok(!after || after.index !== i + 1 || !after.perfect);
        }
      }
    }
  }
});

test('landing readout reports the real platform and zone instead of a made-up distance', () => {
  const platforms = createJumpCourse('easy', seededRng(7), 5);
  assert.deepEqual(describeJumpLanding(platforms, 0, { index: 1, perfect: true }), {
    kind: 'perfect',
    text: '落点：下一块 · 完美区',
  });
  assert.deepEqual(describeJumpLanding(platforms, 0, { index: 1, perfect: false }), {
    kind: 'landing',
    text: '落点：下一块 · 普通区',
  });
  assert.deepEqual(describeJumpLanding(platforms, 0, { index: 2, perfect: false }), {
    kind: 'landing',
    text: '落点：越过下一块 · 第 2 块 · 普通区',
  });
  assert.deepEqual(describeJumpLanding(platforms, 0, null), {
    kind: 'miss',
    text: '落点：会掉下去',
  });
});
