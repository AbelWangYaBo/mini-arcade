import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENT_DEFS,
  ACHIEVEMENT_TOTAL,
  GAME_PROGRESS,
  defaultProfile,
  dailySeed,
  evaluateAchievements,
  getDailyCount,
  getDailyQuests,
  getDailyStreak,
  getLocalDateKey,
  getMilestoneInfo,
  getWeeklyProgress,
  normalizeProfile,
  recordDaily,
  recordPlay,
} from '../src/lib/profile.js';

test('the achievement wall defines five achievements for each of the 20 games', () => {
  assert.equal(ACHIEVEMENT_TOTAL, 100);
  assert.equal(ACHIEVEMENT_DEFS.length, 100);
  assert.equal(Object.keys(GAME_PROGRESS).length, 20);
  for (const gameId of Object.keys(GAME_PROGRESS)) {
    assert.equal(ACHIEVEMENT_DEFS.filter((def) => def.gameId === gameId).length, 5);
  }
  assert.equal(new Set(ACHIEVEMENT_DEFS.map((def) => def.id)).size, 100);
});

test('profile plays and score milestones unlock achievements without duplicates', () => {
  const profile = defaultProfile();
  recordPlay(profile, 'marble');
  let unlocked = evaluateAchievements(profile, 'marble', { plays: 1, score: 0, won: false });
  assert.deepEqual(unlocked.map((def) => def.key), ['first']);
  unlocked = evaluateAchievements(profile, 'marble', { plays: 5, score: 800, won: false });
  assert.deepEqual(unlocked.map((def) => def.key), ['regular', 'bronze']);
  assert.deepEqual(evaluateAchievements(profile, 'marble', { plays: 5, score: 800, won: false }), []);
  assert.equal(profile.achievements['marble:first'] !== undefined, true);
  assert.equal(profile.achievements['marble:gold'], undefined);
});

test('winning a game unlocks the gold achievement even below its score threshold', () => {
  const profile = defaultProfile();
  const unlocked = evaluateAchievements(profile, 'primal', { plays: 1, score: 10, won: true });
  assert.ok(unlocked.some((def) => def.key === 'gold'));
});

test('milestone tiers expose the next tier and remaining score', () => {
  assert.equal(getMilestoneInfo('marble', null).tier, 0);
  assert.equal(getMilestoneInfo('marble', { score: 800 }).currentLabel, '铜牌');
  const mid = getMilestoneInfo('marble', { score: 1000 });
  assert.equal(mid.tier, 1);
  assert.equal(mid.nextLabel, '银牌');
  assert.equal(mid.remaining, 1500);
  assert.equal(getMilestoneInfo('marble', { score: 99999 }).currentLabel, '金牌');
  assert.equal(getMilestoneInfo('marble', { score: 100, won: true }).currentLabel, '金牌');
});

test('daily records, completion count, and local streak are deterministic per date', () => {
  const profile = defaultProfile();
  const today = '2026-12-24';
  recordDaily(profile, 'marble', { score: 1200, won: false }, today);
  recordDaily(profile, 'marble', { score: 900, won: false }, today);
  assert.equal(getDailyCount(profile, today), 1);
  assert.equal(profile.daily[today].marble.score, 1200);
  assert.equal(profile.daily[today].marble.attempts, 2);
  recordDaily(profile, 'arrow', { score: 300, won: true }, '2026-12-23');
  recordDaily(profile, 'arrow', { score: 300, won: true }, '2026-12-22');
  assert.equal(getDailyStreak(profile, today), 3);
  assert.equal(getDailyStreak(profile, '2026-12-25'), 3);
  assert.equal(getDailyStreak(profile, '2026-12-27'), 0);
});

test('daily seeds differ by game and date and normalize old profile shapes', () => {
  assert.notEqual(dailySeed('marble', '2026-12-24'), dailySeed('arrow', '2026-12-24'));
  assert.notEqual(dailySeed('marble', '2026-12-24'), dailySeed('marble', '2026-12-25'));
  assert.match(dailySeed('marble', '2026-12-24'), /^daily:2026-12-24:marble:v1$/);
  assert.deepEqual(normalizeProfile(null), defaultProfile());
  assert.equal(normalizeProfile({ stats: { plays: 4 } }).stats.plays, 4);
  assert.equal(getLocalDateKey(new Date(2026, 11, 24)), '2026-12-24');
});

test('recordPlay tracks per-day activity and daily quests rotate with the date', () => {
  const profile = defaultProfile();
  recordPlay(profile, 'sudoku', { dateKey: '2026-12-24' });
  recordPlay(profile, 'marble', { dateKey: '2026-12-24' });
  recordPlay(profile, 'marble', { dateKey: '2026-12-24' });
  recordDaily(profile, 'sudoku', { score: 1200, won: true }, '2026-12-24');
  assert.equal(profile.activity['2026-12-24'].plays, 3);
  assert.equal(profile.activity['2026-12-24'].games.sudoku, 1);
  assert.equal(profile.activity['2026-12-24'].games.marble, 2);
  const quests = getDailyQuests(profile, '2026-12-24');
  assert.equal(quests.length, 3);
  assert.equal(new Set(quests.map((quest) => quest.id)).size, 3);
  assert.ok(quests.every((quest) => quest.progress <= quest.target));
  assert.deepEqual(quests.map((quest) => quest.id), ['daily-once', 'logic-once', 'arcade-once']);
  assert.ok(quests.every((quest) => quest.done));
  const fresh = getDailyQuests(defaultProfile(), '2026-12-24');
  assert.ok(fresh.every((quest) => !quest.done));
  assert.notDeepEqual(getDailyQuests(profile, '2026-12-25').map((q) => q.id), quests.map((q) => q.id));
});

test('weekly progress counts active days from Monday through Sunday', () => {
  const profile = defaultProfile();
  recordPlay(profile, 'sudoku', { dateKey: '2026-12-24' });
  recordPlay(profile, 'sudoku', { dateKey: '2026-12-24' });
  recordPlay(profile, 'marble', { dateKey: '2026-12-25' });
  recordPlay(profile, 'marble', { dateKey: '2026-12-27' });
  const weekly = getWeeklyProgress(profile, '2026-12-24');
  assert.equal(weekly.days, 3);
  assert.equal(weekly.plays, 4);
  assert.equal(weekly.target, 5);
  assert.equal(getWeeklyProgress(defaultProfile(), '2026-12-24').days, 0);
});

test('daily quests count the new parking games as logic and robot as arcade', () => {
  const profile = defaultProfile();
  recordPlay(profile, 'parking', { dateKey: '2026-12-24' });
  recordPlay(profile, 'robot', { dateKey: '2026-12-24' });
  const quests = getDailyQuests(profile, '2026-12-24');
  assert.equal(quests.find((quest) => quest.id === 'logic-once').done, true);
  assert.equal(quests.find((quest) => quest.id === 'arcade-once').done, true);
  const matchProfile = defaultProfile();
  recordPlay(matchProfile, 'matchpark', { dateKey: '2026-12-24' });
  assert.equal(getDailyQuests(matchProfile, '2026-12-24').find((quest) => quest.id === 'logic-once').done, true);
});
