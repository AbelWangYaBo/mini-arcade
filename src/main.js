import './styles.css';
import './styles/jump-v2.css';
import './styles/merge-v2.css';
import './styles/primal-v3.css';
import './styles/parking-v2.css';
import './styles/robot-v2.css';
import './styles/watersort-v2.css';
import './styles/rush-v2.css';
import './styles/matchpark-v2.css';
import './styles/handle-v2.css';
import './styles/feihua-v2.css';
import './styles/idiom-modes.css';
import './styles/jielong-v2.css';
import { GAMES, RESEARCH_SOURCES, gameById } from './games/meta.js';
import { DAILY_POEMS, dailyPoemFor, poemSpeechText } from './logic/daily-poem.js';
import { copyText } from './lib/clipboard.js';
import { cancelSpeech, toggleSpeech } from './lib/speech.js';
import { icon } from './lib/icons.js';
import { createAudio } from './lib/audio.js';
import { formatScore } from './lib/utils.js';
import { installQaSeed, isQaMode, setGameRandomSeed } from './lib/qa.js';
import {
  ACHIEVEMENT_DEFS,
  ACHIEVEMENT_TOTAL,
  achievementDefsForGame,
  dailySeed,
  evaluateAchievements,
  getDailyCount,
  getDailyQuests,
  getDailyRecord,
  getDailyStreak,
  getLocalDateKey,
  getMilestoneInfo,
  getUnlockedAchievementCount,
  getWeeklyProgress,
  loadProfile,
  recordDaily,
  recordPlay,
  saveProfile,
} from './lib/profile.js';
import {
  exportSaveData,
  exportSaveFile,
  getBackendInfo,
  getItem,
  importSaveData,
  setItem,
} from './lib/storage.js';
// Route-level code splitting: the home shell stays small and each game is
// fetched only when it is opened. This is the first step toward standalone
// per-game pages without changing the existing hash-router URLs.
const mounters = {
  primal: () => import('./games/primal.js').then((module) => module.mountPrimal),
  merge: () => import('./games/merge.js').then((module) => module.mountPrimal),
  squad: () => import('./games/squad.js').then((module) => module.mountSquad),
  gravity: () => import('./games/gravity.js').then((module) => module.mountGravity),
  hero: () => import('./games/hero.js').then((module) => module.mountHero),
  jump: () => import('./games/jump.js').then((module) => module.mountJump),
  idiom: () => import('./games/idiom.js').then((module) => module.mountIdiom),
  garden2048: () => import('./games/garden2048.js').then((module) => module.mountGarden2048),
  arrow: () => import('./games/arrow.js').then((module) => module.mountArrow),
  sokoban: () => import('./games/sokoban.js').then((module) => module.mountSokoban),
  spot: () => import('./games/spot.js').then((module) => module.mountSpot),
  tetris: () => import('./games/tetris.js').then((module) => module.mountTetris),
  marble: () => import('./games/marble.js').then((module) => module.mountMarble),
  rush: () => import('./games/rush.js').then((module) => module.mountRush),
  sudoku: () => import('./games/sudoku.js').then((module) => module.mountSudoku),
  minesweeper: () => import('./games/minesweeper.js').then((module) => module.mountMinesweeper),
  watersort: () => import('./games/watersort.js').then((module) => module.mountWaterSort),
  parking: () => import('./games/parking.js').then((module) => module.mountParking),
  matchpark: () => import('./games/matchpark.js').then((module) => module.mountMatchPark),
  robot: () => import('./games/robot.js').then((module) => module.mountRobot),
};

installQaSeed();
const qaMode = isQaMode(window.location.search);
window.__arcadeQaDebug = qaMode;

const app = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');
const audio = createAudio();
let deferredInstallPrompt = null;
let dailyPoemPreview = null;
const POEM_FAV_KEY = 'arcade-poem-favs';

const storedMode = getItem('arcade-mode');
const state = {
  view: 'home',
  currentId: null,
  mode: storedMode === 'standard' ? 'standard' : 'easy',
  muted: getItem('arcade-muted') === '1',
  handle: null,
  modalOpen: false,
  homeScroll: 0,
  lastFocus: null,
  genreFilter: 'all',
  dailyDate: null,
  variant: null,
};

let bestAll = loadBest();
let profile = loadProfile();
audio.setMuted(state.muted);

function loadBest() {
  try {
    return JSON.parse(getItem('arcade-best') || '{}') || {};
  } catch {
    return {};
  }
}

function persistBest() {
  try {
    setItem('arcade-best', JSON.stringify(bestAll));
  } catch {
    // Local storage can be unavailable in private modes; the games still work.
  }
}

function bestText(best) {
  if (!best) return '还没玩过';
  if (best.won) return `已通关 · 最佳 ${formatScore(best.score)}`;
  return `最佳 ${formatScore(best.score)}`;
}

function bestShort(best) {
  if (!best) return '还没玩过';
  return `${best.won ? '已通关 · ' : ''}最佳 ${formatScore(best.score)}`;
}

function milestoneText(gameId, best) {
  if (!best) return '还没有最佳记录，先开一局。';
  const info = getMilestoneInfo(gameId, best);
  const base = best.won ? `已通关 · 最佳 ${formatScore(best.score)}` : `最佳 ${formatScore(best.score)}`;
  if (info.tier >= info.thresholds.length) return `${base} · ${info.currentLabel}`;
  return `${base} · 距${info.nextLabel}还差 ${formatScore(info.remaining)} 分`;
}

function dailyButtonLabel(gameId) {
  const today = getLocalDateKey();
  const done = Boolean(getDailyRecord(profile, gameId, today));
  if (state.dailyDate === today) return done ? '今日已完成 · 重玩' : '每日挑战中';
  if (done) return '今日已完成 · 重玩';
  return '每日挑战';
}

function profileStripMarkup() {
  const today = getLocalDateKey();
  const dailyCount = getDailyCount(profile, today);
  const streak = getDailyStreak(profile, today);
  const unlocked = getUnlockedAchievementCount(profile);
  const percent = Math.round((dailyCount / Math.max(1, GAMES.length)) * 100);
  return `
    <section class="profile-strip container" id="profile-strip" aria-labelledby="profile-title">
      <div class="profile-strip__copy">
        <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> YOUR PLAYROOM · 本地档案</p>
        <h2 id="profile-title">今日挑战 <strong>${dailyCount} / ${GAMES.length}</strong></h2>
        <div class="profile-strip__bar" aria-hidden="true"><i style="width:${percent}%"></i></div>
        <p>每天每款一次同题挑战；完成即计入连续天数。所有进度只保存在这台设备，可导入导出。</p>
      </div>
      <div class="profile-strip__stats">
        <div><strong>${streak}</strong><span>连续天数</span></div>
        <div><strong>${unlocked} / ${ACHIEVEMENT_TOTAL}</strong><span>成就</span></div>
        <div><strong>${profile.stats.plays || 0}</strong><span>累计局数</span></div>
      </div>
      <div class="profile-strip__actions">
        <button class="btn btn--coral btn--small" id="daily-random" type="button">${icon('target', 16)} 今日随机挑战</button>
        <button class="btn btn--ghost btn--small" id="open-achievements" type="button">${icon('trophy', 16)} 成就墙</button>
        <button class="btn btn--ghost btn--small" id="open-poem-favs" type="button">${icon('heart', 16)} 我的诗签</button>
        <button class="btn btn--ghost btn--small" id="share-card" type="button">${icon('download', 16)} 复制成绩卡</button>
      </div>
    </section>
  `;
}

