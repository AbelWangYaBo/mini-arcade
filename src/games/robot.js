import {
  ROBOT_COLS,
  ROBOT_DIFFICULTIES,
  ROBOT_DIFFICULTY_ORDER,
  ROBOT_FAULT_EVERY,
  ROBOT_FAULT_PLIES,
  ROBOT_MAX_ROUNDS,
  ROBOT_PLAYER,
  ROBOT_BOT,
  ROBOT_ROWS,
  applyRobotDifficulty,
  canRobotDrop,
  chooseRobotMove,
  createRobotRound,
  dropRobotDisc,
  legalRobotColumns,
  robotDropRow,
  robotNextFaultIn,
  robotPlayerDrops,
  robotRoundReward,
  suggestRobotPlayerMove,
} from '../logic/robot.js';
import { icon } from '../lib/icons.js';
import { getQaGameSpeed } from '../lib/qa.js';
import { formatScore } from '../lib/utils.js';

const BOLT_EMBLEM = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13.2 2.2 4.8 13.1h5.8l-.9 8.7 8.6-11.3h-6l.9-8.3Z" fill="currentColor"/></svg>`;

const GEAR_EMBLEM = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="currentColor"><path fill-rule="evenodd" d="M12 4.4a7.6 7.6 0 1 0 0 15.2 7.6 7.6 0 0 0 0-15.2Zm0 4.2a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8Z"/><rect x="10.7" y="1" width="2.6" height="4.3" rx="1"/><rect x="10.7" y="18.7" width="2.6" height="4.3" rx="1"/><rect x="1" y="10.7" width="4.3" height="2.6" rx="1"/><rect x="18.7" y="10.7" width="4.3" height="2.6" rx="1"/><rect x="10.7" y="1" width="2.6" height="4.3" rx="1" transform="rotate(45 12 12)"/><rect x="10.7" y="18.7" width="2.6" height="4.3" rx="1" transform="rotate(45 12 12)"/><rect x="1" y="10.7" width="4.3" height="2.6" rx="1" transform="rotate(45 12 12)"/><rect x="18.7" y="10.7" width="4.3" height="2.6" rx="1" transform="rotate(45 12 12)"/></g></svg>`;

/** 三只机器人头像：圆滚滚的小机灵、方头方脑的稳当当、独眼深算的天算。 */
function robotFaceMarkup(kind) {
  if (kind === 'easy') {
    return `<svg class="robot-face robot-face--easy" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M32 14V7" stroke="#b87828" stroke-width="3" stroke-linecap="round"/>
      <circle cx="32" cy="6" r="3.4" fill="#ffe08a"/>
      <rect x="4" y="28" width="6" height="13" rx="3" fill="#b87828"/>
      <rect x="54" y="28" width="6" height="13" rx="3" fill="#b87828"/>
      <rect x="9" y="13" width="46" height="41" rx="16" fill="#f5b44e"/>
      <rect x="9" y="13" width="46" height="41" rx="16" fill="none" stroke="#8c5212" stroke-width="2" opacity=".55"/>
      <rect x="15" y="21" width="34" height="23" rx="11.5" fill="#1b2834"/>
      <circle cx="24" cy="32.5" r="5.4" fill="#fff7e2"/>
      <circle cx="40" cy="32.5" r="5.4" fill="#fff7e2"/>
      <circle cx="25.3" cy="33.6" r="2.5" fill="#1b2834"/>
      <circle cx="41.3" cy="33.6" r="2.5" fill="#1b2834"/>
      <circle cx="26.3" cy="32.3" r=".9" fill="#fff"/>
      <circle cx="42.3" cy="32.3" r=".9" fill="#fff"/>
      <path d="M26 46.5c3.2 3 8.8 3 12 0" fill="none" stroke="#7c4a12" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="14.5" cy="46" r="2" fill="#ffe2a2"/>
      <circle cx="49.5" cy="46" r="2" fill="#ffe2a2"/>
    </svg>`;
  }
  if (kind === 'hard') {
    return `<svg class="robot-face robot-face--hard" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M32 3 38 12H26Z" fill="#ff8f7a"/>
      <path d="M18 12 10 5M46 12l8-7" stroke="#c95a48" stroke-width="3" stroke-linecap="round"/>
      <path d="M12 20 32 12l20 8 5 12-8 18-17 8-17-8-8-18Z" fill="#4a3a63"/>
      <path d="M12 20 32 12l20 8 5 12-8 18-17 8-17-8-8-18Z" fill="none" stroke="#1e1630" stroke-width="2" opacity=".7"/>
      <rect x="15" y="25" width="34" height="14" rx="7" fill="#120e20"/>
      <circle cx="32" cy="32" r="5" fill="#ff8f7a"/>
      <circle cx="32" cy="32" r="2" fill="#fff1ed"/>
      <path d="M22 46h20M25 50h14" stroke="#c9b6f2" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
      <circle cx="16" cy="44" r="1.8" fill="#c9b6f2" opacity=".7"/>
      <circle cx="48" cy="44" r="1.8" fill="#c9b6f2" opacity=".7"/>
    </svg>`;
  }
  return `<svg class="robot-face robot-face--medium" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect x="22" y="6" width="20" height="9" rx="4" fill="#2f8f9e"/>
    <rect x="27" y="9" width="10" height="3" rx="1.5" fill="#b8fbff" opacity=".8"/>
    <rect x="5" y="26" width="7" height="15" rx="3" fill="#2b7d8a"/>
    <rect x="52" y="26" width="7" height="15" rx="3" fill="#2b7d8a"/>
    <rect x="10" y="13" width="44" height="42" rx="11" fill="#8fd3e6"/>
    <rect x="10" y="13" width="44" height="42" rx="11" fill="none" stroke="#1d5a68" stroke-width="2" opacity=".6"/>
    <rect x="15" y="22" width="34" height="17" rx="8.5" fill="#10212e"/>
    <circle cx="24" cy="30.5" r="4.6" fill="#aef6ff"/>
    <circle cx="40" cy="30.5" r="4.6" fill="#aef6ff"/>
    <circle cx="24" cy="30.5" r="1.9" fill="#10212e"/>
    <circle cx="40" cy="30.5" r="1.9" fill="#10212e"/>
    <rect x="24" y="44" width="16" height="4" rx="2" fill="#1d5a68"/>
    <circle cx="15.5" cy="48" r="2.2" fill="#c9f3fb"/>
    <circle cx="48.5" cy="48" r="2.2" fill="#c9f3fb"/>
    <circle cx="15.5" cy="19" r="2.2" fill="#c9f3fb"/>
    <circle cx="48.5" cy="19" r="2.2" fill="#c9f3fb"/>
  </svg>`;
}

function template(defaultDifficulty, hintEnabled) {
  const diffButtons = ROBOT_DIFFICULTY_ORDER.map((id) => {
    const info = ROBOT_DIFFICULTIES[id];
    return `
      <button class="robot-diff" type="button" data-difficulty="${id}" aria-pressed="false" style="--diff-accent:${info.accent}">
        <span class="robot-diff__face" aria-hidden="true">${robotFaceMarkup(id)}</span>
        <span class="robot-diff__copy">
          <strong>${info.name}</strong>
          <small><span class="robot-diff__tag">${info.tag} · </span>×${info.multiplier}</small>
        </span>
      </button>`;
  }).join('');

  const initial = ROBOT_DIFFICULTIES[defaultDifficulty];
  return `
    <div class="robot-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap robot-stage" id="robot-stage" aria-label="机器人棋阵">
            <div class="robot-stage__mesh" aria-hidden="true"></div>
            <div class="stage-bar robot-hud">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('bolt', 15)} 得分 <strong id="robot-score">0</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 第 <strong id="robot-round">1</strong><span class="robot-hud__total">/ ${ROBOT_MAX_ROUNDS} 阵</span></span>
                <span class="hud-pill" id="robot-mult-pill">${icon('target', 15)} 本阵倍率 <strong id="robot-mult">×${initial.multiplier}</strong></span>
                <span class="robot-best" id="robot-best">${icon('trophy', 14)} 最佳 0</span>
              </div>
            </div>

            <div class="robot-difficulty" role="group" aria-label="选择机器人难度">
              ${diffButtons}
            </div>

            <div class="robot-console" id="robot-console" data-mood="idle">
              <div class="robot-console__top">
                <span class="robot-avatar" id="robot-avatar" aria-hidden="true">${robotFaceMarkup(defaultDifficulty)}</span>
                <div class="robot-say">
                  <span class="robot-say__name" id="robot-name">${initial.name}</span>
                  <span class="robot-say__status" id="robot-status" role="status" aria-live="polite">轮到你落子</span>
                </div>
                <span class="robot-turn" id="robot-turn" data-turn="player"><i aria-hidden="true"></i><span id="robot-turn-text">你的回合</span></span>
              </div>

              <div class="robot-alert" id="robot-alert" aria-live="off" aria-atomic="true"></div>

              <div class="robot-board-frame">
                <div class="robot-preview" id="robot-preview" aria-hidden="true"></div>
                <div class="robot-board" id="robot-board" role="group" aria-label="四子棋棋盘：7 列 6 行，你先手"></div>
              </div>

              <div class="robot-legend" aria-hidden="true">
                <span class="robot-legend__item"><i class="robot-legend__disc robot-legend__disc--player"></i>你的棋子</span>
                <span class="robot-legend__item"><i class="robot-legend__disc robot-legend__disc--robot"></i><span><span id="robot-legend-name">${initial.name}</span>的棋子</span></span>
                <span class="robot-legend__item"><i class="robot-legend__hazard"></i>过载列</span>
              </div>
            </div>

            <div class="robot-controls">
              <p class="robot-hint" id="robot-hint">点一列落子，或按数字键 1–7。</p>
              <div class="robot-actions">
                <button class="robot-btn robot-btn--hint" id="robot-hint-btn" type="button" ${hintEnabled ? '' : 'hidden'}>${icon('sparkles', 15)} 军师提示</button>
                <button class="robot-btn" id="robot-restart" type="button">${icon('restart', 15)} 重新开始</button>
              </div>
            </div>

            <div id="robot-overlay"></div>
          </section>
        </div>

        <aside class="play-side robot-side">
          <section class="panel robot-panel robot-panel--profile">
            <p class="panel__eyebrow">${icon('target', 15)} 当前对手</p>
            <div class="robot-profile">
              <span class="robot-profile__face" id="robot-profile-face" aria-hidden="true">${robotFaceMarkup(defaultDifficulty)}</span>
              <div class="robot-profile__copy">
                <h3 class="robot-profile__name" id="robot-profile-name">${initial.name}</h3>
                <p class="robot-profile__short" id="robot-profile-short">${initial.short}</p>
              </div>
            </div>
            <p class="robot-profile__desc" id="robot-profile-desc">${initial.description}</p>
            <div class="robot-profile__meta">
              <span>难度倍率 <b id="robot-profile-mult">×${initial.multiplier}</b></span>
              <span>军师提示 <b>${hintEnabled ? '已开启' : '未开启'}</b></span>
              <span>棋盘 <b>7 × 6</b></span>
            </div>
          </section>

          <section class="panel robot-panel">
            <p class="panel__eyebrow">${icon('help', 15)} 怎么玩</p>
            <ol class="robot-steps">
              <li><span>01</span><p>你先手。点一列（或按数字键 1–7）落子，棋子会落到该列最下面的空位。</p></li>
              <li><span>02</span><p>横、竖、斜任意方向先连成 4 枚自己的棋子，就拿下这一阵。</p></li>
              <li><span>03</span><p>每落 4 手，系统会随机让一列<b>过载 2 手</b>：双方都不能往那一列落子，倒计时结束自动恢复。</p></li>
              <li><span>04</span><p>赢下就进入下一阵；输棋或平局，本局结束。连过 ${ROBOT_MAX_ROUNDS} 阵即通关。</p></li>
            </ol>
            <p class="panel__text robot-steps__note">轻松模式默认小机灵，并开启「军师提示」；挑战模式默认稳当当，没有提示。三档对手随时都能换。</p>
          </section>

          <section class="panel robot-panel robot-panel--rules">
            <p class="panel__eyebrow">${icon('star', 15)} 计分与公平</p>
            <ul class="robot-rules">
              <li><span>过关底分</span><b>100 + (阵数 − 1) × 10</b></li>
              <li><span>速胜奖励</span><b>12 手内，每少 1 手 +5</b></li>
              <li><span>难度倍率</span><b>×1 / ×1.5 / ×2</b></li>
            </ul>
            <p class="panel__text">本阵奖励 =（底分 + 速胜奖励）× 本阵最低难度倍率。机器人还没落子时换难度按新难度结算；已经落子后再换成更简单的机器人，倍率会跟着降。</p>
            <p class="panel__text robot-rules__fair">${icon('shield', 13)}<span>过载列不会挑在任一方立刻能赢的那一列，也不会把最后一条路堵死 —— 故障归故障，胜负还是看棋。</span></p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function qaDebugEnabled() {
  try {
    if (import.meta.env && import.meta.env.DEV) return true;
  } catch {
    // import.meta.env is not available outside Vite.
  }
  return typeof window !== 'undefined' && Boolean(window.__arcadeQaDebug);
}

