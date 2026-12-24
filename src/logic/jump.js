export const JUMP_WORLD = {
  width: 1000,
  height: 620,
  minY: 265,
  maxY: 455,
};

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

export function simulateJumpTrajectory(platforms, fromIndex, power, mode = 'easy') {
  const config = jumpModeConfig(mode);
  const start = platforms[fromIndex];
  if (!start) return { points: [], landing: null };
  const { vx, vy: initialVy } = jumpVelocity(power, mode);
  let x = start.x + start.width / 2;
  let y = start.y;
  let vy = initialVy;
  let previousY = y;
  const points = [{ x, y }];
  const dt = 1 / 120;
  let elapsed = 0;
  for (let step = 0; step < 600; step += 1) {
    x += vx * dt;
    vy += config.gravity * dt;
    y += vy * dt;
    elapsed += dt;
    points.push({ x, y });
    if (vy > 0) {
      for (let index = fromIndex + 1; index < platforms.length; index += 1) {
        const platform = platforms[index];
        if (
          x >= platform.x &&
          x <= platform.x + platform.width &&
          previousY <= platform.y &&
          y >= platform.y
        ) {
          const center = platform.x + platform.width / 2;
          const perfect = Math.abs(x - center) <= platform.width * config.perfectRatio;
          return {
            points,
            landing: { index, x, y: platform.y, time: elapsed, perfect },
          };
        }
      }
    }
    previousY = y;
    if (y > JUMP_WORLD.height + 120) break;
  }
  return { points, landing: null };
}

export function simulateJumpLanding(platforms, fromIndex, power, mode = 'easy') {
  return simulateJumpTrajectory(platforms, fromIndex, power, mode).landing;
}

export function findJumpPower(platforms, fromIndex, mode = 'easy', steps = 40) {
  for (let i = 0; i <= steps; i += 1) {
    const power = i / steps;
    const landing = simulateJumpLanding(platforms, fromIndex, power, mode);
    if (landing && landing.index === fromIndex + 1) return { power, landing };
  }
  return null;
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
