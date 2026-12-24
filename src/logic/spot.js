export const SPOT_KINDS = ['leaf', 'star', 'flower', 'mushroom', 'cloud', 'moon'];

export const SPOT_MODES = {
  easy: {
    seconds: 60,
    target: 800,
    penalty: 1.5,
    timeBonus: 1.5,
    sizes: [4, 4, 4, 4, 5],
  },
  standard: {
    seconds: 50,
    target: 1200,
    penalty: 2.5,
    timeBonus: 1,
    sizes: [4, 4, 4, 5, 5, 5, 5, 5, 6],
  },
};

export function spotModeConfig(mode) {
  return SPOT_MODES[mode] || SPOT_MODES.easy;
}

export function spotGridSize(mode, round) {
  const { sizes } = spotModeConfig(mode);
  return sizes[Math.min(sizes.length - 1, Math.max(0, round))];
}

export function spotRoundScore(streak) {
  return 100 + Math.min(5, Math.max(0, streak)) * 20;
}

export function createSpotRound(mode, round, rng = Math.random) {
  const size = spotGridSize(mode, round);
  const kind = SPOT_KINDS[Math.floor(rng() * SPOT_KINDS.length)];
  const oddIndex = Math.floor(rng() * size * size);
  return {
    kind,
    size,
    round,
    oddIndex,
    oddVariant: 1,
    normalVariant: 0,
  };
}

export function isSpotHit(round, index) {
  return round.oddIndex === index;
}