export function mountRobot(root, ctx) {
  const speed = getQaGameSpeed();
  const hintEnabled = ctx.mode === 'easy';
  const defaultDifficulty = hintEnabled ? 'easy' : 'medium';
  const bestBefore = ctx.getBest()?.score || 0;

  let round = 1;
  let score = 0;
  let difficulty = defaultDifficulty;
  let state = createRobotRound({ round, difficulty });
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let botTimer = 0;
  let hoverCol = -1;
  let hintCol = -1;
  let lastReward = null;
  let animatedPly = 0;
  let keyboardMode = false;

  root.innerHTML = template(defaultDifficulty, hintEnabled);

  const els = {
    game: root.querySelector('.robot-game'),
    console: root.querySelector('#robot-console'),
    avatar: root.querySelector('#robot-avatar'),
    name: root.querySelector('#robot-name'),
    status: root.querySelector('#robot-status'),
    turn: root.querySelector('#robot-turn'),
    turnText: root.querySelector('#robot-turn-text'),
    alert: root.querySelector('#robot-alert'),
    preview: root.querySelector('#robot-preview'),
    board: root.querySelector('#robot-board'),
    hint: root.querySelector('#robot-hint'),
    hintBtn: root.querySelector('#robot-hint-btn'),
    restart: root.querySelector('#robot-restart'),
    overlay: root.querySelector('#robot-overlay'),
    score: root.querySelector('#robot-score'),
    round: root.querySelector('#robot-round'),
    mult: root.querySelector('#robot-mult'),
    multPill: root.querySelector('#robot-mult-pill'),
    best: root.querySelector('#robot-best'),
    profileFace: root.querySelector('#robot-profile-face'),
    profileName: root.querySelector('#robot-profile-name'),
    profileShort: root.querySelector('#robot-profile-short'),
    profileDesc: root.querySelector('#robot-profile-desc'),
    profileMult: root.querySelector('#robot-profile-mult'),
    legendName: root.querySelector('#robot-legend-name'),
  };

  // -------------------------------------------------------------------------
  // rendering
  // -------------------------------------------------------------------------

  function syncDifficultyUi() {
    root.querySelectorAll('.robot-diff').forEach((button) => {
      const active = button.dataset.difficulty === state.difficulty;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function syncProfile() {
    const info = ROBOT_DIFFICULTIES[state.difficulty];
    els.avatar.innerHTML = robotFaceMarkup(state.difficulty);
    els.name.textContent = info.name;
    els.profileFace.innerHTML = robotFaceMarkup(state.difficulty);
    els.profileName.textContent = info.name;
    els.profileShort.textContent = info.short;
    els.profileDesc.textContent = info.description;
    els.profileMult.textContent = `×${info.multiplier}`;
    els.legendName.textContent = info.name;
    els.game.style.setProperty('--rb-diff', info.accent);
    els.game.dataset.difficulty = state.difficulty;
  }

  function syncHud() {
    els.score.textContent = formatScore(score);
    els.round.textContent = String(round);
    const floor = ROBOT_DIFFICULTIES[state.floorDifficulty];
    els.mult.textContent = `×${floor.multiplier}`;
    els.multPill.setAttribute('title', `本阵结算倍率 ×${floor.multiplier}：按本阵用过的最低难度结算`);
    els.best.innerHTML = `${icon('trophy', 14)} 最佳 ${formatScore(Math.max(bestBefore, score))}`;
  }

  function syncStatus() {
    const info = ROBOT_DIFFICULTIES[state.difficulty];
    let status = '轮到你落子';
    if (paused) status = '已暂停 · 关闭弹窗后继续';
    else if (phase === 'thinking') status = `${info.thinkLine}…`;
    else if (phase === 'playing') status = hintCol >= 0 ? `轮到你落子 · 军师建议第 ${hintCol + 1} 列` : '轮到你落子';
    else if (phase === 'round-win') status = '这一阵拿下了！';
    else if (phase === 'complete') status = `${ROBOT_MAX_ROUNDS} 阵全部通关！`;
    else if (phase === 'round-lose') status = `${info.name} 拿下了这一阵`;
    else if (phase === 'round-draw') status = '棋逢对手 · 平局';
    els.status.textContent = status;

    let turn = 'player';
    let turnText = '你的回合';
    if (paused) {
      turn = 'over';
      turnText = '已暂停';
    } else if (phase === 'thinking') {
      turn = 'bot';
      turnText = '机器人回合';
    } else if (phase !== 'playing') {
      turn = 'over';
      turnText = '本阵结束';
    }
    els.turn.dataset.turn = turn;
    els.turnText.textContent = turnText;

    const thinking = phase === 'thinking' && !paused;
    els.console.classList.toggle('is-thinking', thinking);
    els.console.dataset.mood =
      phase === 'thinking'
        ? 'thinking'
        : phase === 'round-lose'
          ? 'bot-win'
          : phase === 'round-win' || phase === 'complete'
            ? 'bot-lose'
            : phase === 'round-draw'
              ? 'draw'
              : 'idle';

    let hintText = '点一列落子，或按数字键 1–7。';
    if (paused) hintText = '已暂停，关闭弹窗后继续。';
    else if (phase === 'thinking') hintText = `${info.name}正在想下一步……`;
    else if (phase === 'round-win') hintText = '漂亮！点「下一阵」继续挑战。';
    else if (phase === 'complete') hintText = `${ROBOT_MAX_ROUNDS} 阵全部通关，你就是这个棋阵的新主人。`;
    else if (phase === 'round-lose') hintText = '这一局到此为止。换个难度，或者再来一局。';
    else if (phase === 'round-draw') hintText = '42 格都填满了，谁也没能连成四子。';
    else if (hintEnabled) hintText = '点一列落子，或按数字键 1–7；拿不准就点「军师提示」。';
    els.hint.textContent = hintText;
  }

  function syncAlert() {
    if (state.fault && state.status === 'playing') {
      const { column, pliesLeft } = state.fault;
      els.alert.setAttribute('aria-live', 'polite');
      els.alert.classList.add('is-danger');
      els.alert.innerHTML = `
        <span class="robot-alert__icon">${icon('bolt', 14)}</span>
        <span class="robot-alert__text">第 <b>${column + 1}</b> 列过载中 · 还剩 <b>${pliesLeft}</b> 手恢复</span>
        <span class="robot-alert__bar" aria-hidden="true"><i style="width:${(pliesLeft / ROBOT_FAULT_PLIES) * 100}%"></i></span>`;
      return;
    }
    els.alert.setAttribute('aria-live', 'off');
    els.alert.classList.remove('is-danger');
    if (state.status === 'playing') {
      const next = robotNextFaultIn(state.plies);
      const charge = ((ROBOT_FAULT_EVERY - next) / ROBOT_FAULT_EVERY) * 100;
      els.alert.innerHTML = `
        <span class="robot-alert__icon">${icon('shield', 14)}</span>
        <span class="robot-alert__text">系统稳定 · 距下次过载 <b>${next}</b> 手</span>
        <span class="robot-alert__bar" aria-hidden="true"><i style="width:${charge}%"></i></span>`;
      return;
    }
    const endText =
      phase === 'round-win'
        ? '本阵结束 · 点「下一阵」继续'
        : phase === 'complete'
          ? `${ROBOT_MAX_ROUNDS} 阵全部通关`
          : '本阵结束 · 点「再来一局」继续';
    els.alert.innerHTML = `
      <span class="robot-alert__icon">${icon('info', 14)}</span>
      <span class="robot-alert__text">${endText}</span>`;
  }

  function columnAriaLabel(col, isFault, isFull) {
    const head = `第 ${col + 1} 列`;
    if (isFault) return `${head}，过载中，还剩 ${state.fault.pliesLeft} 手恢复，暂时不能落子`;
    if (isFull) return `${head}，已满`;
    let count = 0;
    for (let r = 0; r < ROBOT_ROWS; r += 1) if (state.board[r][col]) count += 1;
    return `${head}，可落子，已有 ${count} 枚棋子`;
  }

  function renderPreview() {
    const faultCol = state.fault ? state.fault.column : -1;
    const legal = new Set(legalRobotColumns(state));
    const canAct = phase === 'playing' && !paused;
    let html = '';
    for (let c = 0; c < ROBOT_COLS; c += 1) {
      const isFault = c === faultCol;
      const isFull = robotDropRow(state.board, c) < 0;
      const isLegal = legal.has(c) && canAct;
      const classes = ['robot-preview__slot'];
      if (isFault) classes.push('is-fault');
      else if (isFull) classes.push('is-full');
      if (isLegal && hoverCol === c) classes.push('is-hover');
      if (isLegal && hintCol === c) classes.push('is-hint');
      let inner;
      if (isFault) inner = `<span class="robot-preview__fault">过载 <b>${state.fault.pliesLeft}</b></span>`;
      else if (isFull) inner = `<span class="robot-preview__num robot-preview__num--full">满</span>`;
      else if (isLegal && hoverCol === c) inner = `<span class="robot-ghost robot-ghost--player">${BOLT_EMBLEM}</span>`;
      else if (isLegal && hintCol === c) inner = `<span class="robot-preview__hint">建议</span>`;
      else inner = `<span class="robot-preview__num">${c + 1}</span>`;
      html += `<span class="${classes.join(' ')}" data-col="${c}">${inner}</span>`;
    }
    els.preview.innerHTML = html;
  }

  function applyHoverClasses() {
    els.board.querySelectorAll('.robot-col').forEach((column) => {
      column.classList.toggle('is-hover', Number(column.dataset.col) === hoverCol);
    });
  }

  function renderBoard() {
    const faultCol = state.fault ? state.fault.column : -1;
    const last = state.lastMove;
    const winSet = new Set((state.winLine || []).map(([r, c]) => `${r}:${c}`));
    const active = document.activeElement;
    const focusedCol = active && els.board.contains(active) && active.dataset ? active.dataset.col : null;

    const columns = [];
    for (let c = 0; c < ROBOT_COLS; c += 1) {
      const isFault = c === faultCol;
      const isFull = robotDropRow(state.board, c) < 0;
      const classes = ['robot-col'];
      if (isFault) classes.push('is-fault', 'is-blocked');
      if (isFull) classes.push('is-full', 'is-blocked');
      if (hintCol === c && !isFault && !isFull) classes.push('is-hint');
      if (hoverCol === c) classes.push('is-hover');

      let cells = '';
      for (let r = 0; r < ROBOT_ROWS; r += 1) {
        const value = state.board[r][c];
        const cellClasses = ['robot-cell'];
        if (value) cellClasses.push('is-filled');
        const winning = winSet.has(`${r}:${c}`);
        if (winning) cellClasses.push('is-win');
        let disc = '';
        if (value) {
          const discClasses = ['robot-disc', value === ROBOT_PLAYER ? 'robot-disc--player' : 'robot-disc--robot'];
          const isLast = last && last.column === c && last.row === r;
          if (isLast) discClasses.push('is-last');
          if (isLast && last.ply !== animatedPly) discClasses.push('is-drop');
          if (winning) discClasses.push('is-win');
          disc = `<span class="${discClasses.join(' ')}" style="--drop-rows:${r + 1}">${value === ROBOT_PLAYER ? BOLT_EMBLEM : GEAR_EMBLEM}</span>`;
        }
        cells += `<span class="${cellClasses.join(' ')}" data-row="${r}">${disc}</span>`;
      }
      columns.push(
        `<button class="${classes.join(' ')}" type="button" data-col="${c}" aria-label="${columnAriaLabel(c, isFault, isFull)}" aria-disabled="${isFault || isFull ? 'true' : 'false'}">${cells}</button>`,
      );
    }
    els.board.innerHTML = columns.join('');
    animatedPly = last ? last.ply : 0;
    if (focusedCol !== null && keyboardMode) {
      els.board.querySelector(`.robot-col[data-col="${focusedCol}"]`)?.focus({ preventScroll: true });
    }
    renderPreview();
    applyHoverClasses();
  }

  function render() {
    syncDifficultyUi();
    syncProfile();
    syncHud();
    syncStatus();
    syncAlert();
    renderBoard();
  }

  function setHover(col) {
    if (col === hoverCol) return;
    hoverCol = col;
    applyHoverClasses();
    renderPreview();
  }

  // -------------------------------------------------------------------------
  // game flow
  // -------------------------------------------------------------------------

  function clearBotTimer() {
    if (botTimer) {
      window.clearTimeout(botTimer);
      botTimer = 0;
    }
  }

  function botDelay() {
    const base = ROBOT_DIFFICULTIES[state.difficulty]?.thinkMs || 520;
    return Math.max(20, Math.round(base / speed));
  }

  function scheduleBotMove() {
    phase = 'thinking';
    render();
    clearBotTimer();
    botTimer = window.setTimeout(() => {
      botTimer = 0;
      performBotMove();
    }, botDelay());
  }

  function performBotMove() {
    if (destroyed || paused) return -1;
    if (phase !== 'thinking' || state.status !== 'playing' || state.turn !== ROBOT_BOT) return -1;
    clearBotTimer();

    let col = chooseRobotMove(state, Math.random);
    if (!canRobotDrop(state, col)) {
      const legal = legalRobotColumns(state);
      col = legal.length ? legal[0] : -1;
    }
    if (col < 0) {
      finishDraw();
      return -1;
    }

    const hadFault = Boolean(state.fault);
    const result = dropRobotDisc(state, col, Math.random);
    if (!result.ok) return -1;
    state = result.state;
    ctx.playSfx('pop');
    if (!hadFault && state.fault) ctx.playSfx('tick');
    else if (hadFault && !state.fault && state.status === 'playing') ctx.playSfx('select');
    afterMove();
    return col;
  }

  function afterMove() {
    if (state.status === 'won') {
      finishPlayerWin();
      return;
    }
    if (state.status === 'lost') {
      finishBotWin();
      return;
    }
    if (state.status === 'draw') {
      finishDraw();
      return;
    }
    if (state.turn === ROBOT_BOT) {
      scheduleBotMove();
      return;
    }
    phase = 'playing';
    render();
  }

  function playerDrop(col) {
    if (destroyed || paused || phase !== 'playing' || state.status !== 'playing' || state.turn !== ROBOT_PLAYER) {
      return false;
    }
    if (!canRobotDrop(state, col)) return false;
    const result = dropRobotDisc(state, col, Math.random);
    if (!result.ok) return false;
    hintCol = -1;
    hoverCol = -1;
    state = result.state;
    ctx.playSfx('pop');
    afterMove();
    return true;
  }

  function nudgeColumn(col) {
    const el = els.board.querySelector(`.robot-col[data-col="${col}"]`);
    if (!el) return;
    el.classList.remove('is-nudge');
    void el.offsetWidth;
    el.classList.add('is-nudge');
    window.setTimeout(() => el.classList.remove('is-nudge'), 380);
  }

  function onColumnClick(col) {
    if (destroyed || paused) return;
    if (phase !== 'playing' || state.status !== 'playing' || state.turn !== ROBOT_PLAYER) return;
    if (state.fault && state.fault.column === col) {
      ctx.playSfx('tick');
      ctx.toast(`第 ${col + 1} 列过载中，还剩 ${state.fault.pliesLeft} 手恢复`);
      nudgeColumn(col);
      return;
    }
    if (robotDropRow(state.board, col) < 0) {
      ctx.playSfx('tick');
      ctx.toast(`第 ${col + 1} 列已经满了`);
      nudgeColumn(col);
      return;
    }
    playerDrop(col);
  }

  function finishPlayerWin() {
    clearBotTimer();
    hintCol = -1;
    hoverCol = -1;
    const drops = robotPlayerDrops(state.board);
    const floor = state.floorDifficulty;
    const multiplier = ROBOT_DIFFICULTIES[floor].multiplier;
    const reward = robotRoundReward({ round, playerDrops: drops, difficulty: floor });
    score += reward;
    lastReward = { reward, drops, multiplier, floorDifficulty: floor };
    const finalRound = round >= ROBOT_MAX_ROUNDS;
    phase = finalRound ? 'complete' : 'round-win';
    if (finalRound) ctx.onFinish(score, true);
    else ctx.onProgress?.(score, false);
    ctx.playSfx('win');
    render();
    showWinOverlay(finalRound);
  }

  function finishBotWin() {
    clearBotTimer();
    hintCol = -1;
    hoverCol = -1;
    phase = 'round-lose';
    ctx.onFinish(score, false);
    ctx.playSfx('fail');
    render();
    showEndOverlay('lose');
  }

  function finishDraw() {
    clearBotTimer();
    hintCol = -1;
    hoverCol = -1;
    phase = 'round-draw';
    ctx.onFinish(score, false);
    ctx.playSfx('whoosh');
    render();
    showEndOverlay('draw');
  }

  function showWinOverlay(finalRound) {
    const info = ROBOT_DIFFICULTIES[state.difficulty];
    const { reward, drops, multiplier } = lastReward;
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card robot-result" role="dialog" aria-modal="true" aria-labelledby="robot-result-title">
          <span class="result-card__icon is-win">${icon(finalRound ? 'trophy' : 'sparkles', 28)}</span>
          <p class="robot-result__kicker">第 ${round} 阵 · ${info.name}停摆</p>
          <h2 id="robot-result-title">${finalRound ? `${ROBOT_MAX_ROUNDS} 阵全部通关！` : '这一阵，拿下了！'}</h2>
          <p class="result-card__desc">${
            finalRound
              ? `从第 1 阵一路推到第 ${ROBOT_MAX_ROUNDS} 阵，整个棋阵都被你点亮了。`
              : `${info.name}的齿轮暂时停转。点「下一阵」，它会换个脑子继续等你。`
          }</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>+${formatScore(reward)}</strong><span>本阵奖励</span></div>
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>累计得分</span></div>
            <div class="result-card__stat"><strong>${drops}</strong><span>本阵落子</span></div>
            <div class="result-card__stat"><strong>×${multiplier}</strong><span>结算倍率</span></div>
          </div>
          <div class="result-card__actions">
            ${
              finalRound
                ? `<button class="btn btn--coral" type="button" id="robot-again">再来一局 ${icon('restart', 16)}</button>`
                : `<button class="btn btn--coral" type="button" id="robot-next">下一阵 ${icon('arrow-right', 16)}</button>`
            }
            <button class="btn btn--ghost" type="button" id="robot-exit">回到游乐场</button>
          </div>
        </div>
      </div>`;
    els.overlay.querySelector('#robot-next')?.addEventListener('click', startNextRound);
    els.overlay.querySelector('#robot-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#robot-exit')?.addEventListener('click', () => ctx.exit());
    (els.overlay.querySelector('#robot-next') || els.overlay.querySelector('#robot-again'))?.focus({ preventScroll: true });
  }

  function showEndOverlay(kind) {
    const info = ROBOT_DIFFICULTIES[state.difficulty];
    const isDraw = kind === 'draw';
    const best = Math.max(bestBefore, score);
    const drops = robotPlayerDrops(state.board);
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card robot-result" role="dialog" aria-modal="true" aria-labelledby="robot-result-title">
          <span class="result-card__icon ${isDraw ? 'is-draw' : 'is-lose'}">${icon(isDraw ? 'layers' : 'shield', 28)}</span>
          <p class="robot-result__kicker">第 ${round} 阵 · ${isDraw ? '平局' : `${info.name} 获胜`}</p>
          <h2 id="robot-result-title">${isDraw ? '棋逢对手，平局！' : '棋阵失守'}</h2>
          <p class="result-card__desc">${
            isDraw
              ? '42 格全部填满，谁都没能连成四子。这一局到此为止，下一局再分高下。'
              : `${info.name}先连成了四子。${round > 1 ? `你已经守住了 ${round - 1} 阵，` : ''}换个难度或者换条思路，再来一局。`
          }</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>第 ${round} 阵</strong><span>止步于此</span></div>
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${drops}</strong><span>本阵落子</span></div>
            <div class="result-card__stat"><strong>${formatScore(best)}</strong><span>历史最佳</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="robot-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="robot-exit">回到游乐场</button>
          </div>
        </div>
      </div>`;
    els.overlay.querySelector('#robot-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#robot-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#robot-again')?.focus({ preventScroll: true });
  }

  function startNextRound() {
    if (destroyed) return;
    if (round >= ROBOT_MAX_ROUNDS) return;
    round += 1;
    state = createRobotRound({ round, difficulty });
    phase = 'playing';
    hintCol = -1;
    hoverCol = -1;
    lastReward = null;
    animatedPly = 0;
    els.overlay.innerHTML = '';
    ctx.playSfx('select');
    render();
    if (keyboardMode) {
      els.board.querySelector('.robot-col:not(.is-blocked)')?.focus({ preventScroll: true });
    }
  }

  function switchDifficulty(id) {
    if (destroyed || !ROBOT_DIFFICULTIES[id] || id === difficulty) return;
    difficulty = id;
    state = state.status === 'playing' ? applyRobotDifficulty(state, id) : { ...state, difficulty: id };
    hintCol = -1;
    ctx.playSfx('click');
    ctx.toast(`对手已切换：${ROBOT_DIFFICULTIES[id].name}（×${ROBOT_DIFFICULTIES[id].multiplier}）`);
    render();
  }

  function requestHint() {
    if (!hintEnabled || destroyed || paused) return;
    if (phase !== 'playing' || state.status !== 'playing' || state.turn !== ROBOT_PLAYER) return;
    const col = suggestRobotPlayerMove(state);
    if (col < 0) return;
    hintCol = col;
    ctx.playSfx('select');
    render();
  }

  // -------------------------------------------------------------------------
  // events
  // -------------------------------------------------------------------------

  els.board.addEventListener('click', (event) => {
    const column = event.target.closest?.('.robot-col');
    if (!column || !els.board.contains(column)) return;
    onColumnClick(Number(column.dataset.col));
  });
  els.board.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const column = event.target.closest?.('.robot-col');
    if (column) setHover(Number(column.dataset.col));
  });
  els.board.addEventListener('pointerleave', () => setHover(-1));
  els.board.addEventListener('focusin', (event) => {
    const column = event.target.closest?.('.robot-col');
    // Keyboard focus shows the ghost preview; mouse/touch focus must not leave
    // a phantom disc behind after a drop.
    if (column && keyboardMode) setHover(Number(column.dataset.col));
  });
  els.board.addEventListener('focusout', (event) => {
    if (!els.board.contains(event.relatedTarget)) setHover(-1);
  });

  root.querySelectorAll('.robot-diff').forEach((button) => {
    button.addEventListener('click', () => switchDifficulty(button.dataset.difficulty));
  });
  els.hintBtn.addEventListener('click', requestHint);
  els.restart.addEventListener('click', () => ctx.restart());

  function onKeyDown(event) {
    if (destroyed || paused || event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    const tag = target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
    if (event.key >= '1' && event.key <= '7') {
      if (phase !== 'playing') return;
      event.preventDefault();
      onColumnClick(Number(event.key) - 1);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function onPointerDownCapture() {
    keyboardMode = false;
  }
  function onKeyDownCapture(event) {
    if (!event.metaKey && !event.ctrlKey && !event.altKey) keyboardMode = true;
  }
  window.addEventListener('pointerdown', onPointerDownCapture, true);
  window.addEventListener('keydown', onKeyDownCapture, true);

  function pause() {
    if (paused || destroyed) return;
    paused = true;
    if (botTimer) {
      window.clearTimeout(botTimer);
      botTimer = 0;
    }
    render();
  }

  function resume() {
    if (!paused || destroyed) return;
    paused = false;
    render();
    if (phase === 'thinking' && state.status === 'playing' && state.turn === ROBOT_BOT) {
      clearBotTimer();
      botTimer = window.setTimeout(() => {
        botTimer = 0;
        performBotMove();
      }, botDelay());
    }
  }

  render();

  const handle = {
    destroy() {
      destroyed = true;
      clearBotTimer();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDownCapture, true);
      window.removeEventListener('keydown', onKeyDownCapture, true);
    },
    pause,
    resume,
  };

  if (qaDebugEnabled()) {
    handle.debug = () => ({
      board: state.board.map((row) => row.slice()),
      round,
      score,
      difficulty: state.difficulty,
      floorDifficulty: state.floorDifficulty,
      phase,
      status: state.status,
      turn: state.turn,
      plies: state.plies,
      fault: state.fault ? { ...state.fault } : null,
      legalColumns: legalRobotColumns(state),
      lastMove: state.lastMove ? { ...state.lastMove } : null,
      winLine: state.winLine ? state.winLine.map((cell) => [...cell]) : null,
      hintCol,
      paused,
      destroyed,
      lastReward: lastReward ? { ...lastReward } : null,
      playerDrops: robotPlayerDrops(state.board),
      maxRounds: ROBOT_MAX_ROUNDS,
      overlay: Boolean(els.overlay.firstElementChild),
      best: Math.max(bestBefore, score),
      botThinking: phase === 'thinking',
    });
    handle.debugDrop = (col) => {
      const value = Number(col);
      if (!Number.isInteger(value) || value < 0 || value >= ROBOT_COLS) return false;
      return playerDrop(value);
    };
    handle.debugBotMove = () => {
      if (phase !== 'thinking' || paused) return -1;
      clearBotTimer();
      return performBotMove();
    };
    handle.debugWin = () => {
      if (phase !== 'playing' && phase !== 'thinking') return 0;
      clearBotTimer();
      state = { ...state, status: 'won', winner: ROBOT_PLAYER, winLine: null, fault: null };
      finishPlayerWin();
      return lastReward ? lastReward.reward : 0;
    };
    handle.debugLose = () => {
      if (phase !== 'playing' && phase !== 'thinking') return false;
      clearBotTimer();
      state = { ...state, status: 'lost', winner: ROBOT_BOT, winLine: null, fault: null };
      finishBotWin();
      return true;
    };
    handle.debugDraw = () => {
      if (phase !== 'playing' && phase !== 'thinking') return false;
      clearBotTimer();
      state = { ...state, status: 'draw', winner: 0, winLine: null, fault: null };
      finishDraw();
      return true;
    };
    handle.debugNextRound = () => {
      if (phase !== 'round-win') return false;
      startNextRound();
      return true;
    };
    handle.debugSetDifficulty = (id) => {
      if (!ROBOT_DIFFICULTIES[id]) return false;
      switchDifficulty(id);
      return true;
    };
  }

  return handle;
}