function buildShareCardText() {
  const today = getLocalDateKey();
  const dailyCount = getDailyCount(profile, today);
  const streak = getDailyStreak(profile, today);
  const unlocked = getUnlockedAchievementCount(profile);
  const quests = getDailyQuests(profile, today);
  const done = quests.filter((quest) => quest.done).length;
  const weekly = getWeeklyProgress(profile, today);
  return [
    '四两游乐场 · 今日成绩卡',
    today,
    `今日挑战 ${dailyCount} / ${GAMES.length} · 连续 ${streak} 天`,
    `今日任务 ${done} / 3 · 本周已玩 ${weekly.days} / ${weekly.target} 天`,
    `成就 ${unlocked} / ${ACHIEVEMENT_TOTAL} · 累计 ${profile.stats.plays || 0} 局`,
    '来玩一局：https://abelwangyabo.github.io/mini-arcade/',
  ].join('\n');
}

async function copyShareCard() {
  const copied = await copyText(buildShareCardText());
  showToast(copied ? '成绩卡已复制，去分享吧' : '复制失败，请手动截图分享');
}

function questTargetGame(questId) {
  const today = getLocalDateKey();
  const day = profile.activity?.[today] || { plays: 0, games: {} };
  const played = day.games || {};
  const undone = GAMES.filter((game) => !getDailyRecord(profile, game.id, today));
  const notPlayed = GAMES.filter((game) => !played[game.id]);
  if (questId === 'daily-once') return { game: undone[0] || GAMES[0], daily: true };
  if (questId === 'logic-once') {
    const logic = ['sudoku', 'minesweeper', 'watersort', 'parking', 'matchpark'];
    return { game: gameById(logic.find((id) => !played[id]) || logic[0]) || GAMES[0], daily: false };
  }
  if (questId === 'arcade-once') {
    const arcade = ['marble', 'primal', 'merge', 'squad', 'hero', 'rush', 'robot'];
    return { game: gameById(arcade.find((id) => !played[id]) || arcade[0]) || GAMES[0], daily: false };
  }
  if (questId === 'three-rounds') {
    const last = GAMES.map((game) => ({ game, at: profile.games?.[game.id]?.lastPlayedAt || '' })).sort(
      (a, b) => b.at.localeCompare(a.at),
    )[0]?.game;
    return { game: last || GAMES[0], daily: false };
  }
  return { game: notPlayed[0] || GAMES[0], daily: false };
}

function guidanceMarkup() {
  const today = getLocalDateKey();
  const played = profile.activity?.[today]?.games || {};
  const last = GAMES.map((game) => ({ game, at: profile.games?.[game.id]?.lastPlayedAt || '' }))
    .filter((entry) => entry.at)
    .sort((a, b) => b.at.localeCompare(a.at))[0]?.game;
  let almost = null;
  for (const game of GAMES) {
    if (game.id === last?.id) continue;
    const best = bestAll[game.id];
    if (!best) continue;
    const info = getMilestoneInfo(game.id, best);
    if (info.next === null || info.remaining <= 0) continue;
    if (!almost || info.remaining < almost.info.remaining) almost = { game, info };
  }
  let almostIsSameAsLast = false;
  if (!almost && last) {
    const best = bestAll[last.id];
    const info = best ? getMilestoneInfo(last.id, best) : null;
    if (info && info.next !== null && info.remaining > 0) {
      almost = { game: last, info };
      almostIsSameAsLast = true;
    }
  }
  const recommend = GAMES.find((game) => !getDailyRecord(profile, game.id, today) && !played[game.id]) ||
    GAMES.find((game) => !getDailyRecord(profile, game.id, today)) ||
    GAMES[0];
  const cards = [];
  if (last) {
    cards.push({
      kicker: '继续上次',
      game: last,
      line: bestShort(bestAll[last.id]),
      daily: false,
    });
  }
  if (almost) {
    cards.push({
      kicker: almostIsSameAsLast ? '继续冲分' : '差一点成就',
      game: almost.game,
      line: `再拿 ${almost.info.remaining} 分到${almost.info.nextLabel}`,
      daily: false,
    });
  }
  cards.push({
    kicker: '今日推荐',
    game: recommend,
    line: getDailyRecord(profile, recommend.id, today) ? '今天已打卡，去刷最佳' : '每日挑战 · 同题同种子',
    daily: !getDailyRecord(profile, recommend.id, today),
  });
  return `
    <div class="guidance-grid" aria-label="今日导流">
      ${cards
        .map(
          (card) => `
          <button class="guidance-card" type="button" data-game="${card.game.id}" ${card.daily ? `data-daily="${today}"` : ''}>
            <small>${card.kicker}</small>
            <strong>${card.game.title}</strong>
            <span>${card.line}</span>
          </button>
        `,
        )
        .join('')}
    </div>
  `;
}

function questStripMarkup() {
  const today = getLocalDateKey();
  const quests = getDailyQuests(profile, today);
  const done = quests.filter((quest) => quest.done).length;
  const weekly = getWeeklyProgress(profile, today);
  return `
    <section class="quest-strip container" id="quest-strip" aria-labelledby="quest-title">
      <div class="quest-strip__head">
        <div>
          <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> TODAY'S LITTLE GOALS · 今日任务</p>
          <h2 id="quest-title">今天的小目标 <strong>${done} / 3</strong></h2>
        </div>
        <div class="quest-strip__week">
          <span>本周已玩</span>
          <strong>${weekly.days} / ${weekly.target} 天</strong>
          <i aria-hidden="true"><b style="width:${Math.min(100, Math.round((weekly.days / weekly.target) * 100))}%"></b></i>
        </div>
      </div>
      <div class="quest-grid">
        ${quests
          .map((quest) => {
            const target = questTargetGame(quest.id);
            return `
              <button class="quest-card ${quest.done ? 'is-done' : ''}" type="button" data-game="${target.game.id}" ${target.daily ? `data-daily="${today}"` : ''}>
                <span class="quest-card__mark">${quest.done ? icon('trophy', 16) : icon('target', 16)}</span>
                <span class="quest-card__copy"><strong>${quest.title}</strong><small>${quest.desc}</small></span>
                <em>${quest.progress} / ${quest.target}</em>
              </button>
            `;
          })
          .join('')}
      </div>
      ${guidanceMarkup()}
    </section>
  `;
}

function showToast(message, tone = 'info') {
  const node = document.createElement('div');
  node.className = `toast toast--${tone}`;
  node.textContent = message;
  toastRoot.appendChild(node);
  requestAnimationFrame(() => node.classList.add('is-visible'));
  window.setTimeout(() => {
    node.classList.remove('is-visible');
    window.setTimeout(() => node.remove(), 260);
  }, 2200);
}

function brandMarkup(small = false) {
  return `
    <a class="brand ${small ? 'brand--small' : ''}" href="#/" aria-label="四两游乐场首页">
      <span class="brand__mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <span class="brand__name">四两游乐场</span>
      ${small ? '' : '<span class="brand__en">FOUR OUNCES</span>'}
    </a>
  `;
}

function collageMarkup() {
  const covers = {
    jump: gameById('jump'),
    idiom: gameById('idiom'),
    garden2048: gameById('garden2048'),
    sokoban: gameById('sokoban'),
  };
  return `
    <div class="collage" aria-label="二十款游戏封面拼贴">
      <div class="collage__sun" aria-hidden="true"></div>
      <figure class="collage-card collage-card--main">
        <img src="${covers.jump.cover}" alt="跳跳云：围红围巾的小家伙在云台之间起跳" fetchpriority="high" />
        <figcaption>跳跳云</figcaption>
      </figure>
      <figure class="collage-card collage-card--top">
        <img src="${covers.idiom.cover}" alt="字字成章：摆着四块字牌的书桌" loading="lazy" />
        <figcaption>字字成章</figcaption>
      </figure>
      <figure class="collage-card collage-card--bottom">
        <img src="${covers.garden2048.cover}" alt="2048 花圃：一块块开花的小花砖" loading="lazy" />
        <figcaption>2048 花圃</figcaption>
      </figure>
      <figure class="collage-card collage-card--side">
        <img src="${covers.sokoban.cover}" alt="小小搬运工：小工人把木箱推向绿色目标" loading="lazy" />
        <figcaption>小小搬运工</figcaption>
      </figure>
      <div class="collage__badge" aria-hidden="true"><span>20</span><small>款<br />即开即玩</small></div>
      <div class="collage__note">${icon('sparkles', 16)} 没有广告，没有登录</div>
    </div>
  `;
}

