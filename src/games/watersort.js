import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';
import {
  cloneWaterSortState,
  createWaterSortLevel,
  findWaterSortHint,
  isWaterSortSolved,
  pourWaterSort,
  waterSortScore,
} from '../logic/watersort.js';

const LEVEL_TOTAL = 999;
const HINTS_PER_LEVEL = 3;
const LIQUID_COLORS = ['#e8795d', '#f1c454', '#79b88b', '#66a5dc', '#a98ad9', '#48b8b0', '#eaa1bf', '#d7b27a'];

function template() {
  return `
    <div class="watersort-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap watersort-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="watersort-score">0</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 关卡 <strong id="watersort-level">1</strong> / ${LEVEL_TOTAL}</span>
                <span class="hud-pill">${icon('undo', 15)} 步数 <strong id="watersort-moves">0</strong></span>
                <span class="hud-pill">${icon('clock', 15)} 用时 <strong id="watersort-time">00:00</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="watersort-status" id="watersort-status">选一根试管，再选要倒进去的试管</span>
            </div>
            <div class="watersort-board-wrap">
              <div class="watersort-board" id="watersort-board" role="group" aria-label="水排序花园试管区"></div>
              <div id="watersort-overlay"></div>
            </div>
            <div class="watersort-actions">
              <button class="btn btn--ghost btn--small" id="watersort-hint" type="button">${icon('sparkles', 15)} 提示 <span id="watersort-hints-left"></span></button>
              <button class="btn btn--ghost btn--small" id="watersort-undo" type="button">${icon('undo', 15)} 撤销</button>
              <button class="btn btn--ghost btn--small" id="watersort-restart" type="button">${icon('restart', 15)} 重开本盘</button>
              <p id="watersort-hint-text">点一根试管选中，再点另一根倒水。只能倒到空管或同色管，且每次倒出顶部连续的同色水。</p>
            </div>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关</p>
            <div class="watersort-goal">
              <div><strong id="watersort-colors">5</strong><span>颜色</span></div>
              <div><strong id="watersort-tubes">7</strong><span>试管</span></div>
              <div><strong id="watersort-par">0</strong><span>参考步数</span></div>
            </div>
            <p class="panel__text">每根试管装满 4 格同色水就完成。把所有颜色各自归位，整盘就清空了。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="watersort-steps">
              <li><span>01</span><p>点一根非空试管选中它，再点另一根试管把顶部的水倒过去。</p></li>
              <li><span>02</span><p>只能倒进空管，或顶部颜色相同的试管；一次会倒出顶部连续的同色水，直到源管空、目标管满或颜色不同。</p></li>
              <li><span>03</span><p>每根试管装满 4 格同色水就完成；所有颜色归位即过关。</p></li>
              <li><span>04</span><p>提示会指出一步可行走法；每关 3 次，提示会扣分。撤销会回退上一步。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先想办法把顶部同色的水凑到一起，再把空管留给需要腾挪的颜色。不要急着把每根管都填满。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function mountWaterSort(root, ctx) {
  let levelIndex = 0;
  let level = createWaterSortLevel(ctx.mode, levelIndex, Math.random);
  let initialLevel = level;
  let state = cloneWaterSortState(level);
  let selected = -1;
  let hintTarget = -1;
  let hintsLeft = HINTS_PER_LEVEL;
  let levelMoves = 0;
  let elapsed = 0;
  let score = 0;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let timerId = 0;
  const history = [];

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#watersort-board'),
    overlay: root.querySelector('#watersort-overlay'),
    score: root.querySelector('#watersort-score'),
    level: root.querySelector('#watersort-level'),
    moves: root.querySelector('#watersort-moves'),
    time: root.querySelector('#watersort-time'),
    status: root.querySelector('#watersort-status'),
    hint: root.querySelector('#watersort-hint'),
    hintsLeft: root.querySelector('#watersort-hints-left'),
    undo: root.querySelector('#watersort-undo'),
    restart: root.querySelector('#watersort-restart'),
    hintText: root.querySelector('#watersort-hint-text'),
    colors: root.querySelector('#watersort-colors'),
    tubes: root.querySelector('#watersort-tubes'),
    par: root.querySelector('#watersort-par'),
  };

  function updateHud() {
    els.score.textContent = formatScore(score);
    els.level.textContent = levelIndex + 1;
    els.moves.textContent = String(levelMoves);
    els.time.textContent = formatTime(elapsed);
    els.hintsLeft.textContent = String(hintsLeft);
    els.hint.disabled = hintsLeft <= 0 || phase !== 'playing';
    els.undo.disabled = history.length === 0 || phase !== 'playing';
    els.colors.textContent = String(state.colors);
    els.tubes.textContent = String(state.tubes.length);
    els.par.textContent = String(level.par ?? 0);
    els.status.textContent = paused
      ? '已暂停'
      : phase === 'level-clear'
        ? '这一盘归位了'
        : selected >= 0
          ? `已选第 ${selected + 1} 管 · 选目标试管`
          : '选一根试管，再选要倒进去的试管';
  }

  function renderBoard() {
    els.board.innerHTML = state.tubes
      .map((tube, index) => {
        const isSelected = index === selected;
        const isHint = index === hintTarget;
        const units = [3, 2, 1, 0]
          .map((slot) => {
            const color = tube[slot];
            return `<span class="watersort-unit ${color !== undefined ? 'is-filled' : ''}" ${color !== undefined ? `style="--liquid:${LIQUID_COLORS[color % LIQUID_COLORS.length]}"` : ''}></span>`;
          })
          .join('');
        const label = `第 ${index + 1} 根试管，${tube.length} 格，${tube.length ? `顶部颜色 ${tube[tube.length - 1] + 1}` : '空'}`;
        return `
          <div class="watersort-tube-wrap">
            <button class="watersort-tube ${isSelected ? 'is-selected' : ''} ${isHint ? 'is-hint-target' : ''} ${tube.length === 0 ? 'is-empty' : ''}" type="button" data-tube="${index}" aria-label="${label}" aria-pressed="${isSelected}">
              <span class="watersort-glass">${units}</span>
            </button>
            <span class="watersort-tube-index">${index + 1}</span>
          </div>
        `;
      })
      .join('');
  }

  function selectTube(index) {
    if (paused || phase !== 'playing') return;
    if (selected < 0) {
      if (!state.tubes[index].length) return;
      selected = index;
      hintTarget = -1;
      renderBoard();
      updateHud();
      return;
    }
    if (selected === index) {
      selected = -1;
      hintTarget = -1;
      renderBoard();
      updateHud();
      return;
    }
    const result = pourWaterSort(state, selected, index);
    if (!result.changed) {
      ctx.playSfx('click');
      // If the target is a non-empty tube, switch selection to it; this makes
      // correcting an aim feel natural rather than requiring two clicks.
      if (state.tubes[index].length) {
        selected = index;
        hintTarget = -1;
        renderBoard();
        updateHud();
      }
      return;
    }
    history.push({
      state: cloneWaterSortState(state),
      selected,
      levelMoves,
      hintsLeft,
    });
    state = result.state;
    levelMoves += 1;
    selected = -1;
    hintTarget = -1;
    ctx.playSfx('pop');
    renderBoard();
    updateHud();
    if (isWaterSortSolved(state)) finishLevel();
  }

  function undo() {
    if (paused || phase !== 'playing' || !history.length) return;
    const previous = history.pop();
    state = previous.state;
    selected = previous.selected;
    hintTarget = -1;
    levelMoves = previous.levelMoves;
    hintsLeft = previous.hintsLeft;
    renderBoard();
    updateHud();
  }

  function hint() {
    if (paused || phase !== 'playing' || hintsLeft <= 0) return;
    const move = findWaterSortHint(state);
    if (!move) {
      els.hintText.textContent = '这盘可能走进死局了：撤销几步，或点「重开本盘」。';
      return;
    }
    hintsLeft -= 1;
    selected = move.from;
    hintTarget = move.to;
    ctx.playSfx('sparkle');
    els.hintText.textContent = `提示：把第 ${move.from + 1} 管倒进发光的第 ${move.to + 1} 管。`;
    renderBoard();
    updateHud();
  }

  function finishLevel() {
    if (phase !== 'playing') return;
    const finalLevel = levelIndex >= LEVEL_TOTAL - 1;
    const hintPenalty = (HINTS_PER_LEVEL - hintsLeft) * 60;
    const levelScore = Math.max(
      100,
      waterSortScore({ seconds: elapsed, moves: levelMoves, mode: ctx.mode, won: true }) - hintPenalty,
    );
    score += levelScore;
    phase = 'level-clear';
    ctx.playSfx(finalLevel ? 'win' : 'chain');
    if (finalLevel) ctx.onFinish(score, true);
    else ctx.onProgress?.(score, false);
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card watersort-result" role="dialog" aria-modal="true" aria-labelledby="watersort-result-title">
          <span class="result-card__icon ${finalLevel ? 'is-win' : ''}">${icon(finalLevel ? 'trophy' : 'sparkles', 28)}</span>
          <h2 id="watersort-result-title">${finalLevel ? '999 盘水都归位了！' : '这一盘颜色归位了'}</h2>
          <p class="result-card__desc">${finalLevel ? '999 盘水排序全部完成。下一轮会重新开始。' : '下一盘会重新生成新的颜色排列。先看看哪根管能倒进空管。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${levelMoves}</strong><span>本盘步数</span></div>
            <div class="result-card__stat"><strong>+${formatScore(levelScore)}</strong><span>本盘得分</span></div>
            <div class="result-card__stat"><strong>${levelIndex + 1} / ${LEVEL_TOTAL}</strong><span>关卡</span></div>
          </div>
          <div class="result-card__actions">
            ${
              finalLevel
                ? `<button class="btn btn--coral" type="button" id="watersort-again">再来一局 ${icon('restart', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="watersort-exit">回到游乐场</button>`
                : `<button class="btn btn--coral" type="button" id="watersort-next">下一盘 ${icon('arrow-right', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="watersort-exit">回到游乐场</button>`
            }
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#watersort-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#watersort-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#watersort-next')?.addEventListener('click', () => loadLevel(levelIndex + 1));
    (els.overlay.querySelector('#watersort-next') || els.overlay.querySelector('#watersort-again'))?.focus();
  }

  function loadLevel(index) {
    levelIndex = Math.max(0, Math.min(LEVEL_TOTAL - 1, index));
    level = createWaterSortLevel(ctx.mode, levelIndex, Math.random);
    initialLevel = level;
    state = cloneWaterSortState(level);
    selected = -1;
    hintTarget = -1;
    hintsLeft = HINTS_PER_LEVEL;
    levelMoves = 0;
    elapsed = 0;
    history.length = 0;
    phase = 'playing';
    els.overlay.innerHTML = '';
    els.hintText.textContent = '点一根试管选中，再点另一根倒水。只能倒到空管或同色管，且每次倒出顶部连续的同色水。';
    renderBoard();
    updateHud();
  }

  function restartLevel() {
    if (paused || destroyed) return;
    state = cloneWaterSortState(initialLevel);
    selected = -1;
    hintTarget = -1;
    hintsLeft = HINTS_PER_LEVEL;
    levelMoves = 0;
    elapsed = 0;
    history.length = 0;
    phase = 'playing';
    els.overlay.innerHTML = '';
    els.hintText.textContent = '点一根试管选中，再点另一根倒水。只能倒到空管或同色管，且每次倒出顶部连续的同色水。';
    renderBoard();
    updateHud();
  }

  function onBoardClick(event) {
    const button = event.target.closest('[data-tube]');
    if (!button) return;
    selectTube(Number(button.dataset.tube));
  }

  function onKeyDown(event) {
    if (paused || destroyed || phase !== 'playing') return;
    if (event.key === 'z' || event.key === 'Z') undo();
    if (event.key === 'h' || event.key === 'H') hint();
  }

  els.board.addEventListener('click', onBoardClick);
  window.addEventListener('keydown', onKeyDown);
  els.hint.addEventListener('click', hint);
  els.undo.addEventListener('click', undo);
  els.restart.addEventListener('click', restartLevel);

  timerId = window.setInterval(() => {
    if (destroyed || paused || phase !== 'playing') return;
    elapsed += 1;
    updateHud();
  }, 1000);

  renderBoard();
  updateHud();

  const handle = {
    destroy() {
      destroyed = true;
      window.clearInterval(timerId);
      els.board.removeEventListener('click', onBoardClick);
      window.removeEventListener('keydown', onKeyDown);
    },
    pause() {
      paused = true;
      updateHud();
    },
    resume() {
      paused = false;
      updateHud();
    },
  };
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      mode: state.mode,
      levelIndex,
      level: levelIndex + 1,
      score,
      levelMoves,
      elapsed,
      selected,
      hintTarget,
      hintsLeft,
      phase,
      paused,
      solved: isWaterSortSolved(state),
      tubes: state.tubes.map((tube) => tube.slice()),
      colors: state.colors,
      capacity: state.capacity,
      par: level.par,
      historyLength: history.length,
    });
    handle.debugPour = (from, to) => {
      if (phase !== 'playing') return;
      selected = Number(from);
      selectTube(Number(to));
    };
    handle.debugHint = () => {
      hint();
      return { selected, hintTarget };
    };
    handle.debugSolve = () => {
      if (phase !== 'playing') return;
      let guard = 0;
      while (!isWaterSortSolved(state) && guard < 300) {
        const move = findWaterSortHint(state);
        if (!move) break;
        const result = pourWaterSort(state, move.from, move.to);
        if (!result.changed) break;
        state = result.state;
        levelMoves += 1;
        guard += 1;
      }
      selected = -1;
      hintTarget = -1;
      renderBoard();
      updateHud();
      if (isWaterSortSolved(state)) finishLevel();
    };
  }
  return handle;
}
