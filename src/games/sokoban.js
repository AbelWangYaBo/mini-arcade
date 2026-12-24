import {
  SOKOBAN_LEVELS,
  cloneSokobanState,
  isSokobanSolved,
  moveSokoban,
  sokobanCellKind,
  sokobanLevelForMode,
  sokobanModeConfig,
  solveSokoban,
} from '../logic/sokoban.js';
import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';

const KEY_DIRS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  d: 'right',
  w: 'up',
  s: 'down',
  A: 'left',
  D: 'right',
  W: 'up',
  S: 'down',
};

const CELL_LABEL = {
  wall: '墙',
  floor: '空地',
  goal: '目标',
  box: '箱子',
  'box-goal': '箱子已经在目标上',
  player: '搬运工',
  'player-goal': '搬运工站在目标上',
};

function crateSvg() {
  return `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="10" width="48" height="44" rx="7" fill="#b37b4e" />
      <rect x="12" y="14" width="40" height="36" rx="4" fill="#c8925f" />
      <path d="M12 22h40M12 42h40" stroke="#8c5a36" stroke-width="4" opacity=".75" />
      <path d="m16 18 32 28M48 18 16 46" stroke="#9e6b42" stroke-width="3.5" opacity=".7" />
      <path d="M8 10h48v8H8Z" fill="#8c5a36" opacity=".55" />
    </svg>
  `;
}

function workerSvg() {
  return `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="55" rx="15" ry="4" fill="rgba(40,50,35,.16)" />
      <path d="M22 46c-3 2-4 6-3 10h7l3-8Z" fill="#6d4a2e" />
      <path d="M40 46c3 2 5 6 4 10h-7l-3-8Z" fill="#6d4a2e" />
      <rect x="20" y="30" width="24" height="22" rx="8" fill="#6f8e66" />
      <path d="M25 31c2-8 12-9 15 0Z" fill="#e6d7b8" />
      <circle cx="32" cy="22" r="12" fill="#e9b78b" />
      <path d="M19 21c0-10 7-14 14-14 8 0 13 5 13 14-5-3-10-4-14-4-6 0-10 1-13 4Z" fill="#d86c45" />
      <path d="M18 22c5-2 11-2 16-2 5 0 9 0 13 2" stroke="#a94e31" stroke-width="3" fill="none" stroke-linecap="round" />
      <circle cx="27.5" cy="24" r="1.6" fill="#26362d" />
      <circle cx="37" cy="24" r="1.6" fill="#26362d" />
      <path d="M28.5 29c2 1.7 5 1.7 7 0" stroke="#7a4c3b" stroke-width="1.8" fill="none" stroke-linecap="round" />
    </svg>
  `;
}

function goalSvg() {
  return `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="19" fill="rgba(118, 158, 101, .18)" stroke="#82a66c" stroke-width="2" stroke-dasharray="4 4" />
      <path d="M24 12c8 5 9 14 0 24-9-10-8-19 0-24Z" fill="#9fbd84" />
      <path d="M24 16v16" stroke="#e6efd5" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  `;
}

