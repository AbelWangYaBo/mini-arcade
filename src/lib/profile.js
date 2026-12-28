import { getItem, setItem } from './storage.js';

export const PROFILE_KEY = 'arcade-profile';
export const PROFILE_VERSION = 1;

/**
 * Per-game score milestones and achievement thresholds. The score thresholds
 * are deliberately modest: they should be reachable in a few normal sessions,
 * with the gold tier acting as a longer score-chase target.
 */
export const GAME_PROGRESS = {
  primal: { name: '原始超进化', milestones: [3000, 15000, 60000] },
  merge: { name: '微尘合体', milestones: [80, 300, 900] },
  squad: { name: '进化小兵', milestones: [300, 1200, 3000] },
  gravity: { name: '无敌消除', milestones: [1000, 2000, 3500] },
  hero: { name: '小人大作战', milestones: [300, 1000, 2500] },
  jump: { name: '跳跳云', milestones: [100, 400, 1000] },
  idiom: { name: '字字成章', milestones: [300, 700, 1500] },
  garden2048: { name: '2048 花圃', milestones: [1000, 4000, 10000] },
  arrow: { name: '一箭清空', milestones: [300, 1000, 2500] },
  sokoban: { name: '小小搬运工', milestones: [300, 1200, 3000] },
  spot: { name: '火眼金睛', milestones: [400, 800, 1500] },
  tetris: { name: '方块庭院', milestones: [1000, 5000, 15000] },
  marble: { name: '弹珠花园', milestones: [800, 2500, 6000] },
  rush: { name: '挪车逃生', milestones: [300, 1200, 3000] },
  sudoku: { name: '数独庭院', milestones: [300, 1000, 1800] },
  minesweeper: { name: '扫雷花园', milestones: [300, 1000, 1800] },
  watersort: { name: '水排序花园', milestones: [300, 1000, 2000] },
  parking: { name: '一键挪车', milestones: [300, 1200, 3000] },
  matchpark: { name: '四色车位', milestones: [300, 1200, 3000] },
  robot: { name: '机器人棋阵', milestones: [300, 1200, 3000] },
};

export const TIER_NAMES = ['铜牌', '银牌', '金牌'];

const ACHIEVEMENT_TITLES = [
  ['first', '初次见面', '完成 1 局'],
  ['regular', '常来玩', '累计完成 5 局'],
  ['bronze', '小有所成', '最佳得分达到铜牌线'],
  ['silver', '游刃有余', '最佳得分达到银牌线'],
  ['gold', '一代宗师', '最佳得分达到金牌线，或成功通关'],
];

export const ACHIEVEMENT_DEFS = Object.entries(GAME_PROGRESS).flatMap(([gameId, info]) =>
  ACHIEVEMENT_TITLES.map(([key, title, desc], index) => {
    const milestone = info.milestones[index - 2];
    const description =
      key === 'bronze' || key === 'silver' || key === 'gold'
        ? `${desc}（${milestone} 分）`
        : desc;
    return {
      id: `${gameId}:${key}`,
      gameId,
      key,
      title,
      desc: description,
      tier: index < 2 ? 0 : index - 2,
    };
  }),
);

export const ACHIEVEMENT_TOTAL = ACHIEVEMENT_DEFS.length;

export function defaultProfile() {
  return {
    version: PROFILE_VERSION,
    achievements: {},
    daily: {},
    activity: {},
    stats: { plays: 0, wins: 0, lastPlayedAt: null },
    games: {},
  };
}

export function normalizeProfile(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  return {
    ...base,
    ...raw,
    achievements: raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {},
    daily: raw.daily && typeof raw.daily === 'object' ? raw.daily : {},
    activity: raw.activity && typeof raw.activity === 'object' ? raw.activity : {},
    stats: { ...base.stats, ...(raw.stats && typeof raw.stats === 'object' ? raw.stats : {}) },
    games: raw.games && typeof raw.games === 'object' ? raw.games : {},
  };
}

