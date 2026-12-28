import {
  PRIMAL_CREATURES,
  PRIMAL_MODES,
  PRIMAL_SIZE,
  PRIMAL_TRIAL_TOTAL,
  PRIMAL_UPGRADES,
  arePrimalAdjacent,
  createPrimalTrialState,
  findPrimalMergeMove,
  formatPrimalTime,
  getPrimalCreature,
  getPrimalTrial,
  getPrimalUpgradeChoices,
  primalBoardFull,
  primalChainPath,
  primalClearBonus,
  primalFailReason,
  primalGoalGuide,
  primalHasMerge,
  primalHasMove,
  primalIncomeRate,
  primalNeighbors,
  primalTrialMet,
  primalTrialOutcome,
  primalTrialProgress,
  resolvePrimalMerges,
  slidePrimalCreature,
  spawnPrimalWithUpgrades,
} from '../logic/primal.js';
import { icon } from '../lib/icons.js';
import { getQaGameSpeed } from '../lib/qa.js';
import { formatScore } from '../lib/utils.js';
import { getItem, setItem } from '../lib/storage.js';

const CODEX_KEY = 'arcade-primal-codex';

function loadCodex() {
  try {
    const parsed = JSON.parse(getItem(CODEX_KEY) || '[]');
    if (Array.isArray(parsed)) return parsed.filter((level) => Number.isInteger(level) && level >= 1 && level <= 6);
  } catch {
    // Ignore a damaged value and start a fresh codex.
  }
  return [];
}

function saveCodex(seen) {
  try {
    setItem(CODEX_KEY, JSON.stringify([...seen].sort((a, b) => a - b)));
  } catch {
    // Storage is optional.
  }
}

function eye(cx, cy, radius = 6) {
  return `
    <circle cx="${cx}" cy="${cy}" r="${radius}" fill="#fffaf0" />
    <circle cx="${cx + 1}" cy="${cy + 1}" r="${(radius * 0.55).toFixed(1)}" fill="#1d2d25" />
    <circle cx="${cx + 2}" cy="${cy - 0.7}" r="${(radius * 0.18).toFixed(1)}" fill="#ffffff" />
  `;
}

const PRIMAL_DEFS = `
  <defs>
    <linearGradient id="primal-g1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#c5e1a4" /><stop offset="1" stop-color="#6ca163" />
    </linearGradient>
    <linearGradient id="primal-g2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#b8dc98" /><stop offset="1" stop-color="#4e8b5d" />
    </linearGradient>
    <linearGradient id="primal-g3" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffb873" /><stop offset="1" stop-color="#d85d36" />
    </linearGradient>
    <linearGradient id="primal-g4" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f8eccd" /><stop offset="1" stop-color="#d9c394" />
    </linearGradient>
    <linearGradient id="primal-g5" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f8d57c" /><stop offset="1" stop-color="#d59732" />
    </linearGradient>
    <linearGradient id="primal-g6" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#a9dddb" /><stop offset="1" stop-color="#447e8f" />
    </linearGradient>
  </defs>
`;

