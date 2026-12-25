export const RUSH_SIZE = 6;

export const RUSH_MODES = {
  easy: { name: '轻松', baseCars: 5, maxCars: 8 },
  standard: { name: '挑战', baseCars: 7, maxCars: 11 },
};

export function rushModeConfig(mode) {
  return RUSH_MODES[mode] || RUSH_MODES.easy;
}

export function rushCarCells(car) {
  return Array.from({ length: car.length }, (_, index) => ({
    row: car.row + (car.orientation === 'v' ? index : 0),
    col: car.col + (car.orientation === 'h' ? index : 0),
  }));
}

export function createRushBoard(cars, size = RUSH_SIZE) {
  const board = Array.from({ length: size }, () => Array(size).fill(null));
  for (const car of cars) {
    for (const cell of rushCarCells(car)) {
      if (cell.row >= 0 && cell.row < size && cell.col >= 0 && cell.col < size) {
        board[cell.row][cell.col] = car.id;
      }
    }
  }
  return board;
}

export function rushCanPlace(cars, candidate, size = RUSH_SIZE) {
  const board = createRushBoard(cars, size);
  for (const cell of rushCarCells(candidate)) {
    if (cell.row < 0 || cell.row >= size || cell.col < 0 || cell.col >= size) return false;
    if (board[cell.row][cell.col] !== null) return false;
  }
  return true;
}

export function rushIsSolved(level) {
  const red = level.cars.find((car) => car.isRed);
  return Boolean(red && red.col + red.length >= level.size);
}

export function rushExitBlockers(level) {
  const red = level.cars.find((car) => car.isRed);
  if (!red || red.orientation !== 'h' || red.row !== level.exitRow) return [];
  if (red.col + red.length >= level.size) return [];
  const board = createRushBoard(level.cars.filter((car) => car.id !== red.id), level.size);
  const blockers = [];
  for (let col = red.col + red.length; col < level.size; col += 1) {
    const id = board[red.row][col];
    if (id === null) continue;
    const car = level.cars.find((item) => item.id === id);
    if (car && !blockers.some((item) => item.id === car.id)) blockers.push(car);
  }
  return blockers;
}

/**
 * The red car can leave on its own as soon as every cell between its front
 * bumper and the right-hand exit is empty. The player never has to drag the
 * red car all the way to the last column.
 */
export function rushExitClear(level) {
  const red = level.cars.find((car) => car.isRed);
  if (!red || red.orientation !== 'h' || red.row !== level.exitRow) return false;
  if (red.col + red.length >= level.size) return true;
  return rushExitBlockers(level).length === 0;
}

export function rushStateKey(level) {
  return level.cars
    .map((car) => `${car.id}:${car.row}:${car.col}`)
    .sort()
    .join('|');
}

export function rushMoveOptions(level, carId) {
  const car = level.cars.find((item) => item.id === carId);
  if (!car) return [];
  const board = createRushBoard(level.cars.filter((item) => item.id !== carId), level.size);
  const options = [];
  if (car.orientation === 'h') {
    for (let col = car.col - 1; col >= 0; col -= 1) {
      if (board[car.row][col] !== null) break;
      options.push({ row: car.row, col });
    }
    for (let col = car.col + car.length; col < level.size; col += 1) {
      if (board[car.row][col] !== null) break;
      options.push({ row: car.row, col: col - car.length + 1 });
    }
  } else {
    for (let row = car.row - 1; row >= 0; row -= 1) {
      if (board[row][car.col] !== null) break;
      options.push({ row, col: car.col });
    }
    for (let row = car.row + car.length; row < level.size; row += 1) {
      if (board[row][car.col] !== null) break;
      options.push({ row: row - car.length + 1, col: car.col });
    }
  }
  return options;
}

export function moveRushCar(level, carId, row, col) {
  const car = level.cars.find((item) => item.id === carId);
  if (!car) return null;
  const options = rushMoveOptions(level, carId);
  if (!options.some((option) => option.row === row && option.col === col)) return null;
  return {
    ...level,
    cars: level.cars.map((item) => (item.id === carId ? { ...item, row, col } : item)),
  };
}