export function loadProfile() {
  try {
    const parsed = JSON.parse(getItem(PROFILE_KEY) || 'null');
    return normalizeProfile(parsed);
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile) {
  try {
    setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage can be unavailable in private modes; the session still works.
  }
}

export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dailySeed(gameId, dateKey = getLocalDateKey()) {
  return `daily:${dateKey}:${gameId}:v1`;
}

export function getDailyRecord(profile, gameId, dateKey = getLocalDateKey()) {
  return profile?.daily?.[dateKey]?.[gameId] || null;
}

export function getDailyCount(profile, dateKey = getLocalDateKey()) {
  return Object.keys(profile?.daily?.[dateKey] || {}).length;
}

export function getDailyStreak(profile, todayKey = getLocalDateKey()) {
  const daily = profile?.daily || {};
  const hasDay = (key) => Object.keys(daily[key] || {}).length > 0;
  const cursor = new Date(`${todayKey}T12:00:00`);
  if (!hasDay(todayKey)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (hasDay(getLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getMilestoneInfo(gameId, best) {
  const thresholds = GAME_PROGRESS[gameId]?.milestones || [];
  const score = Math.max(0, Number(best?.score) || 0);
  let tier = 0;
  while (tier < thresholds.length && score >= thresholds[tier]) tier += 1;
  // Gold is also unlocked by clearing a game, so a win is shown as gold even
  // when the raw score is below the gold threshold.
  if (best?.won) tier = thresholds.length;
  const next = tier < thresholds.length ? thresholds[tier] : null;
  return {
    tier,
    thresholds,
    currentLabel: tier > 0 ? TIER_NAMES[tier - 1] : null,
    nextLabel: tier < thresholds.length ? TIER_NAMES[tier] : null,
    next,
    remaining: next === null ? 0 : Math.max(0, next - score),
  };
}

function meetsAchievement(def, best) {
  const plays = Number(best?.plays) || 0;
  const score = Number(best?.score) || 0;
  if (def.key === 'first') return plays >= 1;
  if (def.key === 'regular') return plays >= 5;
  const threshold = GAME_PROGRESS[def.gameId]?.milestones[def.tier] ?? Infinity;
  if (def.key === 'gold') return score >= threshold || Boolean(best?.won);
  return score >= threshold;
}

export function evaluateAchievements(profile, gameId, best) {
  const unlocked = [];
  for (const def of ACHIEVEMENT_DEFS) {
    if (def.gameId !== gameId) continue;
    if (profile.achievements[def.id]) continue;
    if (!meetsAchievement(def, best)) continue;
    profile.achievements[def.id] = new Date().toISOString();
    unlocked.push(def);
  }
  return unlocked;
}

export function achievementDefsForGame(gameId) {
  return ACHIEVEMENT_DEFS.filter((def) => def.gameId === gameId);
}

export function getUnlockedAchievementCount(profile) {
  return Object.keys(profile?.achievements || {}).length;
}

export function recordPlay(profile, gameId, { won = false, dateKey = getLocalDateKey() } = {}) {
  profile.stats.plays = (Number(profile.stats.plays) || 0) + 1;
  if (won) profile.stats.wins = (Number(profile.stats.wins) || 0) + 1;
  profile.stats.lastPlayedAt = new Date().toISOString();
  const gameStats = profile.games[gameId] || { plays: 0, wins: 0, lastPlayedAt: null };
  gameStats.plays = (Number(gameStats.plays) || 0) + 1;
  if (won) gameStats.wins = (Number(gameStats.wins) || 0) + 1;
  gameStats.lastPlayedAt = profile.stats.lastPlayedAt;
  profile.games[gameId] = gameStats;
  const day = profile.activity[dateKey] || (profile.activity[dateKey] = { plays: 0, games: {} });
  day.plays = (Number(day.plays) || 0) + 1;
  day.games[gameId] = (Number(day.games[gameId]) || 0) + 1;
  return profile;
}

export function recordDaily(profile, gameId, { score = 0, won = false } = {}, dateKey = getLocalDateKey()) {
  const day = profile.daily[dateKey] || (profile.daily[dateKey] = {});
  const previous = day[gameId];
  day[gameId] = {
    score: Math.max(Number(previous?.score) || 0, Math.max(0, Math.round(Number(score) || 0))),
    won: Boolean(previous?.won || won),
    attempts: (Number(previous?.attempts) || 0) + 1,
    playedAt: new Date().toISOString(),
  };
  return day[gameId];
}

const DAILY_QUEST_POOL = [
  {
    id: 'two-games',
    title: '换个口味',
    desc: '今天玩 2 款不同游戏',
    target: 2,
    metric: (day) => Object.keys(day.games || {}).length,
  },
  {
    id: 'three-rounds',
    title: '手气正好',
    desc: '今天完成 3 局 / 关',
    target: 3,
    metric: (day) => Number(day.plays) || 0,
  },
  {
    id: 'daily-once',
    title: '每日打卡',
    desc: '完成 1 次每日挑战',
    target: 1,
    metric: (_day, daily) => Object.keys(daily || {}).length,
  },
  {
    id: 'logic-once',
    title: '逻辑时间',
    desc: '今天玩 1 局数独 / 扫雷 / 水排序 / 停车谜题',
    target: 1,
    metric: (day) =>
      ['sudoku', 'minesweeper', 'watersort', 'parking', 'matchpark'].some((id) => day.games?.[id] > 0) ? 1 : 0,
  },
  {
    id: 'arcade-once',
    title: '街机时间',
    desc: '今天玩 1 局弹珠 / 原始超进化 / 机器人 / 动作游戏',
    target: 1,
    metric: (day) =>
      ['marble', 'primal', 'merge', 'squad', 'hero', 'rush', 'robot', 'arrow', 'sokoban', 'tetris', 'gravity', 'jump', 'idiom', 'garden2048', 'spot'].some(
        (id) => day.games?.[id] > 0,
      )
        ? 1
        : 0,
  },
];

function dateHash(dateKey) {
  return [...String(dateKey)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
}

export function getDailyQuests(profile, dateKey = getLocalDateKey()) {
  const day = profile?.activity?.[dateKey] || { plays: 0, games: {} };
  const daily = profile?.daily?.[dateKey] || {};
  const pool = [...DAILY_QUEST_POOL];
  const start = dateHash(dateKey) % pool.length;
  const picked = [0, 1, 2].map((offset) => pool[(start + offset) % pool.length]);
  return picked.map((quest) => {
    const progress = Math.min(quest.target, quest.metric(day, daily));
    return {
      id: quest.id,
      title: quest.title,
      desc: quest.desc,
      target: quest.target,
      progress,
      done: progress >= quest.target,
    };
  });
}

function parseLocalDateKey(dateKey) {
  const [year, month, day] = String(dateKey).split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function getWeeklyProgress(profile, dateKey = getLocalDateKey()) {
  const date = parseLocalDateKey(dateKey);
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate() + mondayOffset);
  let days = 0;
  let plays = 0;
  for (let i = 0; i < 7; i += 1) {
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = getLocalDateKey(cursor);
    const activity = profile?.activity?.[key];
    if (activity?.plays > 0) {
      days += 1;
      plays += Number(activity.plays) || 0;
    }
  }
  return { days, plays, target: 5 };
}