function primalSvgInner(level) {
  switch (level) {
    case 1:
      return `
        <ellipse cx="60" cy="102" rx="30" ry="6" fill="#294731" opacity=".15" />
        <path d="M38 51C28 40 31 28 43 31C51 36 47 46 48 54Z" fill="#8fbd77" stroke="#426c4a" stroke-width="2" />
        <path d="M82 51C92 40 89 28 77 31C69 36 73 46 72 54Z" fill="#8fbd77" stroke="#426c4a" stroke-width="2" />
        <ellipse cx="60" cy="70" rx="35" ry="31" fill="url(#primal-g1)" stroke="#426c4a" stroke-width="2.5" />
        <ellipse cx="60" cy="82" rx="22" ry="15" fill="#e2f0c8" opacity=".7" />
        <path d="M60 40C60 33 64 29 70 26" fill="none" stroke="#4e8757" stroke-width="3" stroke-linecap="round" />
        <path d="M69 27C77 23 81 31 74 36C69 38 67 33 69 27Z" fill="#7fb26b" />
        <ellipse cx="47" cy="98" rx="8" ry="4" fill="#5c9159" />
        <ellipse cx="73" cy="98" rx="8" ry="4" fill="#5c9159" />
        ${eye(48, 64, 6)}${eye(72, 64, 6)}
        <circle cx="39" cy="77" r="3.2" fill="#e78e73" opacity=".55" />
        <circle cx="81" cy="77" r="3.2" fill="#e78e73" opacity=".55" />
        <path d="M56 78Q60 82 64 78" fill="none" stroke="#2d4f3a" stroke-width="2" stroke-linecap="round" />
      `;
    case 2:
      return `
        <path d="M86 84C104 82 109 62 100 51" fill="none" stroke="#5b9a61" stroke-width="8" stroke-linecap="round" />
        <path d="M100 52C110 47 111 37 103 34C96 37 97 47 100 52Z" fill="#84b96d" />
        <ellipse cx="60" cy="102" rx="31" ry="6" fill="#294731" opacity=".15" />
        <path d="M39 52C22 44 23 22 40 24C50 34 47 47 46 55Z" fill="#9fce82" stroke="#3f6e49" stroke-width="2.2" />
        <path d="M81 52C98 44 97 22 80 24C70 34 73 47 74 55Z" fill="#9fce82" stroke="#3f6e49" stroke-width="2.2" />
        <path d="M45 30C39 31 35 36 34 42M75 30C81 31 85 36 86 42" fill="none" stroke="#6da267" stroke-width="2" stroke-linecap="round" />
        <ellipse cx="60" cy="71" rx="34" ry="30" fill="url(#primal-g2)" stroke="#3f6e49" stroke-width="2.5" />
        <ellipse cx="60" cy="82" rx="22" ry="15" fill="#e7f2d3" opacity=".72" />
        <path d="M60 41C60 33 63 28 68 25" fill="none" stroke="#4d8454" stroke-width="3" stroke-linecap="round" />
        <path d="M67 26C75 20 81 28 74 34C68 37 66 31 67 26Z" fill="#7fb26b" />
        ${eye(48, 64, 6)}${eye(72, 64, 6)}
        <circle cx="38" cy="77" r="3.3" fill="#e78e73" opacity=".5" />
        <circle cx="82" cy="77" r="3.3" fill="#e78e73" opacity=".5" />
        <path d="M55 78Q60 83 65 78" fill="none" stroke="#2d4f3a" stroke-width="2" stroke-linecap="round" />
      `;
    case 3:
      return `
        <ellipse cx="60" cy="102" rx="32" ry="6" fill="#482817" opacity=".14" />
        <path d="M86 82C102 87 112 71 106 55C101 63 96 66 91 67C99 56 95 42 86 36C89 48 83 56 84 68C85 76 82 79 86 82Z" fill="#ef6e3f" stroke="#9c3c23" stroke-width="2.5" stroke-linejoin="round" />
        <path d="M93 72C103 65 104 56 101 50C98 58 94 60 91 62C96 53 92 45 89 42C90 52 85 59 89 68Z" fill="#f7b64a" />
        <path d="M37 53L28 26L51 43Z" fill="#f29a5f" stroke="#9c3c23" stroke-width="2.4" stroke-linejoin="round" />
        <path d="M83 53L92 26L69 43Z" fill="#f29a5f" stroke="#9c3c23" stroke-width="2.4" stroke-linejoin="round" />
        <path d="M35 46L33 33L43 42Z" fill="#8e3b2b" />
        <path d="M85 46L87 33L77 42Z" fill="#8e3b2b" />
        <ellipse cx="60" cy="71" rx="34" ry="30" fill="url(#primal-g3)" stroke="#9c3c23" stroke-width="2.5" />
        <ellipse cx="60" cy="83" rx="23" ry="14" fill="#ffe0ad" opacity=".85" />
        ${eye(48, 64, 6)}${eye(72, 64, 6)}
        <ellipse cx="60" cy="78" rx="4" ry="3" fill="#6b2d1f" />
        <path d="M56 84Q60 88 64 84" fill="none" stroke="#6b2d1f" stroke-width="2" stroke-linecap="round" />
        <circle cx="36" cy="77" r="3" fill="#ffb18c" opacity=".8" />
        <circle cx="84" cy="77" r="3" fill="#ffb18c" opacity=".8" />
      `;
    case 4:
      return `
        <ellipse cx="60" cy="102" rx="32" ry="6" fill="#314638" opacity=".13" />
        <g fill="none" stroke="#ac8953" stroke-width="4" stroke-linecap="round">
          <path d="M49 43C41 34 32 29 24 31M37 33C35 26 37 21 42 17" />
          <path d="M71 43C79 34 88 29 96 31M83 33C85 26 83 21 78 17" />
        </g>
        <g fill="#f8efd8" stroke="#c5b184" stroke-width="1.5">
          <circle cx="24" cy="30" r="7" /><circle cx="35" cy="22" r="6" /><circle cx="43" cy="17" r="4.5" />
          <circle cx="96" cy="30" r="7" /><circle cx="85" cy="22" r="6" /><circle cx="77" cy="17" r="4.5" />
        </g>
        <path d="M39 54C26 48 28 34 42 37C49 44 47 50 45 55Z" fill="#d8c597" stroke="#947b4d" stroke-width="2" />
        <path d="M81 54C94 48 92 34 78 37C71 44 73 50 75 55Z" fill="#d8c597" stroke="#947b4d" stroke-width="2" />
        <ellipse cx="60" cy="72" rx="34" ry="29" fill="url(#primal-g4)" stroke="#947b4d" stroke-width="2.5" />
        <path d="M43 48C50 42 70 42 77 48L73 57C65 51 55 51 47 57Z" fill="#7eb5aa" />
        <ellipse cx="60" cy="83" rx="21" ry="14" fill="#fff7e7" opacity=".8" />
        <circle cx="47" cy="54" r="2.5" fill="#5d978c" />
        <circle cx="60" cy="51" r="2.5" fill="#5d978c" />
        <circle cx="73" cy="54" r="2.5" fill="#5d978c" />
        ${eye(48, 64, 6)}${eye(72, 64, 6)}
        <ellipse cx="60" cy="78" rx="3.5" ry="2.5" fill="#7b603c" />
        <path d="M56 83Q60 87 64 83" fill="none" stroke="#7b603c" stroke-width="2" stroke-linecap="round" />
        <circle cx="38" cy="77" r="3" fill="#e4ae86" opacity=".55" />
        <circle cx="82" cy="77" r="3" fill="#e4ae86" opacity=".55" />
      `;
    case 5:
      return `
        <ellipse cx="60" cy="102" rx="32" ry="6" fill="#4d3518" opacity=".15" />
        <path d="M86 83C105 84 111 64 103 49" fill="none" stroke="#dca64c" stroke-width="9" stroke-linecap="round" />
        <path d="M96 73L102 70M101 62L106 58M100 52L104 49" fill="none" stroke="#81551f" stroke-width="3" stroke-linecap="round" />
        <path d="M37 53L29 28L50 42Z" fill="#f0c36d" stroke="#8b5b22" stroke-width="2.3" stroke-linejoin="round" />
        <path d="M83 53L91 28L70 42Z" fill="#f0c36d" stroke="#8b5b22" stroke-width="2.3" stroke-linejoin="round" />
        <path d="M36 46L34 35L43 42Z" fill="#755020" />
        <path d="M84 46L86 35L77 42Z" fill="#755020" />
        <ellipse cx="60" cy="72" rx="34" ry="29" fill="url(#primal-g5)" stroke="#8b5b22" stroke-width="2.5" />
        <ellipse cx="60" cy="84" rx="22" ry="13" fill="#fff0c8" opacity=".88" />
        <path d="M33 65C38 61 41 66 38 73M87 65C82 61 79 66 82 73M31 79C36 77 39 82 37 87M89 79C84 77 81 82 83 87" fill="none" stroke="#7e5423" stroke-width="3.2" stroke-linecap="round" />
        <path d="M60 47L62.2 52.2L67.8 52.8L63.5 56.6L64.8 62L60 59.2L55.2 62L56.5 56.6L52.2 52.8L57.8 52.2Z" fill="#fff3c6" />
        ${eye(48, 64, 6)}${eye(72, 64, 6)}
        <ellipse cx="60" cy="78" rx="4" ry="3" fill="#6d431e" />
        <path d="M55 84Q60 88 65 84" fill="none" stroke="#6d431e" stroke-width="2" stroke-linecap="round" />
      `;
    case 6:
      return `
        <ellipse cx="60" cy="104" rx="33" ry="6" fill="#173e48" opacity=".18" />
        <path d="M47 61C31 43 14 42 8 60C19 57 25 61 29 69C21 69 17 75 15 82C29 82 40 76 48 68Z" fill="#8ed1c9" opacity=".88" stroke="#3a7680" stroke-width="2" />
        <path d="M73 61C89 43 106 42 112 60C101 57 95 61 91 69C99 69 103 75 105 82C91 82 80 76 72 68Z" fill="#8ed1c9" opacity=".88" stroke="#3a7680" stroke-width="2" />
        <path d="M84 84C104 82 111 62 102 48" fill="none" stroke="#4d8998" stroke-width="9" stroke-linecap="round" />
        <path d="M102 49C112 43 113 34 105 31C98 35 99 44 102 49Z" fill="#8ed1c9" />
        <path d="M47 47C43 36 38 30 32 27M73 47C77 36 82 30 88 27" fill="none" stroke="#f1cc6a" stroke-width="5" stroke-linecap="round" />
        <ellipse cx="60" cy="42" rx="17" ry="4.5" fill="none" stroke="#f1d77e" stroke-width="2" opacity=".7" />
        <ellipse cx="60" cy="73" rx="34" ry="30" fill="url(#primal-g6)" stroke="#2f6674" stroke-width="2.5" />
        <ellipse cx="60" cy="85" rx="22" ry="14" fill="#e1f4e9" opacity=".8" />
        <path d="M43 60C47 56 50 58 48 64M77 60C73 56 70 58 72 64" fill="none" stroke="#2d6673" stroke-width="2.5" stroke-linecap="round" />
        ${eye(48, 64, 6)}${eye(72, 64, 6)}
        <path d="M55 81Q60 86 65 81" fill="none" stroke="#1f4e59" stroke-width="2" stroke-linecap="round" />
        <path d="M16 30L18.4 34.8L23.5 35.4L19.8 39L20.6 44L16 41.5L11.4 44L12.2 39L8.5 35.4L13.6 34.8Z" fill="#f6dc86" opacity=".9" />
        <circle cx="104" cy="22" r="2.8" fill="#f6dc86" opacity=".85" />
        <circle cx="28" cy="18" r="1.8" fill="#f6dc86" opacity=".8" />
        <circle cx="98" cy="92" r="2" fill="#f6dc86" opacity=".65" />
      `;
    default:
      return '';
  }
}