export function solveRushLevel(level, maxVisited = 80000) {
  if (rushExitClear(level)) return { solved: true, path: [], visited: 0 };
  const queue = [{ cars: level.cars.map((car) => ({ ...car })), path: [] }];
  const visited = new Set([rushStateKey(level)]);
  let head = 0;
  while (head < queue.length && visited.size < maxVisited) {
    const current = queue[head];
    head += 1;
    for (const car of current.cars) {
      for (const option of rushMoveOptions({ ...level, cars: current.cars }, car.id)) {
        // Sliding the red car right can only happen when the exit is already
        // clear (which is a terminal state), and moving it right never helps
        // another car. Only leftward red moves (for custom boards where the
        // red car starts further right) can open a lane, so skip the rest.
        if (car.isRed && option.col >= car.col) continue;
        const cars = current.cars.map((item) =>
          item.id === car.id ? { ...item, row: option.row, col: option.col } : item,
        );
        const next = { ...level, cars };
        const key = rushStateKey(next);
        if (visited.has(key)) continue;
        visited.add(key);
        const path = [...current.path, { carId: car.id, row: option.row, col: option.col }];
        if (rushExitClear(next)) return { solved: true, path, visited: visited.size };
        queue.push({ cars, path });
      }
    }
  }
  return { solved: false, path: [], visited: visited.size };
}

function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function addRandomCar(cars, size, rng, id) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const orientation = rng() < 0.55 ? 'h' : 'v';
    const length = rng() < 0.25 ? 3 : 2;
    const row = randomInt(rng, 0, size - 1);
    const col = randomInt(rng, 0, size - 1);
    const candidate = { id, row, col, length, orientation, isRed: false };
    if (rushCanPlace(cars, candidate, size)) {
      cars.push(candidate);
      return true;
    }
  }
  return false;
}

function fallbackRushLevel(size) {
  const cars = [{ id: 1, row: 2, col: 0, length: 2, orientation: 'h', isRed: true }];
  // A vertical car blocks the red car's lane. It can back out to the top row
  // once the horizontal car parked above it slides aside, so the fallback
  // board still takes two deliberate moves.
  cars.push({ id: 2, row: 1, col: 3, length: 2, orientation: 'v', isRed: false });
  cars.push({ id: 3, row: 0, col: 3, length: 2, orientation: 'h', isRed: false });
  cars.push({ id: 4, row: 4, col: 3, length: 2, orientation: 'h', isRed: false });
  cars.push({ id: 5, row: 0, col: 0, length: 2, orientation: 'v', isRed: false });
  return { size, cars, exitRow: 2 };
}

export function createRushLevel(mode = 'easy', levelIndex = 0, rng = Math.random) {
  const config = rushModeConfig(mode);
  const size = RUSH_SIZE;
  const targetCars = Math.min(config.maxCars, config.baseCars + Math.floor(levelIndex / 2));
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const redRow = randomInt(rng, 0, size - 1);
    const cars = [{ id: 1, row: redRow, col: 0, length: 2, orientation: 'h', isRed: true }];
    for (let id = 2; id <= targetCars; id += 1) addRandomCar(cars, size, rng, id);
    if (cars.length < targetCars) continue;
    // A horizontal car stuck in the red car's lane can never leave that lane,
    // so the board would be unsolvable. Skipping it up front keeps generation
    // fast without changing which boards are accepted.
    if (cars.some((car) => !car.isRed && car.orientation === 'h' && car.row === redRow)) continue;
    const level = { size, cars, exitRow: redRow };
    if (rushExitClear(level)) continue;
    const solved = solveRushLevel(level, 50000);
    if (solved.solved && solved.path.length >= 3) return level;
  }
  return fallbackRushLevel(size);
}

export function rushHint(level) {
  const result = solveRushLevel(level, 80000);
  if (!result.solved || !result.path.length) return null;
  return result.path[0];
}
