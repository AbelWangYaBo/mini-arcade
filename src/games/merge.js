import {
  PRIMAL_CREATURES,
  PRIMAL_MODES,
  PRIMAL_SIZE,
  PRIMAL_TRIAL_TOTAL,
  PRIMAL_UPGRADES,
  createPrimalTrialState,
  findPrimalMergeMove,
  formatPrimalTime,
  getPrimalCreature,
  getPrimalTrial,
  getPrimalUpgradeChoices,
  primalBoardFull,
  primalCanMerge,
  primalClearBonus,
  primalFailReason,
  primalGoalGuide,
  primalHasMergePair,
  primalIncomeRate,
  primalIsStable,
  primalMergePair,
  primalOfflineBonus,
  primalTrialMet,
  primalTrialOutcome,
  primalTrialProgress,
  spawnPrimalWithUpgrades,
} from '../logic/merge.js';
import { icon } from '../lib/icons.js';
import { getQaGameSpeed } from '../lib/qa.js';
import { formatScore } from '../lib/utils.js';
import { getItem, setItem } from '../lib/storage.js';

const CODEX_KEY = 'arcade-merge-codex';
const LEGACY_CODEX_KEY = 'arcade-primal-codex';
const LAST_SEEN_KEY = 'arcade-merge-last-seen';
const LEGACY_LAST_SEEN_KEY = 'arcade-primal-last-seen';