function creatureArt(level) {
  return `<svg class="creature-art" viewBox="0 0 120 120" aria-hidden="true">${primalSvgInner(level)}</svg>`;
}

function creatureName(level) {
  return getPrimalCreature(level).name;
}

function rowLabel(index) {
  return `第 ${Math.floor(index / PRIMAL_SIZE) + 1} 行第 ${(index % PRIMAL_SIZE) + 1} 列`;
}

const PRIMAL_TIPS = [
  '同阶且上下左右相邻的神兽会自动合体；合体后如果旁边又有同阶，会继续连锁。',
  '只能滑到上下左右相邻的空格：点选神兽再点高亮空格，或直接拖过去；不能跨格移动。',
  '棋盘被填满且没有相邻同阶可合体，或发现次数用完又无处可滑，本试炼失败。',
  '「发现神兽」随机落在任意空位，消耗露珠和 1 次发现配额；每关开始配额与露珠都会重置。',
  '通关后三选一祝福会永久保留；每 10 试炼是 Boss「天穹王座」：同时拥有 2 只天穹兽，过关额外 +300 分。',
];

function hintFor(state, cfg, selected) {
  if (state.phase !== 'playing') return '';
  const trial = state.trial;
  if (primalTrialMet(state.cells, trial)) return '试炼目标达成！';

  if (selected !== null && state.cells[selected]) {
    const name = creatureName(state.cells[selected].level);
    const targets = primalNeighbors(selected).filter((index) => !state.cells[index]);
    if (targets.length) {
      return `已选中${name}：点一个高亮的相邻空格滑过去，或直接拖拽；相邻同阶会自动合体。`;
    }
    return `已选中${name}：它四周没有空格可滑，换一只旁边有空位的神兽吧。`;
  }

  const move = findPrimalMergeMove(state.cells, { trial });
  if (move && move.meetsGoal) {
    return `把${rowLabel(move.from)}的${creatureName(move.level)}滑到${rowLabel(move.to)}，就能达成试炼目标！`;
  }
  if (
    trial.goalCount > 1 &&
    trial.goalLevel < PRIMAL_CREATURES.length &&
    primalTrialProgress(state.cells, trial) === trial.goalCount - 1
  ) {
    const name = creatureName(trial.goalLevel);
    return `目标需要同时拥有 ${trial.goalCount} 只${name}：两只别挨在一起，否则会自动合成${creatureName(trial.goalLevel + 1)}。先把第二只合在离第一只远一点的位置。`;
  }
  if (move) {
    return `把${rowLabel(move.from)}的${creatureName(move.level)}滑到${rowLabel(move.to)}，就会和相邻同阶自动合体${move.waves > 1 ? '，还能连锁进化' : ''}。`;
  }
  if (!primalHasMove(state.cells)) return '没有空格可以滑动，也没有相邻同阶可合体了……';
  if (state.spawnsLeft > 0 && state.energy >= cfg.spawnCost) {
    return '暂时没有一步就能合体的走法：点「发现神兽」随机补一只，或先把同阶神兽滑近一点。';
  }
  if (state.spawnsLeft > 0) return '露珠还不够发现神兽，先等它涨一点；也可以先把同阶神兽滑到相邻位置。';
  return '发现次数用完了：把同阶神兽滑到相邻位置，它们会自动合体，继续冲目标。';
}