function gameCardMarkup(game, index) {
  const best = bestAll[game.id];
  const cardClass = [
    'game-card',
    'game-card--library',
    game.dark ? 'game-card--dark' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `
    <button
      class="${cardClass}"
      data-game="${game.id}"
      data-genre="${game.genre}"
      type="button"
      aria-label="开始${game.title}：${game.tagline}"
      style="--card-accent:${game.accent};--card-tint:${game.tint};--card-ink:${game.ink}"
    >
      <span class="game-card__top">
        <span class="game-card__no">${game.number}</span>
        <span class="game-card__category">${game.category}</span>
        ${game.isNew ? '<span class="game-card__new">新上桌</span>' : ''}
        <span class="game-card__arrow" aria-hidden="true">${icon('arrow-up-right', 22)}</span>
      </span>
      <span class="game-card__media">
        <img src="${game.cover}" alt="" loading="${index < 4 ? 'eager' : 'lazy'}" />
        <span class="game-card__duration">${icon('clock', 14)} ${game.duration}</span>
      </span>
      <span class="game-card__body">
        <span class="game-card__title">${game.title}</span>
        <span class="game-card__tagline">${game.tagline}</span>
        <span class="game-card__tags">${game.tags.map((tag) => `<span>${tag}</span>`).join('')}</span>
      </span>
      <span class="game-card__footer">
        <span class="game-card__best">${best ? icon('trophy', 15) : icon('star', 15)} ${bestShort(best)}</span>
        <span class="game-card__cta">开始玩 ${icon('arrow-right', 16)}</span>
      </span>
    </button>
  `;
}

const GENRE_FILTERS = ['all', '动作', '策略', '益智', '文字', '观察', '休闲'];

function genreFiltersMarkup() {
  return GENRE_FILTERS.filter((genre) => genre === 'all' || GAMES.some((game) => game.genre === genre))
    .map((genre) => {
      const count = genre === 'all' ? GAMES.length : GAMES.filter((game) => game.genre === genre).length;
      const label = genre === 'all' ? '全部' : genre;
      const active = state.genreFilter === genre;
      return `<button class="filter-chip${active ? ' is-active' : ''}" type="button" data-filter="${genre}" aria-pressed="${active}">${label}<small>${count}</small></button>`;
    })
    .join('');
}

function newStripMarkup() {
  const newGames = GAMES.filter((game) => game.season === 3);
  return `
    <section class="new-strip container" id="new" aria-labelledby="new-title">
      <div class="new-strip__copy">
        <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> NEW ON THE TABLE · 第三季</p>
        <h2 id="new-title">三种新玩法，<br />换一种脑回路。</h2>
        <p>俄罗斯方块的落块消除、弹珠的弹射清场、挪车解谜的疏通感。不是把原来的十款换个皮，而是三种完全不同的玩法。</p>
      </div>
      <div class="new-strip__list">
        ${newGames
          .map(
            (game) => `
            <button class="new-chip" type="button" data-game="${game.id}" aria-label="开始${game.title}">
              <img src="${game.cover}" alt="" loading="lazy" />
              <span><small>${game.number} · ${game.genre}</small><strong>${game.title}</strong></span>
              ${icon('arrow-up-right', 16)}
            </button>
          `,
          )
          .join('')}
      </div>
    </section>
  `;
}

function flagshipStripMarkup() {
  const picks = ['marble', 'primal', 'watersort'].map((id) => gameById(id)).filter(Boolean);
  return `
    <section class="new-strip new-strip--flagship container" id="flagship" aria-labelledby="flagship-title">
      <div class="new-strip__copy">
        <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> EDITOR'S PICKS · 编辑精选</p>
        <h2 id="flagship-title">三款先玩，<br />把最好的先给你。</h2>
        <p>弹珠花园的一球连击与最后一颗慢镜头、原始超进化的相邻自动连锁、水排序的液态倒水与 999 关曲线。时间不多，先从这三款开始。</p>
      </div>
      <div class="new-strip__list">
        ${picks
          .map(
            (game) => `
            <button class="new-chip" type="button" data-game="${game.id}" aria-label="开始${game.title}">
              <img src="${game.cover}" alt="" loading="lazy" />
              <span><small>编辑精选 · ${game.genre}</small><strong>${game.title}</strong></span>
              ${icon('arrow-up-right', 16)}
            </button>
          `,
          )
          .join('')}
      </div>
    </section>
  `;
}

function freshModesMarkup() {
  return `
    <section class="new-strip new-strip--modes container" id="fresh-modes" aria-labelledby="fresh-modes-title">
      <div class="new-strip__copy">
        <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> FRESH MODES · 字字成章</p>
        <h2 id="fresh-modes-title">猜成语，连诗句，<br />再接一棒。</h2>
        <p>汉兜把四字成语变成 Wordle：字和拼音都会给绿黄灰线索；飞花令在 5×5 字阵里，按相邻格连出含关键字的五言唐诗；成语接龙要在限时内首尾相接接满 6 棒。都藏在字字成章里，点开就能玩。</p>
      </div>
      <div class="new-strip__list">
        <a class="new-chip new-chip--mode" href="#/play/idiom?mode=handle" aria-label="玩汉兜，成语 Wordle">
          <span class="mode-glyph mode-glyph--handle">汉</span>
          <span><small>字字成章 · 成语 Wordle</small><strong>汉兜</strong></span>
          ${icon('arrow-up-right', 16)}
        </a>
        <a class="new-chip new-chip--mode" href="#/play/idiom?mode=feihua" aria-label="玩飞花令，连字成诗">
          <span class="mode-glyph mode-glyph--feihua">诗</span>
          <span><small>字字成章 · 连字成诗</small><strong>飞花令</strong></span>
          ${icon('arrow-up-right', 16)}
        </a>
        <a class="new-chip new-chip--mode" href="#/play/idiom?mode=jielong" aria-label="玩成语接龙，首尾相接">
          <span class="mode-glyph mode-glyph--jielong">龙</span>
          <span><small>字字成章 · 成语接龙</small><strong>成语接龙</strong></span>
          ${icon('arrow-up-right', 16)}
        </a>
      </div>
    </section>
  `;
}

function currentDailyPoem() {
  return dailyPoemPreview || dailyPoemFor(getLocalDateKey());
}

function loadPoemFavs() {
  try {
    const raw = JSON.parse(getItem(POEM_FAV_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw)].filter((line) => DAILY_POEMS.some((poem) => poem.line === line));
  } catch {
    return [];
  }
}

function savePoemFavs(list) {
  setItem(POEM_FAV_KEY, JSON.stringify([...new Set(list)]));
}

function isPoemFav(poem) {
  return loadPoemFavs().includes(poem.line);
}

function togglePoemFav(poem) {
  const favs = loadPoemFavs();
  const exists = favs.includes(poem.line);
  savePoemFavs(exists ? favs.filter((line) => line !== poem.line) : [...favs, poem.line]);
  return !exists;
}

function refreshDailyPoem() {
  const strip = document.getElementById('daily-poem');
  if (strip) strip.outerHTML = dailyPoemMarkup();
}

function dailyPoemMarkup() {
  const poem = currentDailyPoem();
  const preview = Boolean(dailyPoemPreview);
  return `
    <section class="poem-strip container" id="daily-poem" aria-labelledby="daily-poem-title">
      <div class="poem-strip__copy">
        <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> TODAY'S LINE · ${preview ? '随机一签' : '今日诗签'}</p>
        <h2 id="daily-poem-title">「${poem.line}」</h2>
        <p>《${poem.title}》 · ${poem.author} · 每天一句，和今天的小片刻对上。</p>
        <details class="poem-strip__full">
          <summary>展开全诗</summary>
          <div class="poem-strip__lines">${poem.lines.map((line) => `<span>${line}</span>`).join('')}</div>
        </details>
        <button class="btn btn--ghost btn--small poem-strip__copy-btn" type="button" data-copy-daily-poem>${icon('sparkles', 15)} 复制诗签</button>
        <button class="btn btn--ghost btn--small poem-strip__speak-btn" type="button" data-speak-daily-poem>${icon('volume', 15)} 朗读诗签</button>
        <button class="btn btn--ghost btn--small poem-strip__fav-btn" type="button" data-fav-daily-poem>${icon('heart', 15)} ${isPoemFav(poem) ? '已收藏' : '收藏诗签'}</button>
        <button class="btn btn--ghost btn--small poem-strip__shuffle-btn" type="button" data-shuffle-daily-poem>${icon('restart', 15)} ${preview ? '再换一签' : '换一签'}</button>
        ${preview ? `<button class="btn btn--ghost btn--small poem-strip__reset-btn" type="button" data-reset-daily-poem>回到今日</button>` : ''}
      </div>
      <a class="btn btn--ghost poem-strip__link" href="#/play/idiom?mode=feihua">去飞花令连诗 ${icon('arrow-right', 16)}</a>
    </section>
  `;
}

function logicStripMarkup() {
  const logicGames = GAMES.filter((game) => game.season === 4);
  return `
    <section class="new-strip new-strip--logic container" id="logic" aria-labelledby="logic-title">
      <div class="new-strip__copy">
        <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> LOGIC PICKS · 第四季</p>
        <h2 id="logic-title">三款逻辑新作，<br />把脑子慢下来。</h2>
        <p>数独的唯一解推理、扫雷的数字排除、水排序的颜色腾挪。没有倒计时焦虑，慢慢想也能玩；每天同一题，和昨天的手感接上。</p>
      </div>
      <div class="new-strip__list">
        ${logicGames
          .map(
            (game) => `
            <button class="new-chip" type="button" data-game="${game.id}" aria-label="开始${game.title}">
              <img src="${game.cover}" alt="" loading="lazy" />
              <span><small>${game.number} · ${game.genre}</small><strong>${game.title}</strong></span>
              ${icon('arrow-up-right', 16)}
            </button>
          `,
          )
          .join('')}
      </div>
    </section>
  `;
}

function parkingStripMarkup() {
  const seasonFive = GAMES.filter((game) => game.season === 5);
  return `
    <section class="new-strip new-strip--parking container" id="parking-season" aria-labelledby="parking-season-title">
      <div class="new-strip__copy">
        <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> PARKING &amp; ROBOTS · 第五季</p>
        <h2 id="parking-season-title">三款新玩法，<br />把车和机器人都安排明白。</h2>
        <p>箭头停车场的一键驶出、四色车位的三消等待区，还有和三档机器人对弈的四子棋。新玩法、新脑回路，也一样即开即玩。</p>
      </div>
      <div class="new-strip__list">
        ${seasonFive
          .map(
            (game) => `
            <button class="new-chip" type="button" data-game="${game.id}" aria-label="开始${game.title}">
              <img src="${game.cover}" alt="" loading="lazy" />
              <span><small>${game.number} · ${game.genre}</small><strong>${game.title}</strong></span>
              ${icon('arrow-up-right', 16)}
            </button>
          `,
          )
          .join('')}
      </div>
    </section>
  `;
}

function homeTemplate() {
  return `
    <div class="home-view" id="home-view">
      <header class="site-header">
        <div class="container site-header__inner">
          ${brandMarkup()}
          <nav class="site-nav" aria-label="主导航">
            <a href="#flagship">编辑精选</a>
            <a href="#games">全部游戏</a>
            <a href="#new">新玩法</a>
            <a href="#logic">逻辑新作</a>
            <a href="#parking-season">停车与机器人</a>
            <a href="#notes">设计手记</a>
            <a href="#about">关于</a>
          </nav>
          <div class="site-header__actions">
            <button class="icon-btn site-header__save" id="open-save" type="button" aria-label="存档与导入" title="存档与导入">${icon('cloud', 19)}</button>
            <a class="btn btn--small btn--ink site-header__cta" href="#games">开始玩 ${icon('arrow-right', 16)}</a>
          </div>
        </div>
      </header>

      <main id="main">
        <section class="hero container" aria-labelledby="hero-title">
          <div class="hero__copy">
            <p class="eyebrow"><span class="eyebrow__dot" aria-hidden="true"></span> TWENTY SMALL GAMES · 二十款即开即玩</p>
            <h1 id="hero-title">把一小会儿，<br />玩成<span class="hero__highlight">二十场小冒险</span></h1>
            <p class="hero__lead">
              从合成、塔防、消除，到跳跃、成语、数字、推箱子、找不同，再到俄罗斯方块、弹珠、挪车、数独、扫雷、水排序，以及一键挪车、四色车位和机器人棋阵……还有能挂机合体、自动出征的原始超进化，和专注 12 阶拖拽合体的微尘合体。二十款小游戏，二十种不同的上头法。
              把广告、弹窗和看不懂的规则拿掉；不用登录，打开就玩。
            </p>
            <div class="hero__actions">
              <a class="btn btn--coral btn--large" href="#games">挑一款开玩 ${icon('arrow-right', 18)}</a>
              <a class="btn btn--ghost btn--large" href="#flagship">先玩编辑精选</a>
            </div>
            <dl class="hero__stats">
              <div><dt>20 款</dt><dd>不同赛道的小游戏</dd></div>
              <div><dt>1–5 分钟</dt><dd>一局刚刚好</dd></div>
              <div><dt>0</dt><dd>广告与登录</dd></div>
            </dl>
            <p class="hero__meta">${icon('sparkles', 15)} 支持键盘与触屏 · 无需下载 · 离线也能玩 · 可导入导出存档</p>
          </div>
          <div class="hero__art">${collageMarkup()}</div>
        </section>

        ${profileStripMarkup()}
        ${questStripMarkup()}

        ${flagshipStripMarkup()}
        ${freshModesMarkup()}
        ${dailyPoemMarkup()}
        ${newStripMarkup()}
        ${logicStripMarkup()}
        ${parkingStripMarkup()}

        <section class="section container" id="games" aria-labelledby="games-title">
          <div class="section-head">
            <div>
              <p class="eyebrow">01 — THE LIBRARY</p>
              <h2 id="games-title">二十个小世界，<br />各有一种上头法。</h2>
            </div>
            <p class="section-head__lead">
              从合成、塔防、消除，到跳跃、文字、推箱子和观察力。每款都有完整的新手说明与可切换难度，
              不用记规则，点开就能上手。
            </p>
          </div>
          <div class="library-tools">
            <div class="filter-chips" role="group" aria-label="按类型筛选游戏">
              ${genreFiltersMarkup()}
            </div>
            <button class="btn btn--ghost btn--small library-random" id="random-game" type="button">${icon('dice', 16)} 随机玩一款</button>
          </div>
          <p class="library-result" id="library-result" aria-live="polite">正在显示全部 ${GAMES.length} 款</p>
          <div class="game-grid game-grid--library" id="game-grid">
            ${GAMES.map((game, index) => gameCardMarkup(game, index)).join('')}
          </div>
          <div class="game-grid__note">
            <span>${icon('leaf', 16)} 进度保存在浏览器，可导入导出</span>
            <span>${icon('shield', 16)} 无广告、无内购、无注册</span>
            <span>${icon('sparkles', 16)} 美术与代码均为本版重新制作</span>
          </div>
        </section>

        <section class="notes" id="notes" aria-labelledby="notes-title">
          <div class="container">
            <div class="notes__head">
              <div>
                <p class="eyebrow eyebrow--light">02 — WHAT WE CHANGED</p>
                <h2 id="notes-title">不是复刻，<br />是重新做了一遍取舍。</h2>
              </div>
              <p>
                我们先看了四款原版小游戏的公开介绍、截图和玩家讨论，也从最近的小游戏榜单里
                找了几种完全不同的玩法：单键跳跃、文字拼字、数字滑动、箭头解谜、推箱子、找不同。
                原版或同类最有记忆点的那一下被保留；让人累的部分，换一种做法。
              </p>
            </div>
            <div class="notes__grid">
              ${GAMES.map(
                (game) => `
                <article class="note-card">
                  <div class="note-card__top">
                    <span class="note-card__no">${game.number}</span>
                    <h3>${game.title}</h3>
                    <span class="note-card__category">${game.category}</span>
                  </div>
                  <dl>
                    <div><dt>保留的爽点</dt><dd>${game.design.keep}</dd></div>
                    <div><dt>改掉的部分</dt><dd>${game.design.change}</dd></div>
                    <div><dt>这一版的做法</dt><dd>${game.design.ours}</dd></div>
                  </dl>
                </article>
              `,
              ).join('')}
            </div>
            <div class="notes__sources">
              <div>
                <h3>调研来源</h3>
                <p>公开页面仅用于了解玩法与玩家反馈；游戏内美术与代码均为这一版重新制作。</p>
              </div>
              <ul>
                ${RESEARCH_SOURCES.map(
                  (source) =>
                    `<li><a href="${source.href}" target="_blank" rel="noreferrer">${source.label} ${icon('arrow-up-right', 14)}</a></li>`,
                ).join('')}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer class="site-footer" id="about">
        <div class="container site-footer__inner">
          <div class="site-footer__brand">
            ${brandMarkup()}
            <p>二十款刚刚好的小游戏。<br />留一点时间给自己，玩一小会儿。</p>
          </div>
          <div class="site-footer__meta">
            <p>本地运行 · 无广告 · 无需登录</p>
            <p class="site-footer__fine">FOUR OUNCES PLAYROOM · 2026</p>
          </div>
        </div>
      </footer>
    </div>
  `;
}

function gameShellTemplate(game) {
  const best = bestAll[game.id];
  const dailyDone = dailyButtonLabel(game.id).includes('已完成');
  return `
    <div class="game-view" data-game="${game.id}" style="--accent:${game.accent};--tint:${game.tint};--game-ink:${game.ink}">
      <header class="game-topbar">
        <div class="container game-topbar__inner">
          <button class="text-btn" id="back-home" type="button">${icon('arrow-left', 18)} <span>返回游乐场</span></button>
          ${brandMarkup(true)}
          <div class="game-topbar__actions">
            <button class="icon-btn" id="sound-toggle" type="button" aria-label="${state.muted ? '打开声音' : '静音'}" title="${state.muted ? '打开声音' : '静音'}">${icon(state.muted ? 'mute' : 'volume', 19)}</button>
            <button class="pill-btn" id="help-btn" type="button">${icon('help', 18)} 玩法</button>
          </div>
        </div>
      </header>
      <main class="game-page" id="main">
        <div class="container">
          <div class="game-heading">
            <div class="game-heading__copy">
              <p class="eyebrow">${game.number} — ${game.category}</p>
              <h1 id="game-title" tabindex="-1">${game.title}</h1>
              <p class="game-heading__tagline">${game.tagline}</p>
              <p class="game-heading__best" id="game-best">${best ? icon('trophy', 15) + ' ' + milestoneText(game.id, best) : '还没有最佳记录，先开一局。'}</p>
            </div>
            <div class="game-heading__controls${dailyDone ? ' is-daily-done' : ''}">
              <div class="segmented" role="group" aria-label="难度">
                <button class="segmented__btn ${state.mode === 'easy' ? 'is-active' : ''}" data-mode="easy" type="button" aria-pressed="${state.mode === 'easy'}">轻松</button>
                <button class="segmented__btn ${state.mode === 'standard' ? 'is-active' : ''}" data-mode="standard" type="button" aria-pressed="${state.mode === 'standard'}">挑战</button>
              </div>
              <button class="btn btn--ghost btn--small game-daily-btn" id="daily-challenge" type="button" title="每天同一款游戏同一随机种子，记录连续天数">${icon('target', 16)} <span id="daily-challenge-label">${dailyButtonLabel(game.id)}</span></button>
              <button class="icon-btn" id="restart-game" type="button" aria-label="重新开始这一局" title="重新开始">${icon('restart', 19)}</button>
            </div>
          </div>
          <div id="game-root" class="game-root"></div>
        </div>
      </main>
      <footer class="game-footer">
        <div class="container">四两游乐场 · 没有广告，没有登录 · 你的最佳成绩只保存在这台设备上</div>
      </footer>
    </div>
  `;
}

function updateSoundButtons() {
  const button = document.getElementById('sound-toggle');
  if (!button) return;
  const label = state.muted ? '打开声音' : '静音';
  button.innerHTML = icon(state.muted ? 'mute' : 'volume', 19);
  button.setAttribute('aria-label', label);
  button.title = label;
}

function updateModeButtons() {
  document.querySelectorAll('.segmented__btn').forEach((button) => {
    const active = button.dataset.mode === state.mode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function updateBestLabel() {
  const el = document.getElementById('game-best');
  if (!el || !state.currentId) return;
  const best = bestAll[state.currentId];
  el.innerHTML = best
    ? `${icon('trophy', 15)} ${milestoneText(state.currentId, best)}`
    : '还没有最佳记录，先开一局。';
}

function updateDailyButton() {
  const label = document.getElementById('daily-challenge-label');
  if (!label || !state.currentId) return;
  label.textContent = dailyButtonLabel(state.currentId);
  label.closest('.game-heading__controls')?.classList.toggle('is-daily-done', label.textContent.includes('已完成'));
}

function recordResult(score, won, { silent = false } = {}) {
  if (!state.currentId) return;
  const rounded = Math.round(score || 0);
  const gameId = state.currentId;
  const previous = bestAll[gameId] || { score: 0, won: false, plays: 0 };
  bestAll[gameId] = {
    score: Math.max(previous.score || 0, rounded),
    won: Boolean(previous.won || won),
    plays: (previous.plays || 0) + 1,
    wins: (previous.wins || 0) + (won ? 1 : 0),
  };
  persistBest();
  recordPlay(profile, gameId, { won: Boolean(won) });
  if (state.dailyDate) {
    recordDaily(profile, gameId, { score: rounded, won: Boolean(won) }, state.dailyDate);
  }
  const unlocked = evaluateAchievements(profile, gameId, bestAll[gameId]);
  saveProfile(profile);
  updateBestLabel();
  updateDailyButton();
  if (unlocked.length) {
    showToast(
      `成就解锁：${unlocked[0].title}${unlocked.length > 1 ? ` 等 ${unlocked.length} 项` : ''}`,
      'info',
    );
  }
  if (!silent) audio.play(won ? 'win' : 'fail');
}

function handleFinish(score, won) {
  recordResult(score, won);
}

function handleProgress(score, won = false) {
  recordResult(score, won, { silent: true });
}

function currentContext() {
  return {
    mode: state.mode,
    variant: state.variant,
    dailyDate: state.dailyDate,
    playSfx: (name) => audio.play(name),
    toast: showToast,
    onFinish: handleFinish,
    onProgress: handleProgress,
    exit: () => {
      window.location.hash = '#/';
    },
    restart: () => {
      mountGameRoot();
    },
    getBest: () => bestAll[state.currentId] || null,
  };
}

let mountRequest = 0;

async function mountGameRoot() {
  if (state.handle) {
    state.handle.destroy();
    state.handle = null;
  }
  const root = document.getElementById('game-root');
  if (!root || !state.currentId) return;
  const request = ++mountRequest;
  const gameId = state.currentId;
  const load = mounters[gameId];
  if (!load) return;
  setGameRandomSeed(state.dailyDate ? dailySeed(gameId, state.dailyDate) : null);
  root.innerHTML = '<div class="game-loading" role="status">正在打开游戏…</div>';
  try {
    const mounter = await load();
    if (request !== mountRequest || state.view !== 'game' || state.currentId !== gameId) return;
    root.innerHTML = '';
    state.handle = mounter(root, currentContext());
    if (import.meta.env.DEV || window.__arcadeQaDebug) {
      window.__arcadeDebug = {
        get handle() {
          return state.handle;
        },
        get state() {
          return state;
        },
      };
    }
  } catch (error) {
    if (request !== mountRequest) return;
    console.error(error);
    root.innerHTML = `
      <div class="game-error">
        <h2>这一局没有加载起来</h2>
        <p>刷新页面再试一次；如果仍然失败，回到游乐场换一款。</p>
        <button class="btn btn--coral" type="button" onclick="window.location.hash='#/'">回到游乐场</button>
      </div>
    `;
  }
}

function openGame(id, dailyDate = null, variant = null) {
  const game = gameById(id);
  if (!game) {
    showHome();
    return;
  }
  if (state.view === 'home') {
    state.homeScroll = window.scrollY;
  }
  closeModal(true);
  if (state.handle) {
    state.handle.destroy();
    state.handle = null;
  }
  state.view = 'game';
  state.currentId = id;
  state.dailyDate = dailyDate || null;
  state.variant = variant || null;
  document.body.dataset.game = id;
  app.innerHTML = gameShellTemplate(game);
  window.scrollTo(0, 0);
  mountGameRoot();

  document.getElementById('back-home')?.addEventListener('click', () => {
    window.location.hash = '#/';
  });
  document.getElementById('help-btn')?.addEventListener('click', () => openHelp(game));
  document.getElementById('sound-toggle')?.addEventListener('click', toggleSound);
  document.getElementById('daily-challenge')?.addEventListener('click', () => {
    const today = getLocalDateKey();
    const nextHash = state.variant ? `#/play/${id}?mode=${state.variant}&daily=${today}` : `#/play/${id}?daily=${today}`;
    if (window.location.hash === nextHash) mountGameRoot();
    else window.location.hash = nextHash;
  });
  document.getElementById('restart-game')?.addEventListener('click', () => {
    mountGameRoot();
    showToast('已重新开局');
  });
  document.querySelectorAll('.segmented__btn').forEach((button) => {
    button.addEventListener('click', () => switchMode(button.dataset.mode));
  });
  updateModeButtons();
  updateSoundButtons();
  requestAnimationFrame(() => document.getElementById('game-title')?.focus({ preventScroll: true }));
}

function showHome() {
  closeModal(true);
  if (state.handle) {
    state.handle.destroy();
    state.handle = null;
  }
  state.view = 'home';
  state.currentId = null;
  state.dailyDate = null;
  state.variant = null;
  setGameRandomSeed(null);
  delete document.body.dataset.game;
  renderHome();
  const target = state.homeScroll || 0;
  requestAnimationFrame(() => window.scrollTo(0, target));
}

function renderHome() {
  state.view = 'home';
  dailyPoemPreview = null;
  app.innerHTML = homeTemplate();
  const home = document.getElementById('home-view');
  home?.addEventListener('click', (event) => {
    const speakPoem = event.target.closest('[data-speak-daily-poem]');
    if (speakPoem) {
      const poem = currentDailyPoem();
      const result = toggleSpeech(poemSpeechText(poem));
      if (result === 'unsupported') showToast('当前浏览器不支持朗读，可以读一读文字');
      else if (result === 'stopped') showToast('已停止朗读');
      else showToast(dailyPoemPreview ? '正在朗读这一签…' : '正在朗读今日诗签…');
      return;
    }
    const copyPoem = event.target.closest('[data-copy-daily-poem]');
    if (copyPoem) {
      void (async () => {
        const poem = currentDailyPoem();
        const label = dailyPoemPreview ? '随机一签' : '今日诗签';
        const text = `「${poem.line}」——《${poem.title}》${poem.author}\n四两游乐场 · ${label}\nhttps://abelwangyabo.github.io/mini-arcade/`;
        const copied = await copyText(text);
        showToast(copied ? `已复制${label}，去分享吧` : '复制失败，可以截图分享');
      })();
      return;
    }
    const shufflePoem = event.target.closest('[data-shuffle-daily-poem]');
    if (shufflePoem) {
      cancelSpeech();
      const today = dailyPoemFor(getLocalDateKey());
      const pool = DAILY_POEMS.filter((poem) => poem !== today && poem !== dailyPoemPreview);
      dailyPoemPreview = pool[Math.floor(Math.random() * pool.length)] || today;
      refreshDailyPoem();
      showToast('换了一签，看看这首');
      return;
    }
    const resetPoem = event.target.closest('[data-reset-daily-poem]');
    if (resetPoem) {
      cancelSpeech();
      dailyPoemPreview = null;
      refreshDailyPoem();
      showToast('回到今日诗签');
      return;
    }
    const favPoem = event.target.closest('[data-fav-daily-poem]');
    if (favPoem) {
      const added = togglePoemFav(currentDailyPoem());
      refreshDailyPoem();
      showToast(added ? '已收藏诗签，可在「我的诗签」里再看' : '已取消收藏');
      return;
    }
    const card = event.target.closest('[data-game]');
    if (card) {
      const id = card.getAttribute('data-game');
      const daily = card.getAttribute('data-daily');
      if (id) window.location.hash = daily ? `#/play/${id}?daily=${daily}` : `#/play/${id}`;
      return;
    }
    const filter = event.target.closest('[data-filter]');
    if (filter) {
      state.genreFilter = filter.dataset.filter || 'all';
      applyLibraryFilter();
      return;
    }
    if (event.target.closest('#random-game')) {
      const pool = GAMES.filter(
        (game) => state.genreFilter === 'all' || game.genre === state.genreFilter,
      );
      const pick = pool[Math.floor(Math.random() * pool.length)] || GAMES[0];
      window.location.hash = `#/play/${pick.id}`;
    }
  });
  document.getElementById('open-save')?.addEventListener('click', openSaveModal);
  document.getElementById('open-achievements')?.addEventListener('click', openAchievementsModal);
  document.getElementById('open-poem-favs')?.addEventListener('click', openPoemFavsModal);
  document.getElementById('share-card')?.addEventListener('click', copyShareCard);
  document.getElementById('daily-random')?.addEventListener('click', () => {
    const today = getLocalDateKey();
    const undone = GAMES.filter((game) => !getDailyRecord(profile, game.id, today));
    const pool = undone.length ? undone : GAMES;
    const pick = pool[Math.floor(Math.random() * pool.length)] || GAMES[0];
    window.location.hash = `#/play/${pick.id}?daily=${today}`;
  });
  applyLibraryFilter();
}

function applyLibraryFilter() {
  const cards = [...document.querySelectorAll('.game-grid--library .game-card')];
  let visible = 0;
  cards.forEach((card) => {
    const show = state.genreFilter === 'all' || card.dataset.genre === state.genreFilter;
    card.hidden = !show;
    if (show) visible += 1;
  });
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    const active = chip.dataset.filter === state.genreFilter;
    chip.classList.toggle('is-active', active);
    chip.setAttribute('aria-pressed', String(active));
  });
  const result = document.getElementById('library-result');
  if (result) {
    result.textContent =
      state.genreFilter === 'all'
        ? `正在显示全部 ${GAMES.length} 款`
        : `正在显示「${state.genreFilter}」${visible} 款`;
  }
}

function switchMode(mode) {
  if (mode === state.mode || (mode !== 'easy' && mode !== 'standard')) return;
  state.mode = mode;
  try {
    setItem('arcade-mode', mode);
  } catch {
    // Ignore storage failures.
  }
  updateModeButtons();
  mountGameRoot();
  showToast(mode === 'easy' ? '已切到轻松模式，重新开局' : '已切到挑战模式，重新开局');
}

function toggleSound() {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  try {
    setItem('arcade-muted', state.muted ? '1' : '0');
  } catch {
    // Ignore storage failures.
  }
  updateSoundButtons();
  if (!state.muted) audio.play('click');
}

function openHelp(game) {
  state.lastFocus = document.activeElement;
  state.modalOpen = true;
  state.handle?.pause?.();
  document.body.classList.add('modal-open');
  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-close="true">
      <section class="help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title" tabindex="-1">
        <div class="help-modal__top">
          <div>
            <p class="eyebrow">${game.number} — ${game.category}</p>
            <h2 id="help-title">${game.title} · 怎么玩</h2>
          </div>
          <button class="icon-btn" type="button" data-close="true" aria-label="关闭玩法说明">${icon('close', 20)}</button>
        </div>
        <div class="help-modal__goal">
          <span class="help-modal__label">目标</span>
          <p>${game.help.goal}</p>
        </div>
        <ol class="help-steps">
          ${game.help.steps.map((step) => `<li><span></span><p>${step}</p></li>`).join('')}
        </ol>
        <div class="help-tips">
          <h3>${icon('sparkles', 17)} 上手小提示</h3>
          <ul>${game.help.tips.map((tip) => `<li>${tip}</li>`).join('')}</ul>
        </div>
        <div class="help-modal__bottom">
          <span>${icon('layers', 16)} ${game.controls} · ${game.duration}</span>
          <button class="btn btn--coral" type="button" data-close="true">知道了，继续玩</button>
        </div>
      </section>
    </div>
  `;
  const modal = modalRoot.querySelector('.help-modal');
  modalRoot.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', (event) => {
      if (el.classList.contains('modal-backdrop') && event.target !== el) return;
      closeModal();
    });
  });
  modalRoot.querySelector('.help-modal [data-close]')?.focus();
}

function openAchievementsModal() {
  state.lastFocus = document.activeElement;
  state.modalOpen = true;
  state.handle?.pause?.();
  document.body.classList.add('modal-open');
  const unlocked = getUnlockedAchievementCount(profile);
  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-close="true">
      <section class="help-modal achievement-modal" role="dialog" aria-modal="true" aria-labelledby="achievements-title" tabindex="-1">
        <div class="help-modal__top">
          <div>
            <p class="eyebrow">ACHIEVEMENT WALL</p>
            <h2 id="achievements-title">成就墙 · ${unlocked} / ${ACHIEVEMENT_TOTAL}</h2>
          </div>
          <button class="icon-btn" type="button" data-close="true" aria-label="关闭成就墙">${icon('close', 20)}</button>
        </div>
        <p class="achievement-modal__lead">每款 5 个成就：完成 1 局、累计 5 局，以及铜 / 银 / 金三档最佳分。所有记录保存在本机，可随存档一起导出。</p>
        <div class="achievement-grid">
          ${GAMES.map((game) => {
            const defs = achievementDefsForGame(game.id);
            const doneCount = defs.filter((def) => profile.achievements[def.id]).length;
            return `
              <article class="achievement-game">
                <div class="achievement-game__head">
                  <span class="achievement-game__no">${game.number}</span>
                  <h3>${game.title}</h3>
                  <span>${doneCount} / ${defs.length}</span>
                </div>
                <ul>
                  ${defs
                    .map((def) => {
                      const done = Boolean(profile.achievements[def.id]);
                      return `<li class="${done ? 'is-unlocked' : ''}">${icon(done ? 'trophy' : 'star', 15)}<span><strong>${def.title}</strong><small>${def.desc}</small></span></li>`;
                    })
                    .join('')}
                </ul>
              </article>
            `;
          }).join('')}
        </div>
        <div class="help-modal__bottom">
          <span>${icon('trophy', 16)} 已解锁 ${unlocked} 项 · 共 ${ACHIEVEMENT_TOTAL} 项</span>
          <button class="btn btn--coral" type="button" data-close="true">知道了</button>
        </div>
      </section>
    </div>
  `;
  modalRoot.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', (event) => {
      if (el.classList.contains('modal-backdrop') && event.target !== el) return;
      closeModal();
    });
  });
  modalRoot.querySelector('.achievement-modal [data-close]')?.focus();
}