function template() {
  return `
    <div class="sokoban-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap sokoban-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('box', 15)} 第 <strong id="sokoban-level">1</strong> / <span id="sokoban-level-total">4</span> 关</span>
                <span class="hud-pill">${icon('layers', 15)} 步数 <strong id="sokoban-moves">0</strong></span>
                <span class="hud-pill">${icon('target', 15)} 箱子就位 <strong id="sokoban-goals">0</strong> / <span id="sokoban-goals-total">1</span></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="sokoban-score">${icon('star', 14)} <strong id="sokoban-score">0</strong></span>
            </div>
            <div class="sokoban-board-wrap">
              <div class="sokoban-board" id="sokoban-board" role="application" aria-label="小小搬运工棋盘"></div>
              <div id="sokoban-overlay"></div>
            </div>
            <div class="sokoban-controls">
              <div class="sokoban-dpad" role="group" aria-label="搬运工移动方向">
                <button type="button" data-dir="up" aria-label="向上走">${icon('arrow-up', 20)}</button>
                <button type="button" data-dir="left" aria-label="向左走">${icon('arrow-left', 20)}</button>
                <button type="button" data-dir="down" aria-label="向下走">${icon('arrow-down', 20)}</button>
                <button type="button" data-dir="right" aria-label="向右走">${icon('arrow-right', 20)}</button>
              </div>
              <div class="sokoban-buttons">
                <button class="btn btn--ghost" id="sokoban-undo" type="button">${icon('undo', 16)} 撤销 <span id="sokoban-undo-count">不限</span></button>
                <button class="btn btn--ghost" id="sokoban-restart-level" type="button">${icon('restart', 16)} 重来本关</button>
              </div>
              <p class="sokoban-hint" id="sokoban-hint">方向键 / WASD / 滑动棋盘 / 下方方向键，让搬运工把所有箱子推到绿色目标上。</p>
            </div>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关</p>
            <div class="sokoban-goal">
              <div>
                <strong id="sokoban-goal-text">0 / 1</strong>
                <span>箱子已就位</span>
              </div>
            </div>
            <div class="sokoban-progress" aria-hidden="true"><i id="sokoban-progress-fill"></i></div>
            <p class="panel__text">把所有木箱推到绿色叶环上。箱子只能推，不能拉，也不能同时推两个。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="sokoban-steps">
              <li><span>01</span><p>用方向键、WASD、滑动或屏幕方向键移动搬运工。</p></li>
              <li><span>02</span><p>走到箱子旁边，再朝箱子的方向走一步，就能把它往前推。</p></li>
              <li><span>03</span><p>箱子后面是墙、另一个箱子或边缘时，就推不动了。</p></li>
              <li><span>04</span><p>把所有箱子都推到叶环上过关。轻松模式可无限撤销。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text" id="sokoban-tip">不要把箱子推进墙角。每次推动前，先想好自己能不能绕到它的另一边。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountSokoban(root, ctx) {
  const config = sokobanModeConfig(ctx.mode);
  const levelTotal = config.levelCount;
  let levelIndex = 0;
  let state = null;
  let history = [];
  let undoLeft = config.undoLimit;
  let score = 0;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let swipeStart = null;

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#sokoban-board'),
    overlay: root.querySelector('#sokoban-overlay'),
    level: root.querySelector('#sokoban-level'),
    levelTotal: root.querySelector('#sokoban-level-total'),
    moves: root.querySelector('#sokoban-moves'),
    goals: root.querySelector('#sokoban-goals'),
    goalsTotal: root.querySelector('#sokoban-goals-total'),
    goalText: root.querySelector('#sokoban-goal-text'),
    score: root.querySelector('#sokoban-score'),
    undo: root.querySelector('#sokoban-undo'),
    undoCount: root.querySelector('#sokoban-undo-count'),
    restartLevel: root.querySelector('#sokoban-restart-level'),
    progress: root.querySelector('#sokoban-progress-fill'),
    hint: root.querySelector('#sokoban-hint'),
  };
  root.querySelector('.sokoban-stage').appendChild(els.overlay);
  els.levelTotal.textContent = levelTotal;

  function boxesOnGoals() {
    let count = 0;
    for (const box of state.boxes) if (state.goals.has(box)) count += 1;
    return count;
  }

  function updateHud() {
    const onGoals = boxesOnGoals();
    els.level.textContent = levelIndex + 1;
    els.moves.textContent = state.moves;
    els.goals.textContent = onGoals;
    els.goalsTotal.textContent = state.goals.size;
    els.goalText.textContent = `${onGoals} / ${state.goals.size}`;
    els.score.textContent = formatScore(score);
    els.undoCount.textContent = config.undoLimit >= 999 ? '不限' : undoLeft;
    els.undo.disabled = undoLeft <= 0 || history.length === 0 || phase !== 'playing';
    els.undo.setAttribute('aria-disabled', String(els.undo.disabled));
    els.progress.style.width = `${Math.round((onGoals / Math.max(1, state.goals.size)) * 100)}%`;
    if (phase === 'playing') {
      els.hint.textContent = '方向键 / WASD / 滑动棋盘 / 下方方向键，让搬运工把所有箱子推到绿色目标上。';
    }
  }

  function renderBoard() {
    els.board.style.setProperty('--sokoban-cols', state.width);
    els.board.innerHTML = state.rows
      .map((row, r) =>
        [...row]
          .map((_, c) => {
            const kind = sokobanCellKind(state, r, c);
            const hasGoal = state.goals.has(`${r},${c}`);
            const hasBox = state.boxes.has(`${r},${c}`);
            const hasPlayer = state.player && state.player.r === r && state.player.c === c;
            let content = '';
            if (hasGoal) content += `<span class="sokoban-goal-mark">${goalSvg()}</span>`;
            if (hasBox) content += `<span class="sokoban-box${hasGoal ? ' is-on-goal' : ''}">${crateSvg()}</span>`;
            if (hasPlayer) content += `<span class="sokoban-player">${workerSvg()}</span>`;
            return `<div class="sokoban-cell is-${kind}" role="gridcell" aria-label="${CELL_LABEL[kind] || '空地'}">${content}</div>`;
          })
          .join(''),
      )
      .join('');
    els.board.setAttribute('aria-label', `小小搬运工棋盘：第 ${levelIndex + 1} 关，${state.moves} 步，${boxesOnGoals()} 个箱子已就位`);
    updateHud();
  }

  function computeLevelScore() {
    return Math.max(50, 300 + levelIndex * 80 - state.moves * 4 - state.pushes * 2);
  }

  function showLevelComplete() {
    phase = 'level-clear';
    const finalLevel = levelIndex >= levelTotal - 1;
    const levelScore = computeLevelScore();
    score += levelScore;
    updateHud();
    if (finalLevel) {
      ctx.onFinish(score, true);
      ctx.playSfx('win');
    } else {
      ctx.onProgress?.(score, false);
      ctx.playSfx('chain');
    }
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="sokoban-result-title">
          <span class="result-card__icon ${finalLevel ? 'is-win' : ''}">${icon(finalLevel ? 'trophy' : 'box', 28)}</span>
          <h2 id="sokoban-result-title">${finalLevel ? '所有箱子都到家了！' : '箱子都归位了！'}</h2>
          <p class="result-card__desc">${finalLevel ? '一路推到这里，这间小仓库终于收拾整齐。' : '下一关的箱子更多一点。先看看有没有箱子会被推进死角。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${state.moves}</strong><span>本关步数</span></div>
            <div class="result-card__stat"><strong>${state.pushes}</strong><span>推动次数</span></div>
            <div class="result-card__stat"><strong>${formatScore(levelScore)}</strong><span>本关得分</span></div>
          </div>
          <div class="result-card__actions">
            ${
              finalLevel
                ? `<button class="btn btn--coral" type="button" id="sokoban-again">再来一局 ${icon('restart', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="sokoban-exit">回到游乐场</button>`
                : `<button class="btn btn--coral" type="button" id="sokoban-next">下一关 ${icon('arrow-right', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="sokoban-retry">重来本关</button>`
            }
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#sokoban-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#sokoban-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#sokoban-next')?.addEventListener('click', () => loadLevel(levelIndex + 1));
    els.overlay.querySelector('#sokoban-retry')?.addEventListener('click', () => loadLevel(levelIndex));
    (els.overlay.querySelector('#sokoban-next') || els.overlay.querySelector('#sokoban-again'))?.focus();
  }

  function loadLevel(index) {
    levelIndex = Math.max(0, Math.min(levelTotal - 1, index));
    state = sokobanLevelForMode(ctx.mode, levelIndex);
    history = [];
    undoLeft = config.undoLimit;
    phase = 'playing';
    els.overlay.innerHTML = '';
    renderBoard();
  }

  function attemptMove(dir) {
    if (phase !== 'playing' || paused) return;
    const next = moveSokoban(state, dir);
    if (!next) {
      ctx.playSfx('click');
      return;
    }
    history.push(cloneSokobanState(state));
    const didPush = next.pushes > state.pushes;
    state = next;
    ctx.playSfx(didPush ? 'merge' : 'select');
    if (isSokobanSolved(state)) {
      renderBoard();
      showLevelComplete();
      return;
    }
    renderBoard();
  }

  function undo() {
    if (phase !== 'playing' || paused || undoLeft <= 0 || !history.length) return;
    state = history.pop();
    undoLeft -= 1;
    ctx.playSfx('select');
    renderBoard();
  }

  function restartLevel() {
    if (phase !== 'playing' || paused) return;
    loadLevel(levelIndex);
    ctx.playSfx('click');
  }

  function onKeyDown(event) {
    if (phase !== 'playing' || paused) return;
    const target = event.target;
    const tag = target?.tagName?.toLowerCase();
    if (['input', 'textarea', 'select'].includes(tag) || target?.isContentEditable) return;
    const dir = KEY_DIRS[event.key];
    if (!dir) return;
    event.preventDefault();
    attemptMove(dir);
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    swipeStart = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (!swipeStart) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) attemptMove(dx > 0 ? 'right' : 'left');
    else attemptMove(dy > 0 ? 'down' : 'up');
  }

  els.board.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  els.undo.addEventListener('click', undo);
  els.restartLevel.addEventListener('click', restartLevel);
  root.querySelectorAll('.sokoban-dpad button').forEach((button) => {
    button.addEventListener('click', () => attemptMove(button.dataset.dir));
  });

  loadLevel(0);

  const handle = {
    destroy() {
      destroyed = true;
      els.board.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    },
    pause() {
      paused = true;
      swipeStart = null;
    },
    resume() {
      paused = false;
    },
  };
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      mode: ctx.mode,
      levelIndex,
      levelTotal,
      score,
      phase,
      paused,
      destroyed,
      undoLeft,
      historyLength: history.length,
      player: state.player ? { ...state.player } : null,
      boxes: [...state.boxes],
      goals: [...state.goals],
      moves: state.moves,
      pushes: state.pushes,
      solved: isSokobanSolved(state),
    });
    handle.debugSolveLevel = () => {
      if (phase !== 'playing') return false;
      const solved = solveSokoban(SOKOBAN_LEVELS[levelIndex]);
      if (!solved.solved) return false;
      for (const dir of solved.path) {
        if (phase !== 'playing') break;
        attemptMove(dir);
      }
      return true;
    };
  }
  return handle;
}
