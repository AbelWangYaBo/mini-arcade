export const JUMP_WORLD = {
  width: 1000,
  height: 620,
  minY: 265,
  maxY: 455,
};

// The preview and the live flight both advance with this fixed step. A fixed
// step keeps the dashed preview and the real landing pixel-identical even when
// the display runs at 60 / 120 / 30 Hz.
export const JUMP_STEP = 1 / 120;
export const JUMP_MAX_STEPS = 600;

export const JUMP_MODES = {
  easy: {
    minGap: 96,
    maxGap: 168,
    minWidth: 98,
    maxWidth: 162,
    yJitter: 24,
    chargeTime: 0.95,
    minVx: 235,
    maxVx: 570,
    minVy: 300,
    maxVy: 520,
    gravity: 1120,
    perfectRatio: 0.2,
  },
  standard: {
    minGap: 126,
    maxGap: 232,
    minWidth: 64,
    maxWidth: 116,
    yJitter: 48,
    chargeTime: 0.9,
    minVx: 225,
    maxVx: 600,
    minVy: 300,
    maxVy: 540,
    gravity: 1120,
    perfectRatio: 0.17,
  },
};

export function jumpModeConfig(mode) {
  return JUMP_MODES[mode] || JUMP_MODES.easy;
}

export function jumpVelocity(power, mode = 'easy') {
  const config = jumpModeConfig(mode);
  const p = Math.max(0, Math.min(1, power));
  return {
    vx: config.minVx + (config.maxVx - config.minVx) * p,
    vy: -(config.minVy + (config.maxVy - config.minVy) * p),
  };
}

export function advanceJumpCharge(charge, dt, chargeTime) {
  const next = Math.max(0, charge) + Math.max(0, dt) / Math.max(0.001, chargeTime);
  const loops = Math.floor(next);
  return { charge: next - loops, loops };
}

export function createJumpStartPlatform() {
  return { x: 70, y: 388, width: 172, height: 34 };
}

export function createNextJumpPlatform(previous, mode = 'easy', rng = Math.random) {
  const config = jumpModeConfig(mode);
  const gap = config.minGap + rng() * (config.maxGap - config.minGap);
  const width = config.minWidth + rng() * (config.maxWidth - config.minWidth);
  const y = Math.max(
    JUMP_WORLD.minY,
    Math.min(JUMP_WORLD.maxY, previous.y + (rng() * 2 - 1) * config.yJitter),
  );
  return {
    x: previous.x + previous.width + gap,
    y,
    width,
    height: 34,
  };
}

// A single airborne body. `startX` is the hopper's real horizontal position
// (it may have landed off-centre on the previous platform); when omitted the
// jump starts from the platform centre, which is what course generation uses.
export function createJumpFlight(platforms, fromIndex, power, mode = 'easy', startX = null) {
  const start = platforms[fromIndex];
  if (!start) return null;
  const { vx, vy: initialVy } = jumpVelocity(power, mode);
  return {
    fromIndex,
    x: Number.isFinite(startX) ? startX : start.x + start.width / 2,
    y: start.y,
    vx,
    vy: initialVy,
    previousY: start.y,
    elapsed: 0,
  };
}

// Advance a flight by exactly JUMP_STEP. Returns:
//   null                       -> still in the air
//   { missed: true }           -> fell below the world
//   { index, x, y, time, perfect } -> landed on a platform
// The live game and simulateJumpTrajectory share this function, so the preview
// can never disagree with the actual landing.
export function stepJumpFlight(flight, platforms, mode = 'easy') {
  const config = jumpModeConfig(mode);
  flight.previousY = flight.y;
  flight.x += flight.vx * JUMP_STEP;
  flight.vy += config.gravity * JUMP_STEP;
  flight.y += flight.vy * JUMP_STEP;
  flight.elapsed += JUMP_STEP;
  if (flight.vy > 0) {
    for (let index = flight.fromIndex + 1; index < platforms.length; index += 1) {
      const platform = platforms[index];
      if (
        flight.x >= platform.x &&
        flight.x <= platform.x + platform.width &&
        flight.previousY <= platform.y &&
        flight.y >= platform.y
      ) {
        const center = platform.x + platform.width / 2;
        const perfect = Math.abs(flight.x - center) <= platform.width * config.perfectRatio;
        return {
          index,
          x: flight.x,
          y: platform.y,
          time: flight.elapsed,
          perfect,
        };
      }
    }
  }
  if (flight.y > JUMP_WORLD.height + 120) return { missed: true };
  return null;
}

export function simulateJumpTrajectory(platforms, fromIndex, power, mode = 'easy', startX = null) {
  const flight = createJumpFlight(platforms, fromIndex, power, mode, startX);
  if (!flight) return { points: [], landing: null };
  const points = [{ x: flight.x, y: flight.y }];
  let landing = null;
  for (let step = 0; step < JUMP_MAX_STEPS; step += 1) {
    const result = stepJumpFlight(flight, platforms, mode);
    points.push({ x: flight.x, y: flight.y });
    if (!result) continue;
    if (!result.missed) landing = result;
    break;
  }
  return { points, landing };
}