function loadCodex() {
  try {
    const parsed = JSON.parse(getItem(CODEX_KEY) || getItem(LEGACY_CODEX_KEY) || '[]');
    if (Array.isArray(parsed)) {
      return parsed.filter((level) => Number.isInteger(level) && level >= 1 && level <= PRIMAL_CREATURES.length);
    }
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

function creatureArt(level) {
  return `<img class="creature-art" src="assets/merge/creatures/creature-${level}.webp" alt="" width="256" height="256" loading="lazy" decoding="async" draggable="false" />`;
}

function creatureName(level) {
  return getPrimalCreature(level).name;
}

function rowLabel(index) {
  return `第 ${Math.floor(index / PRIMAL_SIZE) + 1} 行第 ${(index % PRIMAL_SIZE) + 1} 列`;
}

const PRIMAL_TIPS = [
  '把一只神兽拖到另一只同阶神兽上合体；也可以先点一只，再点另一只同阶。',
  '合体后神兽升一阶，并空出一格；两只不同阶的神兽不能合体。',
  '每只神兽自动产出露珠；点「发现神兽」消耗露珠和 1 次发现配额，在任意空格召唤本关初始神兽。',
  '棋盘被填满又没有两只同阶可合体，或发现次数用完且没有同阶可合，本试炼失败。',
  '通关后三选一祝福会永久保留；每 10 试炼是 Boss「星海王座」：同时拥有 2 只太空殖民者，过关额外 +300 分。',
];

function hintFor(state, cfg, selected) {
  if (state.phase !== 'playing') return '';
  const trial = state.trial;
  if (primalTrialMet(state.cells, trial)) return '试炼目标达成！';

  if (selected !== null && state.cells[selected]) {
    const level = state.cells[selected].level;
    const name = creatureName(level);
    if (level >= PRIMAL_CREATURES.length) return `已选中${name}：它已经是最终形态，不能再合体了。`;
    const partner = state.cells.some((cell, index) => index !== selected && cell && cell.level === level);
    if (partner) return `已选中${name}：点另一只同阶${name}，或把它拖过去合体。`;
    return `已选中${name}：场上暂时没有另一只同阶${name}，先点「发现神兽」补一只，或点空白处取消选中。`;
  }

  const move = findPrimalMergeMove(state.cells, { trial });
  if (move && move.meetsGoal) {
    return `把${rowLabel(move.from)}的${creatureName(move.level)}拖到${rowLabel(move.to)}的${creatureName(move.level)}上，就能达成试炼目标！`;
  }
  if (trial.goalCount > 1 && primalTrialProgress(state.cells, trial) === trial.goalCount - 1) {
    const name = creatureName(trial.goalLevel);
    return `目标需要同时拥有 ${trial.goalCount} 只${name}：两只${name}别合在一起，再合一只出来。`;
  }
  if (move) {
    return `把${rowLabel(move.from)}的${creatureName(move.level)}拖到${rowLabel(move.to)}的${creatureName(move.level)}上，就能合体成${creatureName(move.level + 1)}。`;
  }
  if (primalBoardFull(state.cells)) return '棋盘满了，又没有两只同阶可以合体了……';
  if (state.spawnsLeft > 0 && state.energy >= state.spawnCost) {
    return '暂时没有可合体的同阶对：点「发现神兽」补一只，或等露珠再涨一点。';
  }
  if (state.spawnsLeft > 0) return '露珠还不够发现神兽，先等它涨一点；同阶神兽也可以先合体。';
  return '发现次数用完了：只能把同阶神兽合体，继续冲目标。';
}

function template() {
  return `
    <div class="primal-game primal-game--v2">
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
                  <strong>拖拽同阶<span class="primal-rule__sep"> · </span>合体进化</strong>
                  <small>把一只神兽拖到另一只同阶神兽上，合成下一阶；也可以先点一只再点另一只同阶。</small>
                </div>
              </div>
              <div class="primal-rule">
                <span class="primal-rule__no" aria-hidden="true">2</span>
                <div class="primal-rule__copy">
                  <strong>自动产出<span class="primal-rule__sep"> · </span>发现神兽</strong>
                  <small>每只神兽自动产出露珠；点「发现神兽」在任意空格召唤本关初始神兽。</small>
                </div>
              </div>
              <div class="primal-rule">
                <span class="primal-rule__no" aria-hidden="true">3</span>
                <div class="primal-rule__copy">
                  <strong>棋盘填满<span class="primal-rule__sep"> · </span>试炼失败</strong>
                  <small>棋盘满了又没有两只同阶可合体，或发现次数用完且没有同阶可合，本试炼失败。</small>
                </div>
              </div>
            </div>
            <div class="primal-board-wrap" id="primal-board-wrap">
              <div class="primal-board" id="primal-board" role="group" aria-label="微尘合体试炼棋盘"></div>
              <div class="primal-combo" id="primal-combo" aria-hidden="true"></div>
            </div>
            <p class="primal-hint" id="primal-hint" aria-live="polite"></p>
            <div id="primal-overlay"></div>
          </section>
          <div class="primal-actions">
            <button class="btn btn--ghost" id="primal-hint-btn" type="button">${icon('sparkles', 16)} 提示一步</button>
            <button class="btn btn--ghost" id="primal-retry-trial" type="button">${icon('restart', 16)} 重来本试炼</button>
            <p>把<strong>同阶神兽拖到一起</strong>合体进化；不同阶不能合体。每只神兽自动产出露珠，用来「发现神兽」。棋盘被填满又没有同阶可合体，本试炼就失败。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 当前试炼</p>
            <div class="primal-target" id="primal-trial-card"></div>
            <div class="primal-trial-progress" aria-hidden="true"><i id="primal-trial-progress"></i></div>
            <div class="primal-trial-stats">
              <span>最高神兽 <strong id="primal-highest">—</strong></span>
              <span>剩余空格 <strong id="primal-empty-slots">13</strong></span>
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
  let lastMerged = null;
  let lastSpawned = new Set();
  let failReason = null;
  let animTimeout = null;
  let comboTimeout = null;
  let lastTick = performance.now();
  let timer = null;
  let seenTimer = null;
  let offlineBonus = 0;
  const timers = new Set();
  const seen = new Set(loadCodex());
  seen.add(1);
  saveCodex(seen);

  // 离线收益：离开期间神兽们继续攒露珠（5 分钟起，每 5 分钟 +2，封顶 40）。
  const lastSeenAt = Number(getItem(LAST_SEEN_KEY));
  if (Number.isFinite(lastSeenAt) && lastSeenAt > 0) {
    offlineBonus = primalOfflineBonus(Date.now() - lastSeenAt);
    if (offlineBonus > 0) state.energy = Math.min(99, state.energy + offlineBonus);
  }
  const markSeen = () => {
    try {
      setItem(LAST_SEEN_KEY, String(Date.now()));
    } catch {
      // Storage is optional.
    }
  };
  markSeen();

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
    emptySlots: root.querySelector('#primal-empty-slots'),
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
    lastMerged = null;
    lastSpawned = new Set();
    failReason = null;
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
    if (!cell) return `第 ${row} 行第 ${col} 列，空位`;
    const base = `第 ${row} 行第 ${col} 列，${cell.level} 阶${creatureName(cell.level)}`;
    if (selected === index) return `${base}，已选中；点另一只同阶神兽或把它拖过去合体`;
    if (hintMove?.from === index) return `${base}，提示：把它拖到另一只同阶神兽上`;
    if (hintMove?.to === index) return `${base}，提示：拖到这里合体`;
    return base;
  }

  function renderBoard(focusIndex = null) {
    const origin = selected;
    const originCell = origin !== null ? state.cells[origin] : null;
    els.board.innerHTML = state.cells
      .map((cell, index) => {
        if (!cell) {
          const classes = ['primal-cell', 'is-empty'];
          if (hintMove?.from === index || hintMove?.to === index) classes.push('is-hint-from');
          return `
            <button class="${classes.join(' ')}" data-index="${index}" type="button" aria-label="${cellLabel(index)}">
              <span class="primal-cell__plus" aria-hidden="true">${icon('plus', 22)}</span>
            </button>
          `;
        }
        const goalMatch =
          state.trial.goalCount > 1
            ? cell.level === state.trial.goalLevel
            : cell.level >= state.trial.goalLevel;
        const mergeTarget = Boolean(
          originCell &&
            origin !== index &&
            originCell.level === cell.level &&
            originCell.level < PRIMAL_CREATURES.length,
        );
        const classes = ['primal-cell'];
        if (goalMatch) classes.push('is-goal');
        if (cell.level >= PRIMAL_CREATURES.length) classes.push('is-max');
        if (selected === index) classes.push('is-selected');
        if (mergeTarget) classes.push('is-merge-preview');
        if (hintMove?.from === index) classes.push('is-hint-from');
        if (hintMove?.to === index) classes.push('is-hint-to');
        if (lastMerged === index) classes.push('is-merged');
        if (lastSpawned.has(index)) classes.push('is-spawned');
        return `
          <button class="${classes.join(' ')}" data-index="${index}" type="button" aria-label="${cellLabel(index)}" aria-pressed="${selected === index}">
            <span class="primal-cell__badge">Lv.${cell.level}</span>
            <span class="primal-cell__art">${creatureArt(cell.level)}</span>
            <span class="primal-cell__name">${creatureName(cell.level)}</span>
            ${selected === index ? '<span class="primal-cell__selected-tag">已选中</span>' : ''}
            ${mergeTarget ? '<span class="primal-cell__merge-tag">可合体</span>' : ''}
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
    els.emptySlots.textContent = String(state.cells.filter((cell) => !cell).length);
    const gapNote = guide.met
      ? '已达成'
      : trial.goalCount > 1
        ? `还差 ${guide.remaining} 只${creatureName(trial.goalLevel)}`
        : `最高 Lv.${guide.highestLevel}${guide.highestLevel ? ` ${creatureName(guide.highestLevel)}` : ''}，还差 ${guide.gapLevels} 阶`;
    const multiNote =
      !guide.met && trial.goalCount > 1
        ? ` · 两只${creatureName(trial.goalLevel)}别合在一起，否则会少一只`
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
    else if (state.spawnsLeft <= 0) els.spawnNote.textContent = '发现次数已用完：只能把同阶神兽合体';
    else if (primalBoardFull(state.cells)) els.spawnNote.textContent = '棋盘已满，没有空位可以发现了';
    else {
      els.spawnNote.textContent = `随机落在任意空位 · 召唤 Lv.${state.spawnLevel} ${creatureName(state.spawnLevel)}`;
    }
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
    els.spawnCost.textContent = state.spawnsLeft <= 0 ? '次数已用完' : `${state.spawnCost} 露珠`;
    const full = primalBoardFull(state.cells);
    const disabled = state.phase !== 'playing' || state.spawnsLeft <= 0 || state.energy < state.spawnCost || full;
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
      lastMerged = null;
      lastSpawned = new Set();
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
          <h2 id="primal-result-title">星海之约，达成！</h2>
          <p class="result-card__desc">999 道试炼全部通过。从一只微尘菌开始，你把整条进化链走到了星海。</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(state.score)}</strong><span>总得分</span></div>
            <div class="result-card__stat"><strong>${formatPrimalTime(state.elapsed)}</strong><span>用时</span></div>
            <div class="result-card__stat"><strong>${state.merges}</strong><span>本试炼合体</span></div>
            <div class="result-card__stat"><strong>${seen.size} / ${PRIMAL_CREATURES.length}</strong><span>已点亮图鉴</span></div>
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
    const title = full ? '棋盘被填满了' : '没有可合体的同阶了';
    const desc = full
      ? `棋盘已经填满，也没有两只同阶神兽可以合体了。${state.trial.desc}还没完成——重来本试炼，留一点空格，早点把同阶神兽合起来。`
      : `发现次数用完了，棋盘上也没有两只同阶神兽可以合体了。${state.trial.desc}还没完成——重来本试炼，别把同阶神兽都合散，留好可合体的同阶对。`;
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
          <p class="primal-fail-rule">记住：拖两只同阶神兽合体；棋盘填满又没有同阶可合，或发现次数用完且没有同阶可合，本试炼就失败。</p>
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
          <p class="result-card__desc">${state.trial.name} · 过关奖励 +${bonus} 分<br />选一份进化祝福，带进下一关。<br /><small>下一试炼${nextTrial.boss ? '（BOSS 星海王座）' : ''}：发现配额 ${nextTrial.spawns} 次，初始神兽 Lv.${nextTrial.spawnLevel} ${creatureName(nextTrial.spawnLevel)}；露珠回到本关初始值；已选祝福保留。</small></p>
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

    lastMerged = kind === 'merge' ? result.to : null;
    lastSpawned = new Set();
    if (kind === 'spawn') {
      for (const item of result.spawned || []) {
        const current = state.cells[item.index];
        if (current && current.id === item.id) lastSpawned.add(item.index);
      }
    }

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
    if (kind === 'merge') {
      const hitGoal = result.mergedLevel >= state.trial.goalLevel;
      ctx.playSfx(hitGoal ? 'sparkle' : 'merge');
      spawnFloat(result.to, `+${result.gained}`, 'primal-float', 40);
      showCombo(`合体进化！${creatureName(result.mergedLevel - 1)} → ${creatureName(result.mergedLevel)}`);
    } else if (kind === 'spawn') {
      ctx.playSfx(result.extra ? 'sparkle' : 'select');
      if (result.extra) {
        const extra = result.spawned?.[1];
        ctx.toast(`双生孢子：额外出现了一只${creatureName(extra ? extra.level : state.spawnLevel)}`);
      }
    }
  }

  function attemptMerge(from, to) {
    if (state.phase !== 'playing') return false;
    const result = primalMergePair(state, from, to);
    if (!result.ok) {
      if (result.reason === 'level') {
        ctx.toast('要两只同阶神兽才能合体');
        shakeCell(to);
      } else if (result.reason === 'max') {
        ctx.toast(`${creatureName(PRIMAL_CREATURES.length)}已经是最终形态，不能再合体了`);
        shakeCell(to);
      } else if (result.reason === 'empty') {
        selected = null;
        state.selected = null;
        renderAll();
      }
      return false;
    }
    commitResult(result, 'merge', result.to);
    return true;
  }

  function handleTap(index) {
    if (state.phase !== 'playing') return;
    hintMove = null;
    if (selected === null) {
      if (!state.cells[index]) {
        renderAll();
        return;
      }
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
    const from = selected;
    if (!state.cells[index]) {
      selected = null;
      state.selected = null;
      ctx.playSfx('click');
      renderAll(index);
      return;
    }
    if (primalCanMerge(state.cells, from, index)) {
      attemptMerge(from, index);
      return;
    }
    const a = state.cells[from];
    const b = state.cells[index];
    if (a.level === b.level && a.level >= PRIMAL_CREATURES.length) {
      ctx.toast(`${creatureName(PRIMAL_CREATURES.length)}已经是最终形态，不能再合体了`);
      shakeCell(index);
      return;
    }
    // 点到不同阶的神兽：切换选中，方便继续找它的同阶伙伴。
    ctx.toast('要两只同阶神兽才能合体');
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
      if (result.reason === 'energy') ctx.toast(`露珠还不够（需要 ${state.spawnCost}），等神兽们再产出一点`);
      else if (result.reason === 'no-spawns') ctx.toast('本试炼的发现次数用完了，只能靠合体继续了');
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
    state.energy = Math.min(
      99,
      state.energy + primalIncomeRate(state.cells, ctx.mode, state.incomeMul) * dt * qaGameSpeed,
    );
    state.elapsed += dt;
    updateHud();
  }

  function highlightTargets(origin) {
    const originCell = state.cells[origin];
    els.board.querySelectorAll('.primal-cell').forEach((el) => {
      const i = Number(el.dataset.index);
      const cell = state.cells[i];
      const target = Boolean(
        originCell &&
          cell &&
          i !== origin &&
          cell.level === originCell.level &&
          originCell.level < PRIMAL_CREATURES.length,
      );
      el.classList.toggle('is-merge-preview', target);
      el.classList.toggle('is-drop-hover', false);
    });
  }

  function onPointerDown(event) {
    if (state.phase !== 'playing' || event.button !== 0) return;
    const cell = event.target.closest('.primal-cell');
    if (!cell) return;
    event.preventDefault();
    const from = Number(cell.dataset.index);
    drag = {
      pointerId: event.pointerId,
      from,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      target: null,
      emptyOrigin: !state.cells[from],
    };
    cell.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 7) {
      if (drag.emptyOrigin) {
        drag.moved = true;
        return;
      }
      drag.moved = true;
      selected = drag.from;
      state.selected = drag.from;
      const source = els.board.querySelector(`[data-index="${drag.from}"]`);
      if (source) {
        ghost = source.cloneNode(true);
        ghost.classList.add('primal-ghost');
        ghost.classList.remove(
          'is-selected',
          'is-merged',
          'is-spawned',
          'is-shaking',
          'is-goal',
          'is-dragging',
          'is-max',
          'is-merge-preview',
        );
        ghost.removeAttribute('data-index');
        ghost.setAttribute('aria-hidden', 'true');
        document.body.appendChild(ghost);
        source.classList.add('is-dragging');
        source.classList.remove('is-selected');
      }
      highlightTargets(drag.from);
    }
    if (drag.moved && !drag.emptyOrigin && ghost) {
      event.preventDefault();
      ghost.style.left = `${event.clientX}px`;
      ghost.style.top = `${event.clientY}px`;
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const cell = under?.closest?.('.primal-cell');
      const index = cell && cell.dataset.index !== undefined ? Number(cell.dataset.index) : null;
      const valid = index !== null && primalCanMerge(state.cells, drag.from, index);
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
    const emptyOrigin = current.emptyOrigin;
    cleanupDrag();
    if (!wasMoved) {
      handleTap(current.from);
      return;
    }
    if (emptyOrigin) {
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
    if (index !== null && primalCanMerge(state.cells, current.from, index)) {
      attemptMerge(current.from, index);
      return;
    }
    if (index !== null) {
      const target = state.cells[index];
      const source = state.cells[current.from];
      if (target && source && target.level !== source.level) {
        ctx.toast('要两只同阶神兽才能合体');
        shakeCell(index);
      } else if (target && source && source.level >= PRIMAL_CREATURES.length) {
        ctx.toast(`${creatureName(PRIMAL_CREATURES.length)}已经是最终形态，不能再合体了`);
        shakeCell(index);
      } else if (!target) {
        ctx.toast('把神兽拖到另一只同阶神兽上才会合体');
      }
    } else {
      ctx.toast('把神兽拖到另一只同阶神兽上才会合体');
    }
    renderAll(current.from);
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
    if (primalCanMerge(state.cells, selected, to)) {
      attemptMerge(selected, to);
      return;
    }
    if (state.cells[to]) {
      selected = to;
      state.selected = to;
      ctx.playSfx('select');
      renderAll(to);
    }
  }

  function onVisibilityChange() {
    if (document.hidden) markSeen();
  }

  els.spawn.addEventListener('click', handleSpawn);
  els.hintBtn.addEventListener('click', () => {
    if (state.phase !== 'playing' || paused) return;
    const move = findPrimalMergeMove(state.cells, { trial: state.trial });
    if (!move) {
      els.hint.textContent = '现在没有可合体的同阶对了：点「发现神兽」补一只，或重来本试炼。';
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
  document.addEventListener('visibilitychange', onVisibilityChange);

  renderAll();
  evaluateTrialStart();
  if (offlineBonus > 0) {
    schedule(() => ctx.toast(`离线期间神兽们攒了 ${offlineBonus} 露珠`), 450);
  }
  timer = window.setInterval(tick, 250);
  seenTimer = window.setInterval(markSeen, 30000);

  const handle = {
    destroy() {
      window.clearInterval(timer);
      window.clearInterval(seenTimer);
      markSeen();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearScheduled();
      if (animTimeout) window.clearTimeout(animTimeout);
      if (comboTimeout) window.clearTimeout(comboTimeout);
      cleanupDrag();
    },
    pause() {
      paused = true;
      markSeen();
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
        spawnLevel: state.spawnLevel,
        spawnCost: state.spawnCost,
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
        hasMerge: primalHasMergePair(state.cells),
        full: primalBoardFull(state.cells),
        stable: primalIsStable(state.cells),
        offlineBonus,
      };
    };
    handle.debugSpawn = () => {
      handleSpawn();
      return state.phase;
    };
    handle.debugMerge = (from, to) => {
      const ok = attemptMerge(Number(from), Number(to));
      return { ok, phase: state.phase };
    };
    handle.debugHint = () => findPrimalMergeMove(state.cells, { trial: state.trial });
    handle.debugSetEnergy = (value) => {
      state.energy = Math.max(0, Math.min(99, Number(value) || 0));
      updateHud();
      return state.energy;
    };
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
      if (Number.isFinite(options.energy)) state.energy = Math.max(0, Math.min(99, Math.floor(options.energy)));
      state.phase = 'playing';
      els.overlay.innerHTML = '';
      renderAll();
      evaluateTrialStart();
      return handle.debug();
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
