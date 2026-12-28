/**
 * 一键挪车 · 逻辑层
 *
 * 6×6 停车场。每辆车占 2–3 格，横向或纵向，带一个固定朝向的箭头。
 * 只要箭头前方一路空到边界，点一下就能直接驶出；否则被挡住。
 *
 * 关卡用「反向放置」生成：从空场开始，每次放下的新车都必须满足
 * “它前方到边界没有任何已有车辆”。这样倒着放车的顺序反过来，
 * 就是一条一定存在的清场顺序。清车只会让场地更空，不会越走越死。
 */

export const PARKING_SIZE = 6;
export const PARKING_LEVEL_TOTAL = 999;
export const PARKING_HINTS = 3;

export const PARKING_DIRECTIONS = ['up', 'right', 'down', 'left'];

/** 每个方向在棋盘坐标里的增量：先 up 后顺时针。 */
export const PARKING_DELTAS = {
  up: { dr: -1, dc: 0 },
  right: { dr: 0, dc: 1 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
};

export const PARKING_MODES = {
  easy: {
    name: '轻松',
    baseCars: 5,
    maxCars: 8,
    rampLevels: 120,
    baseThreeChance: 0.06,
    maxThreeChance: 0.34,
    minClearable: 2,
    maxClearableRatio: 0.6,
  },
  standard: {
    name: '挑战',
    baseCars: 7,
    maxCars: 11,
    rampLevels: 120,
    baseThreeChance: 0.16,
    maxThreeChance: 0.5,
    minClearable: 1,
    maxClearableRatio: 0.42,
  },
};

export function parkingModeConfig(mode) {
  return PARKING_MODES[mode] || PARKING_MODES.easy;
}

/** 某关的目标车辆数、3 格车比例等。难度随关卡平滑上升，到 999 关封顶。 */
export function parkingLevelConfig(mode, levelIndex = 0) {
  const cfg = parkingModeConfig(mode);
  const index = clampInt(levelIndex, 0, PARKING_LEVEL_TOTAL - 1);
  const progress = Math.min(1, index / cfg.rampLevels);
  let cars = Math.round(cfg.baseCars + (cfg.maxCars - cfg.baseCars) * progress);
  // 过了爬坡期后，每隔几关少放一辆车，让高关卡的阵型也有疏密变化。
  if (index > cfg.rampLevels && index % 5 === 0) cars = Math.max(cfg.baseCars, cars - 1);
  const threeChance = cfg.baseThreeChance + (cfg.maxThreeChance - cfg.baseThreeChance) * progress;
  return {
    cars,
    threeChance,
    minClearable: cfg.minClearable,
    maxClearable: Math.max(cfg.minClearable, Math.ceil(cars * cfg.maxClearableRatio)),
  };
}

/* ------------------------------------------------------------------ */
/* 车辆几何                                                             */
/* ------------------------------------------------------------------ */

/** 一辆车覆盖的格子（从车尾到车头，按行/列递增排列）。 */
export function parkingCarCells(car) {
  const cells = [];
  for (let i = 0; i < car.length; i += 1) {
    cells.push({
      row: car.row + (car.orientation === 'v' ? i : 0),
      col: car.col + (car.orientation === 'h' ? i : 0),
    });
  }
  return cells;
}

/** 车头所在的格子：箭头从这一格指出去。 */
export function parkingCarFront(car) {
  if (car.orientation === 'h') {
    return {
      row: car.row,
      col: car.direction === 'right' ? car.col + car.length - 1 : car.col,
    };
  }
  return {
    row: car.direction === 'down' ? car.row + car.length - 1 : car.row,
    col: car.col,
  };
}

/**
 * 车头前方一直到边界的格子（不含车身自己的格子）。
 * 这些格子必须全部为空，车才能驶出。
 */
export function parkingExitPath(car, size = PARKING_SIZE) {
  const front = parkingCarFront(car);
  const delta = PARKING_DELTAS[car.direction] || { dr: 0, dc: 0 };
  const path = [];
  let row = front.row + delta.dr;
  let col = front.col + delta.dc;
  while (row >= 0 && row < size && col >= 0 && col < size) {
    path.push({ row, col });
    row += delta.dr;
    col += delta.dc;
  }
  return path;
}

export function parkingIsValidCar(car, size = PARKING_SIZE) {
  if (!car || !Number.isInteger(car.row) || !Number.isInteger(car.col)) return false;
  if (car.orientation !== 'h' && car.orientation !== 'v') return false;
  if (car.length !== 2 && car.length !== 3) return false;
  const horizontal = car.orientation === 'h';
  const validDirection = horizontal
    ? car.direction === 'left' || car.direction === 'right'
    : car.direction === 'up' || car.direction === 'down';
  if (!validDirection) return false;
  return parkingCarCells(car).every(
    (cell) => cell.row >= 0 && cell.row < size && cell.col >= 0 && cell.col < size,
  );
}

/** 棋盘占位表：每格是 car id 或 null（也兼容还没有 id 的临时车）。 */
export function createParkingBoard(cars, size = PARKING_SIZE) {
  const board = Array.from({ length: size }, () => Array(size).fill(null));
  for (const car of cars) {
    for (const cell of parkingCarCells(car)) {
      if (cell.row >= 0 && cell.row < size && cell.col >= 0 && cell.col < size) {
        board[cell.row][cell.col] = car.id ?? car;
      }
    }
  }
  return board;
}

/* ------------------------------------------------------------------ */
/* 出口判定                                                             */
/* ------------------------------------------------------------------ */

/** 返回箭头前方第一辆挡路的车；一路畅通返回 null。 */
export function parkingBlocker(car, cars, size = PARKING_SIZE) {
  const path = parkingExitPath(car, size);
  if (!path.length) return null;
  const pathKeys = new Set(path.map((cell) => cell.row * size + cell.col));
  for (const other of cars) {
    if (other === car) continue;
    if (car.id != null && other.id === car.id) continue;
    if (parkingCarCells(other).some((cell) => pathKeys.has(cell.row * size + cell.col))) return other;
  }
  return null;
}

export function parkingCanExit(car, cars, size = PARKING_SIZE) {
  return parkingBlocker(car, cars, size) === null;
}

/** 当前所有能直接驶出的车（按 level.cars 原顺序）。 */
export function parkingClearableCars(level) {
  const size = level.size || PARKING_SIZE;
  return level.cars.filter((car) => parkingCanExit(car, level.cars, size));
}

/** 一次点击的完整判定信息，供界面做抖动、挡路高亮与提示车道。 */
export function parkingExitInfo(level, carId) {
  const car = level.cars.find((item) => item.id === carId);
  if (!car) return null;
  const path = parkingExitPath(car, level.size || PARKING_SIZE);
  const blocker = parkingBlocker(car, level.cars, level.size || PARKING_SIZE);
  return { car, path, blocker, canExit: blocker === null };
}

/** 清掉一辆车：只有当前能驶出的车才会被移除，否则返回 null（不改变原对象）。 */
export function parkingRemoveCar(level, carId) {
  const size = level.size || PARKING_SIZE;
  const car = level.cars.find((item) => item.id === carId);
  if (!car) return null;
  if (!parkingCanExit(car, level.cars, size)) return null;
  return { ...level, cars: level.cars.filter((item) => item.id !== carId) };
}

export function parkingIsSolved(level) {
  return level.cars.length === 0;
}

/** 给提示挑一辆现在能走的车：出口路线最短、车身更长、id 更小优先。 */
export function parkingHint(level) {
  const size = level.size || PARKING_SIZE;
  const clearable = parkingClearableCars(level);
  if (!clearable.length) return null;
  let best = null;
  for (const car of clearable) {
    const path = parkingExitPath(car, size);
    if (
      !best ||
      path.length < best.path.length ||
      (path.length === best.path.length &&
        (car.length > best.car.length || (car.length === best.car.length && car.id < best.car.id)))
    ) {
      best = { car, path };
    }
  }
  return {
    carId: best.car.id,
    index: level.cars.indexOf(best.car),
    path: best.path,
  };
}

/* ------------------------------------------------------------------ */
/* 求解器                                                               */
/* ------------------------------------------------------------------ */

/**
 * 贪心求解：每一步任取一辆当前能驶出的车清掉。
 * 清车是单调的（只会让路更空），所以只要这一局存在清场顺序，
 * 贪心就一定能把所有车清完；反之就会停在无车可走的状态。
 */
export function solveParkingLevel(level) {
  const size = level.size || PARKING_SIZE;
  let cars = level.cars.map((car) => ({ ...car }));
  const order = [];
  while (cars.length) {
    let pick = null;
    let pickPath = null;
    for (const car of cars) {
      if (!parkingCanExit(car, cars, size)) continue;
      const path = parkingExitPath(car, size);
      if (
        !pick ||
        path.length < pickPath.length ||
        (path.length === pickPath.length &&
          (car.length > pick.length || (car.length === pick.length && car.id < pick.id)))
      ) {
        pick = car;
        pickPath = path;
      }
    }
    if (!pick) return { solved: false, order, remaining: cars.length };
    order.push(pick.id);
    cars = cars.filter((car) => car.id !== pick.id);
  }
  return { solved: true, order, remaining: 0 };
}

/* ------------------------------------------------------------------ */
/* 计分                                                                 */
/* ------------------------------------------------------------------ */

/** 每清掉一辆车的即时得分：2 格 10 分，3 格 15 分。 */
export function parkingCarPoints(car) {
  return car.length >= 3 ? 15 : 10;
}

/**
 * 过关奖励 = 基础 80 + 关卡进度奖励（每 10 关 +5，封顶 60）
 *          + 剩余提示 × 20 + 少撞墙奖励（30 起，每次被挡 -5，最低 0）
 *          + 挑战模式 +40。
 */
export function parkingLevelBonus({
  mode = 'easy',
  hintsLeft = PARKING_HINTS,
  blockedClicks = 0,
  levelIndex = 0,
} = {}) {
  const hints = Math.max(0, Math.min(PARKING_HINTS, Math.floor(Number(hintsLeft) || 0)));
  const blocked = Math.max(0, Math.floor(Number(blockedClicks) || 0));
  const level = clampInt(levelIndex, 0, PARKING_LEVEL_TOTAL - 1);
  const base = 80 + Math.min(60, Math.floor(level / 10) * 5);
  const hintBonus = hints * 20;
  const cleanBonus = Math.max(0, 30 - blocked * 5);
  const modeBonus = mode === 'standard' ? 40 : 0;
  return base + hintBonus + cleanBonus + modeBonus;
}

/* ------------------------------------------------------------------ */
/* 反向放置生成                                                         */
/* ------------------------------------------------------------------ */

const ORIENTATION_DIRS = {
  h: ['left', 'right'],
  v: ['up', 'down'],
};

function clampInt(value, min, max) {
  const number = Math.floor(Number(value));
  if (!Number.isFinite(number)) return min;
  return Math.max(min, Math.min(max, number));
}

function shuffleWithRng(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 枚举所有“能通过反向放置检验”的候选车位：
 * 车身格子与前方出口路径都不与已放置的车重叠。
 * 同时记录它会挡住多少辆已有车（用于让阵型更有层次）。
 */
export function parkingPlacements(cars, size = PARKING_SIZE, { allowThree = true } = {}) {
  const occupancy = Array.from({ length: size }, () => Array(size).fill(null));
  for (const car of cars) {
    for (const cell of parkingCarCells(car)) occupancy[cell.row][cell.col] = car;
  }
  const existingPaths = cars.map((car) => ({ car, path: parkingExitPath(car, size) }));
  const clearable = new Set(cars.filter((car) => parkingCanExit(car, cars, size)));
  const placements = [];
  const lengths = allowThree ? [2, 3] : [2];

  for (const orientation of ['h', 'v']) {
    for (const length of lengths) {
      const maxStart = size - length;
      if (maxStart < 0) continue;
      for (const direction of ORIENTATION_DIRS[orientation]) {
        const rowLimit = orientation === 'h' ? size - 1 : maxStart;
        const colLimit = orientation === 'h' ? maxStart : size - 1;
        for (let row = 0; row <= rowLimit; row += 1) {
          for (let col = 0; col <= colLimit; col += 1) {
            const candidate = { row, col, length, orientation, direction };
            const cells = parkingCarCells(candidate);
            if (cells.some((cell) => occupancy[cell.row][cell.col])) continue;
            const path = parkingExitPath(candidate, size);
            if (path.some((cell) => occupancy[cell.row][cell.col])) continue;
            const cellKeys = new Set(cells.map((cell) => cell.row * size + cell.col));
            let blocksClearable = 0;
            let blocksTotal = 0;
            for (const item of existingPaths) {
              if (!item.path.some((cell) => cellKeys.has(cell.row * size + cell.col))) continue;
              blocksTotal += 1;
              if (clearable.has(item.car)) blocksClearable += 1;
            }
            placements.push({ ...candidate, path, blocksClearable, blocksTotal });
          }
        }
      }
    }
  }
  return placements;
}

function pickWeightedPlacement(placements, rng, threeChance) {
  const wantsThree = rng() < threeChance;
  let pool = placements.filter((item) => (item.length === 3) === wantsThree);
  if (!pool.length) pool = placements;
  let total = 0;
  const weights = pool.map((item) => {
    // 优先放能挡住“当前可走车辆”的位置，制造需要依次拆解的层次；
    // 同时保留一定随机性，避免每关都长成同一种结构。
    const weight = 1 + item.blocksClearable * 6 + item.blocksTotal * 1.4 + (item.length === 3 ? 0.4 : 0);
    total += weight;
    return weight;
  });
  let roll = rng() * total;
  for (let i = 0; i < pool.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function buildLevelFromPlacement(placed, mode, levelIndex, rng) {
  const size = PARKING_SIZE;
  const count = placed.length;
  // 给车辆随机分配 id（颜色跟着 id 走），避免“颜色顺序=清场顺序”被看出来。
  const idOrder = shuffleWithRng(
    Array.from({ length: count }, (_, index) => index),
    rng,
  );
  const cars = placed
    .map((car, index) => ({
      id: idOrder[index] + 1,
      row: car.row,
      col: car.col,
      length: car.length,
      orientation: car.orientation,
      direction: car.direction,
    }))
    .sort((a, b) => a.id - b.id);
  // 反向放置的倒序就是一条现成的清场顺序。
  const solution = placed.map((_, index) => idOrder[index] + 1).reverse();
  return { size, mode, levelIndex, cars, solution };
}

function attemptParkingLayout(mode, levelIndex, cfg, rng) {
  const placed = [];
  for (let step = 0; step < cfg.cars; step += 1) {
    const placements = parkingPlacements(placed, PARKING_SIZE, { allowThree: true });
    if (!placements.length) break;
    const pick = pickWeightedPlacement(placements, rng, cfg.threeChance);
    placed.push({
      row: pick.row,
      col: pick.col,
      length: pick.length,
      orientation: pick.orientation,
      direction: pick.direction,
    });
  }
  const level = buildLevelFromPlacement(placed, mode, levelIndex, rng);
  const clearable = parkingClearableCars(level);
  return { level, clearableCount: clearable.length };
}

function layoutScore(candidate, cfg) {
  const { level, clearableCount } = candidate;
  const count = level.cars.length;
  const target = cfg.cars;
  const idealClearable = Math.min(cfg.maxClearable, Math.max(cfg.minClearable, Math.ceil(target * 0.3)));
  let score = 0;
  if (count === target) score += 1000;
  else score += count * 60;
  if (count < target) score -= (target - count) * 12;
  score -= Math.abs(clearableCount - idealClearable) * 18;
  if (clearableCount < cfg.minClearable) score -= 200;
  if (clearableCount > cfg.maxClearable) score -= (clearableCount - cfg.maxClearable) * 30;
  if (count >= 5 && clearableCount === count) score -= 120;
  return score;
}

function fallbackParkingLevel(mode, levelIndex) {
  // 手工排的反向放置阵型：清场顺序 6 → 5 → 4 → 3 → 2 → 1。
  const cars = [
    { id: 1, row: 0, col: 0, length: 2, orientation: 'h', direction: 'right' },
    { id: 2, row: 0, col: 2, length: 2, orientation: 'h', direction: 'right' },
    { id: 3, row: 2, col: 4, length: 2, orientation: 'v', direction: 'down' },
    { id: 4, row: 4, col: 3, length: 2, orientation: 'h', direction: 'left' },
    { id: 5, row: 4, col: 0, length: 2, orientation: 'h', direction: 'left' },
    { id: 6, row: 0, col: 5, length: 2, orientation: 'v', direction: 'up' },
  ];
  return {
    size: PARKING_SIZE,
    mode: mode === 'standard' ? 'standard' : 'easy',
    levelIndex,
    cars,
    solution: [6, 5, 4, 3, 2, 1],
  };
}

/**
 * 生成一关。
 * @param {'easy'|'standard'} mode
 * @param {number} levelIndex 0–998
 * @param {() => number} rng 随机源；每日挑战由 main.js 在挂载前给 Math.random 播种
 */
export function createParkingLevel(mode = 'easy', levelIndex = 0, rng = Math.random) {
  const canonicalMode = mode === 'standard' ? 'standard' : 'easy';
  const index = clampInt(levelIndex, 0, PARKING_LEVEL_TOTAL - 1);
  const cfg = parkingLevelConfig(canonicalMode, index);
  const attempts = 40;
  let best = null;
  let bestScore = -Infinity;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const candidate = attemptParkingLayout(canonicalMode, index, cfg, rng);
    const { level, clearableCount } = candidate;
    const count = level.cars.length;
    const fullEnough = count >= Math.min(cfg.cars, 4);
    const withinClearable = clearableCount >= cfg.minClearable && clearableCount <= cfg.maxClearable;
    const hasBlocked = count < 5 || clearableCount < count;
    if (fullEnough && count === cfg.cars && withinClearable && hasBlocked) {
      return applyParkingSpecials({ ...level, clearableAtStart: clearableCount }, rng);
    }
    const score = layoutScore(candidate, cfg);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (best && best.level.cars.length >= Math.min(cfg.cars, 4)) {
    return applyParkingSpecials({ ...best.level, clearableAtStart: best.clearableCount }, rng);
  }
  return applyParkingSpecials({ ...fallbackParkingLevel(canonicalMode, index), clearableAtStart: 2 }, rng);
}

/** 把 0–998 的关卡号安全地夹到范围内。 */
export function parkingClampLevel(levelIndex) {
  return clampInt(levelIndex, 0, PARKING_LEVEL_TOTAL - 1);
}

/* ------------------------------------------------------------------ */
/* 特殊车：冰封车 / 问号车 / 检查站                                      */
/* ------------------------------------------------------------------ */

/**
 * 某关的特殊车配置：
 * - 第 1–4 关保持纯基础车，先把规则学会；
 * - 第 5 关起，每 5 关一个「冰封检查站」，保证至少 1 辆冰封车；
 * - 第 10 关起出现问号车；第 40 关起每 40 关一个「冰封 BOSS」（2 冰封 + 1 问号）；
 * - 普通关按关卡进度缓慢提高冰封/问号车概率，封顶后不再上涨。
 */
export function parkingSpecialConfig(levelIndex = 0) {
  const index = parkingClampLevel(levelIndex);
  const level = index + 1;
  const frozenChance = index < 4 ? 0 : Math.min(0.28, 0.08 + (index - 4) * 0.003);
  const mysteryChance = index < 9 ? 0 : Math.min(0.2, 0.06 + (index - 9) * 0.002);
  const checkpoint = level % 5 === 0;
  const boss = level % 40 === 0;
  return { frozenChance, mysteryChance, checkpoint, boss };
}

function applyParkingSpecials(level, rng) {
  const cfg = parkingSpecialConfig(level.levelIndex);
  const cars = level.cars.map((car) => ({ ...car, ice: false, hidden: false }));
  if (!cars.length) return { ...level, cars, special: { checkpoint: false, boss: false, frozen: 0, mystery: 0 } };
  const order = shuffleWithRng(cars.map((car) => car.id), rng);
  const maxFrozen = Math.min(3, Math.max(1, Math.floor(cars.length / 3)));
  const maxMystery = Math.min(2, Math.max(1, Math.floor(cars.length / 4)));
  let frozen = 0;
  let mystery = 0;
  const assign = (id, kind) => {
    const car = cars.find((item) => item.id === id);
    if (!car || car.ice || car.hidden) return false;
    if (kind === 'frozen') {
      if (frozen >= maxFrozen) return false;
      car.ice = true;
      frozen += 1;
      return true;
    }
    if (mystery >= maxMystery) return false;
    car.hidden = true;
    mystery += 1;
    return true;
  };

  if (cfg.boss) {
    assign(order[0], 'frozen');
    assign(order[1], 'frozen');
    assign(order[2], 'mystery');
  } else if (cfg.checkpoint) {
    assign(order[0], 'frozen');
    if (cars.length >= 7 && rng() < 0.5) assign(order[1], 'mystery');
  }
  for (const id of order) {
    const car = cars.find((item) => item.id === id);
    if (!car || car.ice || car.hidden) continue;
    if (frozen < maxFrozen && rng() < cfg.frozenChance) {
      car.ice = true;
      frozen += 1;
      continue;
    }
    if (mystery < maxMystery && rng() < cfg.mysteryChance) {
      car.hidden = true;
      mystery += 1;
    }
  }
  return { ...level, cars, special: { checkpoint: cfg.checkpoint, boss: cfg.boss, frozen, mystery } };
}

/** 点一下冰封车：破冰（不驶出）。返回新关卡；不是冰封车则返回 null。 */
export function parkingBreakIce(level, carId) {
  const car = level && level.cars ? level.cars.find((item) => item.id === carId) : null;
  if (!car || !car.ice) return null;
  return { ...level, cars: level.cars.map((item) => (item.id === carId ? { ...item, ice: false } : item)) };
}

/** 点一下问号车：揭晓箭头（不驶出）。返回新关卡；不是问号车则返回 null。 */
export function parkingRevealCar(level, carId) {
  const car = level && level.cars ? level.cars.find((item) => item.id === carId) : null;
  if (!car || !car.hidden) return null;
  return { ...level, cars: level.cars.map((item) => (item.id === carId ? { ...item, hidden: false } : item)) };
}

/* ------------------------------------------------------------------ */
/* 章节与动物司机                                                       */
/* ------------------------------------------------------------------ */

/** 每 80 关一个章节；四章一轮，320 关之后进入「回响」循环。 */
export const PARKING_CHAPTER_SIZE = 80;

export const PARKING_CHAPTERS = [
  {
    id: 'dawn',
    name: '晨光停车场',
    tagline: '清晨第一缕光，先把出口让出来。',
    banner: 'assets/parking/chapters/chapter-1.webp',
  },
  {
    id: 'forest',
    name: '森林木屋',
    tagline: '松针落在车顶，木屋旁的路要慢慢理。',
    banner: 'assets/parking/chapters/chapter-2.webp',
  },
  {
    id: 'seaside',
    name: '海边小镇',
    tagline: '海风把车鸣吹散，灯塔下不许堵车。',
    banner: 'assets/parking/chapters/chapter-3.webp',
  },
  {
    id: 'night',
    name: '夜市灯火',
    tagline: '灯笼亮起，晚归的车都要顺利回家。',
    banner: 'assets/parking/chapters/chapter-4.webp',
  },
];

/** 8 位小动物司机（封面由 mmx 生成，见 docs/art-prompts.md）。 */
export const PARKING_DRIVERS = [
  { id: 'bear', name: '小熊', img: 'assets/parking/drivers/bear.webp' },
  { id: 'rabbit', name: '小兔', img: 'assets/parking/drivers/rabbit.webp' },
  { id: 'cat', name: '小猫', img: 'assets/parking/drivers/cat.webp' },
  { id: 'puppy', name: '小狗', img: 'assets/parking/drivers/puppy.webp' },
  { id: 'fox', name: '小狐', img: 'assets/parking/drivers/fox.webp' },
  { id: 'panda', name: '小熊猫', img: 'assets/parking/drivers/panda.webp' },
  { id: 'duck', name: '小鸭', img: 'assets/parking/drivers/duck.webp' },
  { id: 'deer', name: '小鹿', img: 'assets/parking/drivers/deer.webp' },
];

/**
 * 某一关所属章节：返回章节信息、章内进度与是否已进入「回响」循环。
 * 第 1 章 1–80 关，第 2 章 81–160 关，依此类推；321 关起回到第 1 章并标记 echo。
 */
export function parkingChapterFor(levelIndex = 0) {
  const index = parkingClampLevel(levelIndex);
  const chapterNumber = Math.floor(index / PARKING_CHAPTER_SIZE) + 1;
  const chapterIndex = (chapterNumber - 1) % PARKING_CHAPTERS.length;
  const loop = Math.floor((chapterNumber - 1) / PARKING_CHAPTERS.length);
  const chapter = PARKING_CHAPTERS[chapterIndex];
  const within = index % PARKING_CHAPTER_SIZE;
  return {
    ...chapter,
    chapterNumber,
    chapterIndex,
    loop,
    echo: loop > 0,
    within,
    number: within + 1,
    size: PARKING_CHAPTER_SIZE,
  };
}

/**
 * 给一辆车分配小动物司机：同一关里按车号稳定分配，章节推进时整体轮换，
 * 这样同一关的司机不会因为重开而变，换章又有新鲜感。
 */
export function parkingDriverFor(car, levelIndex = 0) {
  const chapter = Math.floor(parkingClampLevel(levelIndex) / PARKING_CHAPTER_SIZE);
  const id = Math.max(1, Math.floor(Number(car && car.id) || 1));
  const index = ((id - 1) + chapter * 3) % PARKING_DRIVERS.length;
  return { ...PARKING_DRIVERS[index], index };
}