export function simulateJumpLanding(platforms, fromIndex, power, mode = 'easy', startX = null) {
  return simulateJumpTrajectory(platforms, fromIndex, power, mode, startX).landing;
}

export function findJumpPower(platforms, fromIndex, mode = 'easy', steps = 40, startX = null) {
  for (let i = 0; i <= steps; i += 1) {
    const power = i / steps;
    const landing = simulateJumpLanding(platforms, fromIndex, power, mode, startX);
    if (landing && landing.index === fromIndex + 1) return { power, landing };
  }
  return null;
}

// Find the calmest possible first jump: the power (and the whole contiguous
// power range) that lands on the next platform's centre band. The tutorial and
// the first-run power meter use this exact range, so "golden zone" in the guide
// is literally the range where the real landing is perfect.
export function findJumpTarget(platforms, fromIndex, mode = 'easy', startX = null, steps = 160) {
  const next = platforms[fromIndex + 1];
  if (!next) return null;
  const center = next.x + next.width / 2;
  let perfectBest = null;
  let perfectMin = null;
  let perfectMax = null;
  let anyBest = null;
  let anyMin = null;
  let anyMax = null;
  for (let i = 0; i <= steps; i += 1) {
    const power = i / steps;
    const landing = simulateJumpLanding(platforms, fromIndex, power, mode, startX);
    if (!landing || landing.index !== fromIndex + 1) continue;
    const distance = Math.abs(landing.x - center);
    if (!anyBest || distance < anyBest.distance) anyBest = { power, landing, distance };
    if (anyMin === null) anyMin = power;
    anyMax = power;
    if (landing.perfect) {
      if (!perfectBest || distance < perfectBest.distance) perfectBest = { power, landing, distance };
      if (perfectMin === null) perfectMin = power;
      perfectMax = power;
    }
  }
  if (perfectBest) {
    return {
      power: perfectBest.power,
      landing: perfectBest.landing,
      perfect: true,
      minPower: perfectMin,
      maxPower: perfectMax,
    };
  }
  if (anyBest) {
    return {
      power: anyBest.power,
      landing: anyBest.landing,
      perfect: false,
      minPower: anyMin,
      maxPower: anyMax,
    };
  }
  return null;
}

// Player-facing landing readout. It reports the real platform index and real
// perfect/plain result instead of an invented "metre" number.
export function describeJumpLanding(platforms, fromIndex, landing) {
  if (!landing) return { kind: 'miss', text: '落点：会掉下去' };
  const ahead = landing.index - fromIndex;
  const zone = landing.perfect ? '完美区' : '普通区';
  const kind = landing.perfect ? 'perfect' : 'landing';
  if (ahead <= 1) return { kind, text: `落点：下一块 · ${zone}` };
  return { kind, text: `落点：越过下一块 · 第 ${ahead} 块 · ${zone}` };
}

export function createJumpCourse(mode = 'easy', rng = Math.random, count = 4) {
  const platforms = [createJumpStartPlatform()];
  let guard = 0;
  while (platforms.length < count && guard < 200) {
    guard += 1;
    const candidate = createNextJumpPlatform(platforms[platforms.length - 1], mode, rng);
    const trial = [...platforms, candidate];
    if (findJumpPower(trial, trial.length - 2, mode)) {
      platforms.push(candidate);
    }
  }
  return platforms;
}

export function appendJumpPlatform(platforms, mode = 'easy', rng = Math.random) {
  for (let guard = 0; guard < 80; guard += 1) {
    const candidate = createNextJumpPlatform(platforms[platforms.length - 1], mode, rng);
    const trial = [...platforms, candidate];
    if (findJumpPower(trial, trial.length - 2, mode)) return candidate;
  }
  return createNextJumpPlatform(platforms[platforms.length - 1], mode, rng);
}

export function awardJump(platform, playerX, perfectStreak, mode = 'easy') {
  const config = jumpModeConfig(mode);
  const center = platform.x + platform.width / 2;
  const perfect = Math.abs(playerX - center) <= platform.width * config.perfectRatio;
  const nextStreak = perfect ? perfectStreak + 1 : 0;
  const gain = perfect ? 2 + Math.min(8, nextStreak) * 2 : 1;
  return { perfect, gain, perfectStreak: nextStreak };
}

export function jumpLandingBand(platform, playerX, mode = 'easy') {
  const config = jumpModeConfig(mode);
  const center = platform.x + platform.width / 2;
  const band = platform.width * config.perfectRatio;
  return {
    center,
    band,
    offset: playerX - center,
    perfect: Math.abs(playerX - center) <= band,
  };
}