function openPoemFavsModal() {
  state.lastFocus = document.activeElement;
  state.modalOpen = true;
  state.handle?.pause?.();
  document.body.classList.add('modal-open');
  const favs = loadPoemFavs()
    .map((line) => DAILY_POEMS.find((poem) => poem.line === line))
    .filter(Boolean);
  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-close="true">
      <section class="help-modal poem-fav-modal" role="dialog" aria-modal="true" aria-labelledby="poem-fav-title" tabindex="-1">
        <div class="help-modal__top">
          <div>
            <p class="eyebrow">MY POEM SLIPS</p>
            <h2 id="poem-fav-title">我的诗签 · ${favs.length}</h2>
          </div>
          <button class="icon-btn" type="button" data-close="true" aria-label="关闭我的诗签">${icon('close', 20)}</button>
        </div>
        <p class="poem-fav-lead">在首页「今日诗签」点一下「收藏诗签」，喜欢的句子会留在这里；只保存在本机。</p>
        ${
          favs.length
            ? `<div class="poem-fav-list">${favs
                .map(
                  (poem) => `
              <article class="poem-fav-item">
                <div>
                  <p class="eyebrow">${poem.author}</p>
                  <h3>「${poem.line}」</h3>
                  <p class="poem-fav-meta">《${poem.title}》</p>
                  <div class="poem-fav-lines">${poem.lines.map((line) => `<span>${line}</span>`).join('')}</div>
                </div>
                <div class="poem-fav-actions">
                  <button class="btn btn--ghost btn--small" type="button" data-read-fav="${poem.line}">${icon('volume', 15)} 朗读</button>
                  <button class="btn btn--ghost btn--small" type="button" data-copy-fav="${poem.line}">${icon('sparkles', 15)} 复制</button>
                  <button class="btn btn--ghost btn--small" type="button" data-unfav-poem="${poem.line}">${icon('heart', 15)} 取消收藏</button>
                </div>
              </article>`,
                )
                .join('')}</div>`
            : `<p class="poem-fav-empty">还没有收藏。回到首页，在「今日诗签」里点一下「收藏诗签」吧。</p>`
        }
        <div class="help-modal__bottom">
          <span>${icon('heart', 16)} 共 ${favs.length} 条诗签</span>
          <button class="btn btn--coral" type="button" data-close="true">知道了</button>
        </div>
      </section>
    </div>
  `;
  modalRoot.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', (event) => {
      if (el.classList.contains('modal-backdrop') && event.target !== el) return;
      closeModal();
    });
  });
  modalRoot.querySelectorAll('[data-read-fav]').forEach((el) => {
    el.addEventListener('click', () => {
      const poem = DAILY_POEMS.find((item) => item.line === el.dataset.readFav);
      if (!poem) return;
      const result = toggleSpeech(poemSpeechText(poem));
      if (result === 'unsupported') showToast('当前浏览器不支持朗读，可以读一读文字');
      else if (result === 'stopped') showToast('已停止朗读');
      else showToast('正在朗读这一签…');
    });
  });
  modalRoot.querySelectorAll('[data-unfav-poem]').forEach((el) => {
    el.addEventListener('click', () => {
      const line = el.dataset.unfavPoem;
      savePoemFavs(loadPoemFavs().filter((item) => item !== line));
      openPoemFavsModal();
      showToast('已取消收藏');
    });
  });
  modalRoot.querySelectorAll('[data-copy-fav]').forEach((el) => {
    el.addEventListener('click', async () => {
      const poem = DAILY_POEMS.find((item) => item.line === el.dataset.copyFav);
      if (!poem) return;
      const copied = await copyText(
        `「${poem.line}」——《${poem.title}》${poem.author}\n四两游乐场 · 我的诗签\nhttps://abelwangyabo.github.io/mini-arcade/`,
      );
      showToast(copied ? '已复制这条诗签，去分享吧' : '复制失败，可以截图分享');
    });
  });
  modalRoot.querySelector('.poem-fav-modal [data-close]')?.focus();
}