function template() {
  return `
    <div class="primal-game primal-game--v2">
      <svg class="primal-defs" width="0" height="0" aria-hidden="true">${PRIMAL_DEFS}</svg>
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap primal-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('leaf', 15)} 露珠 <strong id="primal-energy">12</strong></span>
                <span class="hud-pill">${icon('star', 15)} 得分 <strong id="primal-score">0</strong></span>
                <span class="hud-pill">${icon('clock', 15)} <strong id="primal-time">0:00</strong></span>
                <span class="hud-pill">${icon('target', 15)} 试炼 <strong id="primal-trial-no">1</strong> / ${PRIMAL_TRIAL_TOTAL}</span>
                <span class="hud-pill">${icon('sparkles', 15)} 剩余发现 <strong id="primal-spawns">0</strong> / <span id="primal-spawns-total">8</span></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="primal-goal-chip" id="primal-goal-chip"></span>
            </div>
            <div class="primal-rules" aria-label="核心规则">
              <div class="primal-rule">
                <span class="primal-rule__no" aria-hidden="true">1</span>
                <div class="primal-rule__copy">
                  <strong>相邻同阶<span class="primal-rule__sep"> · </span>自动合体</strong>
                  <small>上下左右相邻的同阶神兽会自动合成下一阶，并连锁到稳定。</small>
                </div>
              </div>
              <div class="primal-rule">
                <span class="primal-rule__no" aria-hidden="true">2</span>
                <div class="primal-rule__copy">
                  <strong>滑动<span class="primal-rule__sep"> · </span>只进相邻空格</strong>
                  <small>点选神兽再点相邻空格，或直接拖过去；不能跳到远处。</small>
                </div>
              </div>
              <div class="primal-rule">
                <span class="primal-rule__no" aria-hidden="true">3</span>
                <div class="primal-rule__copy">
                  <strong>棋盘填满<span class="primal-rule__sep"> · </span>试炼失败</strong>
                  <small>棋盘已满且没有相邻同阶可合体（或发现用完又无路可走）即失败。</small>
                </div>
              </div>
            </div>
            <div class="primal-board-wrap" id="primal-board-wrap">
              <div class="primal-board" id="primal-board" role="group" aria-label="原始超进化试炼棋盘"></div>
              <div class="primal-combo" id="primal-combo" aria-hidden="true"></div>
            </div>
            <p class="primal-hint" id="primal-hint" aria-live="polite"></p>
            <div id="primal-overlay"></div>
          </section>
          <div class="primal-actions">
            <button class="btn btn--ghost" id="primal-hint-btn" type="button">${icon('sparkles', 16)} 提示一步</button>
            <button class="btn btn--ghost" id="primal-retry-trial" type="button">${icon('restart', 16)} 重来本试炼</button>
            <p>只有<strong>上下左右相邻的同阶神兽</strong>会自动合体，并连锁到稳定。你只需把神兽滑进相邻空格（点选 + 点空格，或拖拽）。棋盘被填满且没有相邻同阶可合体，本试炼就失败。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 当前试炼</p>
            <div class="primal-target" id="primal-trial-card"></div>
            <div class="primal-trial-progress" aria-hidden="true"><i id="primal-trial-progress"></i></div>
            <div class="primal-trial-stats">
              <span>最高神兽 <strong id="primal-highest">—</strong></span>
              <span>本局最佳连锁 <strong id="primal-best-chain">×0</strong></span>
            </div>
            <p class="panel__text" id="primal-trial-desc"></p>
            <button class="btn btn--coral primal-side-spawn" id="primal-spawn" type="button">
              ${icon('sparkles', 17)} 发现神兽 <span class="cost" id="primal-spawn-cost"></span>
            </button>
            <p class="primal-spawn-note" id="primal-spawn-note">随机落在任意空位 · 消耗 1 次发现</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 进化祝福</p>
            <div class="primal-blessings" id="primal-blessings"></div>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('layers', 15)} 进化图鉴 <span class="primal-codex-count" id="primal-codex-count"></span></p>
            <div class="primal-codex" id="primal-codex"></div>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('info', 15)} 玩法速览</p>
            <ul class="primal-tips" id="primal-tip"></ul>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountPrimal(root, ctx) {
  const qaGameSpeed = getQaGameSpeed();
  const cfg = PRIMAL_MODES[ctx.mode] || PRIMAL_MODES.easy;
  const upgrades = [];
  let state = createPrimalTrialState(ctx.mode, 0, upgrades, Math.random);
  let runBaseScore = 0;
  let runBaseElapsed = 0;
  let paused = false;
  let selected = null;
  let hintMove = null;
  let drag = null;
  let ghost = null;
  let lastMerged = new Map();
  let lastSpawned = new Set();
  let lastSlid = null;
  let failReason = null;
  let animTimeout = null;
  let comboTimeout = null;
  let bestChain = 0;
  let lastTick = performance.now();
  let timer = null;
  const timers = new Set();
  const seen = new Set(loadCodex());
  seen.add(1);
  saveCodex(seen);

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#primal-board'),
    boardWrap: root.querySelector('#primal-board-wrap'),
    overlay: root.querySelector('#primal-overlay'),
    combo: root.querySelector('#primal-combo'),
    energy: root.querySelector('#primal-energy'),
    score: root.querySelector('#primal-score'),
    time: root.querySelector('#primal-time'),
    trialNo: root.querySelector('#primal-trial-no'),
    spawns: root.querySelector('#primal-spawns'),
    spawnsTotal: root.querySelector('#primal-spawns-total'),
    goalChip: root.querySelector('#primal-goal-chip'),
    hint: root.querySelector('#primal-hint'),
    spawn: root.querySelector('#primal-spawn'),
    spawnCost: root.querySelector('#primal-spawn-cost'),
    spawnNote: root.querySelector('#primal-spawn-note'),
    retry: root.querySelector('#primal-retry-trial'),
    hintBtn: root.querySelector('#primal-hint-btn'),
    trialCard: root.querySelector('#primal-trial-card'),
    trialProgress: root.querySelector('#primal-trial-progress'),
    highest: root.querySelector('#primal-highest'),
    bestChain: root.querySelector('#primal-best-chain'),
    trialDesc: root.querySelector('#primal-trial-desc'),
    blessings: root.querySelector('#primal-blessings'),
    codex: root.querySelector('#primal-codex'),
    codexCount: root.querySelector('#primal-codex-count'),
    tip: root.querySelector('#primal-tip'),
  };

  function schedule(fn, delay) {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, delay);
    timers.add(id);
    return id;
  }

  function clearScheduled() {
    for (const id of timers) window.clearTimeout(id);
    timers.clear();
  }

  function updateCodex(level) {
    if (!seen.has(level)) {
      seen.add(level);
      saveCodex(seen);
    }
  }

  function hideCombo() {
    if (comboTimeout) {
      window.clearTimeout(comboTimeout);
      comboTimeout = null;
    }
    if (els.combo) {
      els.combo.classList.remove('is-show');
      els.combo.textContent = '';
    }
  }

  function resetTransient() {
    selected = null;
    hintMove = null;
    state.selected = null;
    lastMerged = new Map();
    lastSpawned = new Set();
    lastSlid = null;
    failReason = null;
    bestChain = 0;
    hideCombo();
    if (animTimeout) {
      window.clearTimeout(animTimeout);
      animTimeout = null;
    }
  }

  function cellLabel(index) {
    const row = Math.floor(index / PRIMAL_SIZE) + 1;
    const col = (index % PRIMAL_SIZE) + 1;
    const cell = state.cells[index];
    if (!cell) {
      if (selected !== null && arePrimalAdjacent(selected, index)) {
        return `第 ${row} 行第 ${col} 列，空位，点击滑入`;
      }
      return `第 ${row} 行第 ${col} 列，空位`;
    }
    const base = `第 ${row} 行第 ${col} 列，${cell.level} 阶${creatureName(cell.level)}`;
    if (selected === index) return `${base}，已选中；点击相邻空格滑入，或再点一次取消`;
    return base;
  }

  function renderBoard(focusIndex = null) {
    const origin = selected;
    const originCell = origin !== null ? state.cells[origin] : null;
    els.board.innerHTML = state.cells
      .map((cell, index) => {
        const mergedInfo = lastMerged.get(index);
        if (!cell) {
          const classes = ['primal-cell', 'is-empty'];
          const isTarget = origin !== null && arePrimalAdjacent(origin, index);
          const isHintTo = hintMove?.to === index;
          if (isTarget) classes.push('is-target');
          else if (origin !== null) classes.push('is-far');
          if (isHintTo) classes.push('is-hint-to');
          return `
            <button class="${classes.join(' ')}" data-index="${index}" type="button" aria-label="${cellLabel(index)}${isHintTo ? '，提示：滑到这里' : ''}">
              <span class="primal-cell__plus" aria-hidden="true">${icon('plus', 22)}</span>
              ${isTarget ? '<span class="primal-cell__target" aria-hidden="true">滑入</span>' : ''}
            </button>
          `;
        }
        const goalMatch =
          state.trial.goalCount > 1
            ? cell.level === state.trial.goalLevel
            : cell.level >= state.trial.goalLevel;
        const classes = ['primal-cell'];
        const mergePreview = Boolean(
          originCell &&
            origin !== index &&
            originCell.level === cell.level &&
            arePrimalAdjacent(origin, index),
        );
        const isHintFrom = hintMove?.from === index;
        const isHintTo = hintMove?.to === index;
        if (goalMatch) classes.push('is-goal');
        if (cell.level >= PRIMAL_CREATURES.length) classes.push('is-max');
        if (selected === index) classes.push('is-selected');
        if (mergePreview) classes.push('is-merge-preview');
        if (isHintFrom) classes.push('is-hint-from');
        if (isHintTo) classes.push('is-hint-to');
        if (mergedInfo) classes.push('is-merged');
        if (lastSpawned.has(index)) classes.push('is-spawned');
        if (lastSlid === index) classes.push('is-slid');
        const style = mergedInfo ? ` style="--merge-step:${Math.max(0, mergedInfo.wave - 1)}"` : '';
        return `
          <button class="${classes.join(' ')}" data-index="${index}" type="button" aria-label="${cellLabel(index)}${mergePreview ? '，与选中的神兽相邻且同阶，滑入旁边空格会自动合体' : ''}${isHintFrom ? '，提示：从这里出发' : ''}${isHintTo ? '，提示：滑到这里' : ''}" aria-pressed="${selected === index}"${style}>
            <span class="primal-cell__badge">Lv.${cell.level}</span>
            <span class="primal-cell__art">${creatureArt(cell.level)}</span>
            <span class="primal-cell__name">${creatureName(cell.level)}</span>
            ${selected === index ? '<span class="primal-cell__selected-tag">已选中</span>' : ''}
            ${mergePreview ? '<span class="primal-cell__merge-tag">可合体</span>' : ''}
          </button>
        `;
      })
      .join('');
    if (focusIndex !== null) {
      els.board.querySelector(`[data-index="${focusIndex}"]`)?.focus({ preventScroll: true });
    }
  }

  function renderSidebar() {
    const trial = state.trial;
    const guide = primalGoalGuide(state.cells, trial);
    const shownProgress = Math.min(guide.progress, trial.goalCount);
    els.trialCard.innerHTML = `
      <div class="primal-target__art">${creatureArt(trial.goalLevel)}</div>
      <div class="primal-target__copy">
        <span class="primal-target__label">第 ${state.trialIndex + 1} 试炼${trial.boss ? ' · BOSS' : ''}</span>
        <strong class="primal-target__name">${trial.name}</strong>
        <span class="primal-target__hint">${trial.desc}</span>
      </div>
    `;
    els.trialProgress.style.width = `${Math.round((shownProgress / Math.max(1, trial.goalCount)) * 100)}%`;
    els.highest.textContent = guide.highestLevel
      ? `Lv.${guide.highestLevel} ${creatureName(guide.highestLevel)}`
      : '—';
    els.bestChain.textContent = `×${bestChain}`;
    const gapNote = guide.met
      ? '已达成'
      : trial.goalCount > 1
        ? `还差 ${guide.remaining} 只${creatureName(trial.goalLevel)}`
        : `最高 Lv.${guide.highestLevel}${guide.highestLevel ? ` ${creatureName(guide.highestLevel)}` : ''}，还差 ${guide.gapLevels} 阶`;
    const multiNote =
      !guide.met && trial.goalCount > 1 && trial.goalLevel < PRIMAL_CREATURES.length
        ? ` · 两只${creatureName(trial.goalLevel)}不能相邻，否则会自动合体`
        : '';
    els.trialDesc.textContent = `目标：${trial.desc}（${shownProgress} / ${trial.goalCount}）· ${gapNote} · 剩余发现 ${state.spawnsLeft} / ${state.spawnsTotal} 次${multiNote}`;

    const entries = Object.entries(state.upgrades || {});
    if (!entries.length) {
      els.blessings.innerHTML = '<p class="panel__text">通关一个试炼后，可以从三份祝福里选一份带进下一关。</p>';
    } else {
      els.blessings.innerHTML = entries
        .map(([id, count]) => {
          const upgrade = PRIMAL_UPGRADES.find((item) => item.id === id);
          if (!upgrade) return '';
          return `<span class="primal-blessing">${icon(upgrade.icon, 14)} ${upgrade.name}${count > 1 ? ` ×${count}` : ''}</span>`;
        })
        .join('');
    }
    els.codexCount.textContent = `${seen.size} / ${PRIMAL_CREATURES.length}`;
    els.codex.innerHTML = PRIMAL_CREATURES.map((creature) => {
      const unlocked = seen.has(creature.level);
      return `
        <div class="codex-item${unlocked ? '' : ' is-locked'}" title="${unlocked ? creature.name : '尚未发现'}">
          <div class="codex-item__art">${unlocked ? creatureArt(creature.level) : '<span>?</span>'}</div>
          <span>${unlocked ? creature.name : '???'}</span>
        </div>
      `;
    }).join('');
    els.hint.textContent = hintFor(state, cfg, selected);
    els.tip.innerHTML = PRIMAL_TIPS.map((tip) => `<li>${tip}</li>`).join('');
    if (state.phase !== 'playing') els.spawnNote.textContent = '本试炼已结束';
    else if (state.spawnsLeft <= 0) els.spawnNote.textContent = '发现次数已用完：只能靠滑动合体继续';
    else if (primalBoardFull(state.cells)) els.spawnNote.textContent = '棋盘已满，无法再发现神兽';
    else els.spawnNote.textContent = '随机落在任意空位 · 消耗 1 次发现';
  }

  function updateHud() {
    els.energy.textContent = Math.floor(state.energy);
    els.score.textContent = formatScore(state.score);
    els.time.textContent = formatPrimalTime(state.elapsed);
    els.trialNo.textContent = state.trialIndex + 1;
    els.spawns.textContent = state.spawnsLeft;
    els.spawnsTotal.textContent = state.spawnsTotal;
    const guide = primalGoalGuide(state.cells, state.trial);
    const goalProgress = Math.min(guide.progress, state.trial.goalCount);
    const goalNote = guide.met
      ? ' · 已达成'
      : state.trial.goalCount > 1
        ? ` · 还差 ${guide.remaining} 只`
        : ` · 还差 ${guide.gapLevels} 阶`;
    els.goalChip.textContent = `目标：${state.trial.desc} · ${goalProgress}/${state.trial.goalCount}${goalNote}`;
    els.spawnCost.textContent = state.spawnsLeft <= 0 ? '次数已用完' : `${cfg.spawnCost} 露珠`;
    const full = primalBoardFull(state.cells);
    const disabled = state.phase !== 'playing' || state.spawnsLeft <= 0 || state.energy < cfg.spawnCost || full;
    els.spawn.disabled = disabled;
    els.spawn.setAttribute('aria-disabled', String(disabled));
    els.retry.disabled = state.phase !== 'playing';
    els.retry.setAttribute('aria-disabled', String(els.retry.disabled));
  }

  function renderAll(focusIndex = null) {
    renderBoard(focusIndex);
    renderSidebar();
    updateHud();
  }

  function spawnFloat(index, text, className = 'primal-float', delay = 0) {
    const cell = els.board.querySelector(`[data-index="${index}"]`);
    if (!cell) return;
    const wrapRect = els.boardWrap.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    const node = document.createElement('span');
    node.className = className;
    node.textContent = text;
    node.style.left = `${rect.left - wrapRect.left + rect.width / 2}px`;
    node.style.top = `${rect.top - wrapRect.top + rect.height / 2}px`;
    node.style.animationDelay = `${delay}ms`;
    els.boardWrap.appendChild(node);
    window.setTimeout(() => node.remove(), 960 + delay);
  }

  function shakeCell(index) {
    const cell = els.board.querySelector(`[data-index="${index}"]`);
    if (!cell) return;
    cell.classList.remove('is-shaking');
    void cell.offsetWidth;
    cell.classList.add('is-shaking');
    window.setTimeout(() => cell.classList.remove('is-shaking'), 320);
  }

  function showCombo(text) {
    if (!els.combo) return;
    els.combo.textContent = text;
    els.combo.classList.remove('is-show');
    void els.combo.offsetWidth;
    els.combo.classList.add('is-show');
    if (comboTimeout) window.clearTimeout(comboTimeout);
    comboTimeout = window.setTimeout(() => {
      comboTimeout = null;
      els.combo.classList.remove('is-show');
    }, 1500);
  }

  function scheduleAnimClear() {
    if (animTimeout) window.clearTimeout(animTimeout);
    animTimeout = window.setTimeout(() => {
      animTimeout = null;
      lastMerged = new Map();
      lastSpawned = new Set();
      lastSlid = null;
    }, 1400);
  }

  function showRunComplete() {
    if (state.phase !== 'complete') return;
    ctx.onFinish(state.score, true);
    ctx.playSfx('win');
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="primal-result-title">
          <span class="result-card__icon is-win">${icon('sparkles', 28)}</span>
          <h2 id="primal-result-title">天穹之约，达成！</h2>
          <p class="result-card__desc">999 道试炼全部通过。从一只苔球兽开始，你把整片小小史前森林都点亮了。</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(state.score)}</strong><span>总得分</span></div>
            <div class="result-card__stat"><strong>${formatPrimalTime(state.elapsed)}</strong><span>用时</span></div>
            <div class="result-card__stat"><strong>${state.merges}</strong><span>本试炼合成</span></div>
            <div class="result-card__stat"><strong>${seen.size} / 6</strong><span>已点亮图鉴</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="primal-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="primal-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#primal-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#primal-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#primal-again')?.focus();
  }

  function handleTrialFail() {
    if (state.phase !== 'failed') return;
    ctx.playSfx('fail');
    const full = failReason === 'full';
    const noPairs = failReason === 'no-pairs';
    const title = full ? '棋盘被填满了' : noPairs ? '没有可合体的同阶了' : '无路可走了';
    const desc = full
      ? `棋盘已经填满，也没有相邻的同阶神兽可以自动合体。${state.trial.desc}还没完成——重来本试炼，换个摆法，把同阶神兽早点滑到一起。`
      : noPairs
        ? `发现次数用完了，棋盘上也没有两只同阶神兽可以凑到一起合体了。${state.trial.desc}还没完成——重来本试炼，别把同阶神兽都合散，留好可合体的同阶对。`
        : `发现次数用完了，棋盘上也没有可以滑入的相邻空格了。${state.trial.desc}还没完成——重来本试炼，留好滑动的余地。`;
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="primal-fail-title">
          <span class="result-card__icon is-lose">${icon('leaf', 28)}</span>
          <h2 id="primal-fail-title">${title}</h2>
          <p class="result-card__desc">${desc}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${state.trialIndex + 1} / ${PRIMAL_TRIAL_TOTAL}</strong><span>试炼</span></div>
            <div class="result-card__stat"><strong>${formatScore(state.score)}</strong><span>当前得分</span></div>
            <div class="result-card__stat"><strong>${Math.min(primalTrialProgress(state.cells, state.trial), state.trial.goalCount)} / ${state.trial.goalCount}</strong><span>目标进度</span></div>
            <div class="result-card__stat"><strong>${state.spawnsLeft}</strong><span>剩余发现</span></div>
          </div>
          <p class="primal-fail-rule">记住：只有上下左右相邻的同阶神兽会自动合体；只能滑到相邻空格；棋盘填满就失败。</p>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="primal-retry-fail">重试本试炼 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="primal-restart-run">重新开始整局</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#primal-retry-fail')?.addEventListener('click', () => retryTrial());
    els.overlay.querySelector('#primal-restart-run')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#primal-retry-fail')?.focus();
  }

  function handleTrialClear() {
    if (state.phase !== 'clearing') return;
    const finalTrial = state.trialIndex >= PRIMAL_TRIAL_TOTAL - 1;
    const bonus = primalClearBonus(state.trialIndex, state.trial);
    state.score += bonus;
    runBaseScore = state.score;
    runBaseElapsed = state.elapsed;
    ctx.playSfx('sparkle');
    if (finalTrial) {
      state.phase = 'complete';
      renderAll();
      showRunComplete();
      return;
    }
    state.phase = 'cleared';
    ctx.onProgress?.(state.score, false);
    renderAll();
    const choices = getPrimalUpgradeChoices(state, Math.random);
    const nextTrial = getPrimalTrial(state.trialIndex + 1);
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card primal-upgrade-panel" role="dialog" aria-modal="true" aria-labelledby="primal-trial-clear-title">
          <span class="result-card__icon is-win">${icon('sparkles', 28)}</span>
          <h2 id="primal-trial-clear-title">试炼通过！</h2>
          <p class="result-card__desc">${state.trial.name} · 过关奖励 +${bonus} 分<br />选一份进化祝福，带进下一片苔原。<br /><small>下一试炼${nextTrial.boss ? '（BOSS 天穹王座）' : ''}：发现配额 ${nextTrial.spawns} 次，露珠回到本关初始值；已选祝福保留。</small></p>
          <div class="primal-upgrade-list">
            ${choices
              .map(
                (upgrade, index) => `
                <button class="primal-upgrade-card" type="button" data-upgrade="${upgrade.id}">
                  <span class="primal-upgrade-card__icon">${icon(upgrade.icon, 22)}</span>
                  <span><strong>${upgrade.name}</strong><small>${upgrade.desc}</small></span>
                  <span class="primal-upgrade-card__key">${index + 1}</span>
                </button>
              `,
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelectorAll('[data-upgrade]').forEach((button) => {
      button.addEventListener('click', () => chooseBlessing(button.dataset.upgrade));
    });
    els.overlay.querySelector('.primal-upgrade-card')?.focus();
  }

  function chooseBlessing(id) {
    if (state.phase !== 'cleared') return;
    const upgrade = PRIMAL_UPGRADES.find((item) => item.id === id);
    if (!upgrade) return;
    upgrades.push(id);
    clearScheduled();
    state = createPrimalTrialState(ctx.mode, state.trialIndex + 1, upgrades, Math.random);
    state.score = runBaseScore;
    state.elapsed = runBaseElapsed;
    state.phase = 'playing';
    resetTransient();
    els.overlay.innerHTML = '';
    ctx.playSfx('select');
    renderAll();
    evaluateTrialStart();
  }

  function retryTrial() {
    if (state.phase === 'complete') return;
    clearScheduled();
    state = createPrimalTrialState(ctx.mode, state.trialIndex, upgrades, Math.random);
    state.score = runBaseScore;
    state.elapsed = runBaseElapsed;
    state.phase = 'playing';
    resetTransient();
    els.overlay.innerHTML = '';
    ctx.playSfx('click');
    renderAll();
    evaluateTrialStart();
  }

  function commitResult(result, kind, focus) {
    state.cells = result.cells;
    state.energy = result.energy;
    state.score += result.gained;
    state.merges += result.merges;
    bestChain = Math.max(bestChain, result.waves || 0);
    state.maxLevel = Math.max(state.maxLevel, result.maxLevel);
    if (kind === 'spawn') {
      state.nextId = result.nextId;
      state.spawnsLeft = result.spawnsLeft;
      state.spawns += 1;
    }

    selected = null;
    hintMove = null;
    state.selected = null;
    for (const level of result.codexLevels || []) updateCodex(level);

    lastMerged = new Map();
    for (const event of result.events || []) {
      const prev = lastMerged.get(event.to);
      lastMerged.set(event.to, {
        wave: Math.max(prev ? prev.wave : 0, event.wave || 1),
        gained: (prev ? prev.gained : 0) + event.gained,
      });
    }
    lastSpawned = new Set();
    if (kind === 'spawn') {
      for (const item of result.spawned || []) {
        const current = state.cells[item.index];
        if (current && current.id === item.id) lastSpawned.add(item.index);
      }
    }
    lastSlid = kind === 'slide' ? result.moved.to : null;

    const met = primalTrialMet(state.cells, state.trial);
    const failed = met ? null : primalFailReason(state.cells, state.spawnsLeft);
    if (met) state.phase = 'clearing';
    else if (failed) {
      state.phase = 'failed';
      failReason = failed;
    }

    renderAll(focus);
    animateResult(result, kind);
    scheduleAnimClear();
    if (met) schedule(handleTrialClear, 420);
    else if (failed) schedule(handleTrialFail, 420);
    return met ? 'cleared' : failed ? 'failed' : 'playing';
  }

  // 极少数情况下开局连锁（暖巢叠了很多层）或 QA 摆盘会直接满足目标/填满棋盘，
  // 这时也要像正常行动后一样进入结算流程。
  function evaluateTrialStart() {
    if (state.phase !== 'playing') return;
    if (primalTrialMet(state.cells, state.trial)) {
      state.phase = 'clearing';
      renderAll();
      schedule(handleTrialClear, 420);
      return;
    }
    const reason = primalFailReason(state.cells, state.spawnsLeft);
    if (reason) {
      state.phase = 'failed';
      failReason = reason;
      renderAll();
      schedule(handleTrialFail, 420);
    }
  }

  function animateResult(result, kind) {
    const merges = result.merges || 0;
    const hitGoal = (result.events || []).some((event) => event.level >= state.trial.goalLevel);
    if (merges > 0) {
      ctx.playSfx(hitGoal || (result.waves || 0) >= 2 ? 'sparkle' : 'merge');
      for (const [index, info] of lastMerged.entries()) {
        if (!state.cells[index]) continue;
        const delay = Math.max(0, info.wave - 1) * 130 + 60;
        spawnFloat(index, `+${info.gained}`, 'primal-float', delay);
      }
      if ((result.waves || 0) >= 2) {
        const chain = primalChainPath(result.events)
          .map((level) => creatureName(level))
          .join(' → ');
        showCombo(`连锁 ×${result.waves}${chain ? ` · ${chain}` : ''} · +${result.gained}`);
      } else showCombo(`相邻同阶自动合体 +${result.gained}`);
    } else if (kind === 'spawn') {
      ctx.playSfx(result.extra ? 'sparkle' : 'select');
    } else if (kind === 'slide') {
      ctx.playSfx('click');
    }
    if (kind === 'spawn' && result.extra) {
      ctx.toast('双生孢子：额外出现了一只苔球兽');
    }
  }

  function attemptSlide(from, to) {
    if (state.phase !== 'playing') return false;
    const result = slidePrimalCreature(state, from, to);
    if (!result.ok) {
      if (result.reason === 'not-adjacent') {
        ctx.toast('只能滑到上下左右相邻的空格');
        shakeCell(to);
      } else if (result.reason === 'occupied') {
        ctx.toast('那里已经有神兽了，只能滑到相邻空格');
        shakeCell(to);
      } else if (result.reason === 'empty') {
        selected = null;
        state.selected = null;
        renderAll();
      }
      return false;
    }
    commitResult(result, 'slide', result.moved.to);
    return true;
  }

  function handleTap(index) {
    if (state.phase !== 'playing') return;
    hintMove = null;
    if (selected === null) {
      if (!state.cells[index]) return;
      selected = index;
      state.selected = index;
      ctx.playSfx('select');
      renderAll(index);
      return;
    }
    if (selected === index) {
      selected = null;
      state.selected = null;
      ctx.playSfx('click');
      renderAll(index);
      return;
    }
    if (!state.cells[index]) {
      if (arePrimalAdjacent(selected, index)) {
        attemptSlide(selected, index);
        return;
      }
      ctx.toast('只能滑到上下左右相邻的空格');
      shakeCell(index);
      return;
    }
    // 点到另一只神兽：切换选中（同阶相邻会自动合体，不需要手动配对）。
    selected = index;
    state.selected = index;
    ctx.playSfx('select');
    renderAll(index);
  }

  function handleSpawn() {
    if (state.phase !== 'playing') return;
    hintMove = null;
    const result = spawnPrimalWithUpgrades(state, Math.random);
    if (!result.ok) {
      if (result.reason === 'energy') ctx.toast('露珠还不够，等神兽们再产出一点');
      else if (result.reason === 'no-spawns') ctx.toast('本试炼的发现次数用完了，只能靠滑动合体了');
      else if (result.reason === 'full') ctx.toast('棋盘已经满了，没有空位可以发现了');
      else ctx.toast('现在还不能发现神兽');
      return;
    }
    commitResult(result, 'spawn', result.spawned[0]?.index ?? null);
  }

  function tick() {
    if (paused || state.phase !== 'playing') return;
    const now = performance.now();
    const dt = Math.min(0.5, (now - lastTick) / 1000);
    lastTick = now;
    state.energy = Math.min(99, state.energy + primalIncomeRate(state.cells, ctx.mode, state.incomeMul) * dt * qaGameSpeed);
    state.elapsed += dt;
    updateHud();
  }

  function highlightTargets(origin) {
    els.board.querySelectorAll('.primal-cell').forEach((el) => {
      const i = Number(el.dataset.index);
      if (state.cells[i]) return;
      const target = origin !== null && arePrimalAdjacent(origin, i);
      el.classList.toggle('is-target', target);
      el.classList.toggle('is-far', origin !== null && !target);
    });
  }

  function onPointerDown(event) {
    if (state.phase !== 'playing' || event.button !== 0) return;
    const cell = event.target.closest('.primal-cell');
    if (!cell) return;
    const from = Number(cell.dataset.index);
    if (!state.cells[from] && selected === null) {
      if (hintMove) {
        hintMove = null;
        renderAll();
      }
      return;
    }
    drag = {
      pointerId: event.pointerId,
      from,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      target: null,
    };
    cell.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 7 && !state.cells[drag.from]) {
      // 从空格起手却拖走了：视为取消，不要误触滑入。
      drag.moved = true;
      drag.emptyOrigin = true;
    }
    if (!drag.moved && state.cells[drag.from] && Math.hypot(dx, dy) > 7) {
      drag.moved = true;
      selected = drag.from;
      state.selected = drag.from;
      const source = els.board.querySelector(`[data-index="${drag.from}"]`);
      if (source) {
        ghost = source.cloneNode(true);
        ghost.classList.add('primal-ghost');
        ghost.classList.remove('is-selected', 'is-merged', 'is-spawned', 'is-shaking', 'is-goal', 'is-slid', 'is-dragging', 'is-max');
        ghost.removeAttribute('data-index');
        ghost.setAttribute('aria-hidden', 'true');
        document.body.appendChild(ghost);
        source.classList.add('is-dragging');
        source.classList.remove('is-selected');
      }
      highlightTargets(drag.from);
    }
    if (drag.moved && ghost) {
      event.preventDefault();
      ghost.style.left = `${event.clientX}px`;
      ghost.style.top = `${event.clientY}px`;
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const cell = under?.closest?.('.primal-cell');
      const index = cell && cell.dataset.index !== undefined ? Number(cell.dataset.index) : null;
      const valid = index !== null && index !== drag.from && !state.cells[index] && arePrimalAdjacent(drag.from, index);
      if (drag.target !== index) {
        els.board.querySelectorAll('.is-drop-hover').forEach((el) => el.classList.remove('is-drop-hover'));
        drag.target = index;
        if (valid) cell.classList.add('is-drop-hover');
      }
    }
  }

  function cleanupDrag() {
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
    els.board.querySelectorAll('.is-dragging, .is-drop-hover').forEach((el) => el.classList.remove('is-dragging', 'is-drop-hover'));
    drag = null;
  }

  function onPointerUp(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const current = drag;
    const wasMoved = current.moved;
    cleanupDrag();
    if (!wasMoved) {
      handleTap(current.from);
      return;
    }
    if (current.emptyOrigin) {
      renderAll(selected);
      return;
    }
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const cell = under?.closest?.('.primal-cell');
    const index = cell && cell.dataset.index !== undefined ? Number(cell.dataset.index) : null;
    if (index === current.from) {
      renderAll(current.from);
      return;
    }
    if (index !== null && !state.cells[index] && arePrimalAdjacent(current.from, index)) {
      attemptSlide(current.from, index);
      return;
    }
    if (index !== null) {
      if (state.cells[index]) ctx.toast('那里已经有神兽了，只能滑到相邻空格');
      else ctx.toast('只能滑到上下左右相邻的空格');
    } else ctx.toast('把神兽拖到上下左右相邻的空格才会滑动');
    renderAll(current.from);
    if (index !== null) shakeCell(index);
  }

  function onPointerCancel(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const origin = drag.moved ? drag.from : selected;
    cleanupDrag();
    renderAll(origin);
  }

  function onBoardClick(event) {
    if (event.detail !== 0) return;
    const cell = event.target.closest('.primal-cell');
    if (!cell) return;
    handleTap(Number(cell.dataset.index));
  }

  function onKeyDown(event) {
    if (state.phase === 'cleared') {
      const index = ['1', '2', '3'].indexOf(event.key);
      if (index < 0) return;
      const buttons = [...els.overlay.querySelectorAll('[data-upgrade]')];
      if (buttons[index]) {
        event.preventDefault();
        buttons[index].click();
      }
      return;
    }
    if (state.phase !== 'playing' || selected === null) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      selected = null;
      state.selected = null;
      renderAll();
      return;
    }
    const deltas = {
      ArrowUp: [-1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowDown: [1, 0],
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    const row = Math.floor(selected / PRIMAL_SIZE);
    const col = selected % PRIMAL_SIZE;
    const nextRow = row + delta[0];
    const nextCol = col + delta[1];
    if (nextRow < 0 || nextRow >= PRIMAL_SIZE || nextCol < 0 || nextCol >= PRIMAL_SIZE) return;
    const to = nextRow * PRIMAL_SIZE + nextCol;
    if (state.cells[to]) {
      ctx.toast('那里已经有神兽了，只能滑到相邻空格');
      shakeCell(to);
      return;
    }
    attemptSlide(selected, to);
  }

  els.spawn.addEventListener('click', handleSpawn);
  els.hintBtn.addEventListener('click', () => {
    if (state.phase !== 'playing' || paused) return;
    const move = findPrimalMergeMove(state.cells, { trial: state.trial });
    if (!move) {
      els.hint.textContent = '现在没有可合体的走法了：先重来本试炼，换个摆法。';
      return;
    }
    hintMove = { from: move.from, to: move.to };
    selected = null;
    state.selected = null;
    ctx.playSfx('sparkle');
    renderAll();
  });
  els.retry.addEventListener('click', retryTrial);
  els.board.addEventListener('pointerdown', onPointerDown);
  els.board.addEventListener('click', onBoardClick);
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);

  renderAll();
  evaluateTrialStart();
  timer = window.setInterval(tick, 250);

  const handle = {
    destroy() {
      window.clearInterval(timer);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
      clearScheduled();
      if (animTimeout) window.clearTimeout(animTimeout);
      if (comboTimeout) window.clearTimeout(comboTimeout);
      cleanupDrag();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      lastTick = performance.now();
    },
  };

  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => {
      const outcome =
        state.phase === 'playing'
          ? primalTrialOutcome(state.cells, state.trial, state.spawnsLeft)
          : state.phase;
      return {
        phase: state.phase,
        trialIndex: state.trialIndex,
        trial: state.trial,
        score: state.score,
        energy: state.energy,
        spawnsLeft: state.spawnsLeft,
        spawnsTotal: state.spawnsTotal,
        spawns: state.spawns,
        merges: state.merges,
        maxLevel: state.maxLevel,
        cells: state.cells.map((cell) => (cell ? { ...cell } : null)),
        upgrades: [...upgrades],
        upgradeCounts: { ...state.upgrades },
        paused,
        finished: state.phase === 'complete',
        selected,
        hintMove: hintMove ? { ...hintMove } : null,
        failReason,
        outcome,
        hasMerge: primalHasMerge(state.cells),
        hasMove: primalHasMove(state.cells),
        full: primalBoardFull(state.cells),
        stable: !primalHasMerge(state.cells),
      };
    };
    handle.debugSpawn = () => {
      handleSpawn();
      return state.phase;
    };
    handle.debugSlide = (from, to) => {
      const ok = attemptSlide(Number(from), Number(to));
      return { ok, phase: state.phase };
    };
    handle.debugHint = () => findPrimalMergeMove(state.cells, { trial: state.trial });
    handle.debugSetBoard = (levels, options = {}) => {
      if (!Array.isArray(levels)) return null;
      clearScheduled();
      resetTransient();
      const cells = Array(PRIMAL_SIZE * PRIMAL_SIZE).fill(null);
      let nextId = state.nextId;
      for (let i = 0; i < cells.length; i += 1) {
        const level = Number(levels[i]);
        if (Number.isInteger(level) && level >= 1 && level <= PRIMAL_CREATURES.length) {
          cells[i] = { level, id: nextId++ };
        }
      }
      state.cells = cells;
      state.nextId = nextId;
      state.maxLevel = cells.reduce((best, cell) => Math.max(best, cell ? cell.level : 1), 1);
      if (Number.isFinite(options.spawnsLeft)) state.spawnsLeft = Math.max(0, Math.floor(options.spawnsLeft));
      if (Number.isFinite(options.energy)) state.energy = Math.max(0, options.energy);
      state.phase = 'playing';
      els.overlay.innerHTML = '';
      const met = primalTrialMet(state.cells, state.trial);
      const failed = met ? null : primalFailReason(state.cells, state.spawnsLeft);
      if (met) {
        state.phase = 'clearing';
      } else if (failed) {
        state.phase = 'failed';
        failReason = failed;
      }
      renderAll();
      if (met) schedule(handleTrialClear, 420);
      else if (failed) schedule(handleTrialFail, 420);
      return handle.debug();
    };
    handle.debugMergeAll = () => {
      if (state.phase !== 'playing') return state.phase;
      // 1) 先把棋盘上已经相邻的同阶神兽自动结算掉（例如 debugSetBoard 摆出来的局面）
      const pending = resolvePrimalMerges(state.cells);
      if (pending.merges > 0) {
        commitResult(
          {
            cells: pending.cells,
            events: pending.events,
            gained: pending.gained,
            merges: pending.merges,
            waves: pending.waves,
            maxLevel: pending.cells.reduce((best, cell) => Math.max(best, cell ? cell.level : 1), 1),
            energy: Math.min(99, state.energy + (state.mergeBonus || 0) * pending.merges),
            codexLevels: [
              ...new Set([
                ...pending.cells.filter(Boolean).map((cell) => cell.level),
                ...pending.events.map((event) => event.level),
              ]),
            ],
          },
          'merge',
          null,
        );
      }
      // 2) 然后只用合法的「滑到相邻空格」自动走合体步，直到没有一步能合体为止
      let guard = 0;
      while (state.phase === 'playing' && guard < 120) {
        guard += 1;
        const move = findPrimalMergeMove(state.cells, { trial: state.trial });
        if (!move) break;
        const result = slidePrimalCreature(state, move.from, move.to);
        if (!result.ok) break;
        commitResult(result, 'slide', result.moved.to);
      }
      return state.phase;
    };
    handle.debugSkipToTrial = (index) => {
      clearScheduled();
      resetTransient();
      const nextIndex = Math.max(0, Math.min(PRIMAL_TRIAL_TOTAL - 1, Math.floor(Number(index) || 0)));
      state = createPrimalTrialState(ctx.mode, nextIndex, upgrades, Math.random);
      els.overlay.innerHTML = '';
      renderAll();
      evaluateTrialStart();
      return state.trial;
    };
  }

  return handle;
}