function openSaveModal() {
  state.lastFocus = document.activeElement;
  state.modalOpen = true;
  state.handle?.pause?.();
  document.body.classList.add('modal-open');
  const backend = getBackendInfo();
  const saveText = exportSaveData();
  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-close="true">
      <section class="help-modal save-modal" role="dialog" aria-modal="true" aria-labelledby="save-title" tabindex="-1">
        <div class="help-modal__top">
          <div>
            <p class="eyebrow">SAVE &amp; SYNC</p>
            <h2 id="save-title">存档与导入</h2>
          </div>
          <button class="icon-btn" type="button" data-close="true" aria-label="关闭存档">${icon('close', 20)}</button>
        </div>
        <div class="save-modal__backend">
          ${icon('cloud', 22)}
          <div><strong>${backend.label}</strong><small>${backend.detail}</small></div>
        </div>
        <p class="save-modal__lead">
          成绩、成就、每日挑战、连续天数、设置、诗签收藏和原始超进化图鉴会保存在本机。换设备、换浏览器或想留个底时，把下面的存档文字带走就行。
          在微信 / 抖音小游戏环境里，会自动改用 wx / tt 的存储接口。
        </p>
        <label class="save-field">
          <span>导出存档</span>
          <textarea id="save-export" readonly rows="6" spellcheck="false"></textarea>
        </label>
        <div class="save-modal__actions">
          <button class="btn btn--ghost" type="button" id="save-copy">${icon('layers', 16)} 复制存档</button>
          <button class="btn btn--ghost" type="button" id="save-download">${icon('download', 16)} 下载 JSON</button>
          <button class="btn btn--ghost" type="button" id="install-app">${icon('download', 16)} 安装到桌面 / 主屏幕</button>
        </div>
        <hr class="panel__rule" />
        <label class="save-field">
          <span>导入存档 <small>会覆盖本机现有存档</small></span>
          <textarea id="save-import" rows="4" spellcheck="false" placeholder="把之前导出的存档 JSON 粘贴到这里"></textarea>
        </label>
        <div class="save-modal__actions">
          <button class="btn btn--coral" type="button" id="save-import-btn">${icon('upload', 16)} 导入并刷新</button>
        </div>
        <p class="save-modal__note">存档只包含四两游乐场的成绩、设置和图鉴，不包含账号信息。不会上传到任何服务器。</p>
      </section>
    </div>
  `;
  const exportArea = modalRoot.querySelector('#save-export');
  const importArea = modalRoot.querySelector('#save-import');
  if (exportArea) exportArea.value = saveText;
  modalRoot.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', (event) => {
      if (el.classList.contains('modal-backdrop') && event.target !== el) return;
      closeModal();
    });
  });
  modalRoot.querySelector('#save-copy')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(exportArea.value);
      showToast('存档已复制，可以粘贴到别的设备');
    } catch {
      exportArea.select();
      document.execCommand('copy');
      showToast('已选中存档；按 Ctrl / Command + C 复制');
    }
  });
  modalRoot.querySelector('#save-download')?.addEventListener('click', () => {
    exportSaveFile();
    showToast('存档 JSON 已生成');
  });
  modalRoot.querySelector('#save-import-btn')?.addEventListener('click', () => {
    const text = importArea.value.trim();
    if (!text) {
      showToast('先粘贴一份存档 JSON');
      return;
    }
    const result = importSaveData(text);
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    showToast(`已导入 ${result.count} 项存档，正在刷新…`);
    window.setTimeout(() => window.location.reload(), 550);
  });
  modalRoot.querySelector('#install-app')?.addEventListener('click', installApp);
  modalRoot.querySelector('.save-modal')?.focus();
}

function installApp() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt = null;
    return;
  }
  showToast('在浏览器菜单里选择“安装应用”或“添加到主屏幕”');
}

function closeModal(silent = false) {
  cancelSpeech();
  if (!state.modalOpen) {
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    return;
  }
  state.modalOpen = false;
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
  if (!silent) state.handle?.resume?.();
  if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
    state.lastFocus.focus({ preventScroll: true });
  }
  state.lastFocus = null;
}

function syncRoute() {
  const match = window.location.hash.match(/^#\/play\/([a-z0-9-]+)(?:\?(.*))?$/);
  if (match) {
    const game = gameById(match[1]);
    const params = new URLSearchParams(match[2] || '');
    const dailyParam = params.get('daily') || '';
    const dailyDate = /^\d{4}-\d{2}-\d{2}$/.test(dailyParam) ? dailyParam : null;
    const modeParam = params.get('mode');
    const variant = modeParam === 'handle' || modeParam === 'feihua' || modeParam === 'jielong' ? modeParam : null;
    if (game) {
      if (
        state.view !== 'game' ||
        state.currentId !== game.id ||
        state.dailyDate !== dailyDate ||
        state.variant !== variant
      ) {
        openGame(game.id, dailyDate, variant);
      }
      return;
    }
  }
  if (state.view === 'game') {
    showHome();
    return;
  }
  if (!document.getElementById('home-view')) {
    renderHome();
  }
  if (window.location.hash && window.location.hash !== '#/' && window.location.hash.length > 1) {
    const target = document.getElementById(window.location.hash.slice(1));
    if (target) {
      window.requestAnimationFrame(() =>
        target.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      );
    }
  }
}

window.addEventListener('hashchange', syncRoute);
window.addEventListener('hashchange', () => {
  // 离开首页时停止诗签朗读，避免切到飞花令/游戏后后台还在念。
  cancelSpeech();
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.modalOpen) {
    closeModal();
  }
  if (event.key === 'Tab' && state.modalOpen) {
    const focusable = [...modalRoot.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (!state.handle) return;
  if (document.hidden) {
    state.handle.pause?.();
  } else if (!state.modalOpen) {
    state.handle.resume?.();
  }
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

if (!window.location.hash || window.location.hash === '#/') {
  renderHome();
  state.view = 'home';
} else {
  syncRoute();
}
