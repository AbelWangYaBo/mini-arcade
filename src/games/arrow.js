import {
  arrowLevelTotal,
  arrowRemovableCells,
  buildArrowLevel,
  canRemoveArrow,
  countArrows,
  removeArrow,
} from '../logic/arrow.js';
import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';

const ROTATION = { up: 0, right: 90, down: 180, left: 270 };
const DIR_LABEL = { up: '向上', right: '向右', down: '向下', left: '向左' };

function arrowGlyph(dir) {
  return `<svg class="arrow-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="transform:rotate(${ROTATION[dir]}deg)"><path d="M12 20V4M5.5 10.5 12 4l6.5 6.5"/></svg>`;
}

function template() {
  return `
    <div class="arrow-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap arrow-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('layers', 15)} 第 <strong id="arrow-level">1</strong> / <span id="arrow-level-total">4</span> 关</span>
                <span class="hud-pill">${icon('target', 15)} 剩余 <strong id="arrow-left">0</strong> 支</span>
                <span class="hud-pill">${icon('star', 15)} 得分 <strong id="arrow-score">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <button class="arrow-hint-btn" id="arrow-hint" type="button">${icon('sparkles', 15)} 提示 <span id="arrow-hint-count">2</span></button>
            </div>
            <div class="arrow-board-wrap">
              <div class="arrow-board" id="arrow-board" role="group" aria-label="一箭清空棋盘"></div>
              <div class="arrow-fx" id="arrow-fx" aria-hidden="true"></div>
              <div id="arrow-overlay"></div>
            </div>
            <p class="arrow-hint" id="arrow-hint-text">点一支箭头，它前面没有别的箭头挡路，就会飞出去。</p>
          </section>
          <div class="arrow-actions">
            <button class="btn btn--ghost" id="arrow-restart-level" type="button">${icon('restart', 16)} 重来本关</button>
            <p>每支箭都只会朝自己指的方向飞。先把挡路的箭头送走，再清掉最后那一支。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关</p>
            <div class="arrow-goal">
              <div><strong id="arrow-remaining-side">0</strong><span>还要送走</span></div>
              <div><strong id="arrow-cleared-side">0</strong><span>已经清掉</span></div>
            </div>
            <div class="arrow-progress" aria-hidden="true"><i id="arrow-progress-fill"></i></div>
            <p class="panel__text">清空棋盘就能进入下一关。每关随机生成，越往后阵型越密；一路挑战到第 999 关。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="arrow-steps">
              <li><span>01</span><p>每支箭头只朝自己指的方向飞。</p></li>
              <li><span>02</span><p>如果它到棋盘边缘的路上还有别的箭头，就点不动。</p></li>
              <li><span>03</span><p>先送走前面畅通的箭头，慢慢把整盘清空。</p></li>
              <li><span>04</span><p>点「提示」会标出一支现在就能飞的箭头。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先看棋盘边缘：贴着边缘、又朝着外面的箭头，通常就是第一支能走的箭头。每关有两次提示。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountArrow(root, ctx) {
  const mode = ctx.mode;
  let levelIndex = 0;
  let level = null;
  let board = [];
  let score = 0;
  let clearedCount = 0;
  let hintsLeft = 2;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let hintIndex = null;
  let hintTimer = 0;
  let flying = 0;
  const bestBefore = ctx.getBest()?.score || 0;
  const levelTotal = arrowLevelTotal(mode);

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#arrow-board'),
    fx: root.querySelector('#arrow-fx'),
    overlay: root.querySelector('#arrow-overlay'),
    level: root.querySelector('#arrow-level'),
    levelTotal: root.querySelector('#arrow-level-total'),
    left: root.querySelector('#arrow-left'),
    remainingSide: root.querySelector('#arrow-remaining-side'),
    clearedSide: root.querySelector('#arrow-cleared-side'),
    score: root.querySelector('#arrow-score'),
    hint: root.querySelector('#arrow-hint'),
    hintCount: root.querySelector('#arrow-hint-count'),
    hintText: root.querySelector('#arrow-hint-text'),
    progress: root.querySelector('#arrow-progress-fill'),
    restartLevel: root.querySelector('#arrow-restart-level'),
  };
  root.querySelector('.arrow-stage').appendChild(els.overlay);
  els.levelTotal.textContent = levelTotal;

  function updateHud() {
    const left = countArrows(board);
    els.level.textContent = levelIndex + 1;
    els.left.textContent = left;
    els.remainingSide.textContent = left;
    els.clearedSide.textContent = clearedCount;
    els.score.textContent = formatScore(score);
    els.hintCount.textContent = hintsLeft;
    els.hint.disabled = hintsLeft <= 0 || phase !== 'playing';
    els.hint.setAttribute('aria-disabled', String(els.hint.disabled));
    const total = level?.total || 1;
    els.progress.style.width = `${Math.round(((total - left) / total) * 100)}%`;
  }

  function labelFor(r, c, dir) {
    return `第 ${r + 1} 行第 ${c + 1} 列，${DIR_LABEL[dir]}箭头`;
  }

  function renderBoard() {
    els.board.style.setProperty('--arrow-cols', level.size);
    els.board.innerHTML = board
      .map((row, r) =>
        row
          .map((dir, c) => {
            const index = r * board.length + c;
            if (!dir) return `<span class="arrow-cell is-empty" aria-hidden="true"></span>`;
            return `<button class="arrow-cell arrow-cell--${dir}${hintIndex === index ? ' is-hint' : ''}" type="button" data-index="${index}" aria-label="${labelFor(r, c, dir)}">${arrowGlyph(dir)}</button>`;
          })
          .join(''),
      )
      .join('');
    updateHud();
  }

  function clearHint() {
    hintIndex = null;
    if (hintTimer) {
      window.clearTimeout(hintTimer);
      hintTimer = 0;
    }
    root.querySelectorAll('.arrow-cell.is-hint').forEach((cell) => cell.classList.remove('is-hint'));
  }

  function loadLevel(index) {
    levelIndex = index;
    level = buildArrowLevel(mode, levelIndex);
    board = level.board;
    hintsLeft = 2;
    clearedCount = 0;
    phase = 'playing';
    clearHint();
    els.overlay.innerHTML = '';
    els.hintText.textContent = '点一支箭头，它前面没有别的箭头挡路，就会飞出去。';
    renderBoard();
  }

  function showLevelComplete() {
    phase = 'level-clear';
    clearHint();
    const finalLevel = levelIndex >= levelTotal - 1;
    const bonus = 40 + levelIndex * 20;
    score += bonus;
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
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="arrow-result-title">
          <span class="result-card__icon ${finalLevel ? 'is-win' : ''}">${icon(finalLevel ? 'trophy' : 'sparkles', 28)}</span>
          <h2 id="arrow-result-title">${finalLevel ? '整座箭阵都清空了！' : '这一关清空！'}</h2>
          <p class="result-card__desc">${finalLevel ? '每一支箭头都找到了自己的出口。' : '下一关的箭头会更多，先看看边缘有没有能直接飞出去的。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${clearedCount}</strong><span>本关清掉</span></div>
            <div class="result-card__stat"><strong>+${bonus}</strong><span>过关奖励</span></div>
            <div class="result-card__stat"><strong>${levelIndex + 1} / ${levelTotal}</strong><span>关卡</span></div>
          </div>
          <div class="result-card__actions">
            ${
              finalLevel
                ? `<button class="btn btn--coral" type="button" id="arrow-again">再来一局 ${icon('restart', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="arrow-exit">回到游乐场</button>`
                : `<button class="btn btn--coral" type="button" id="arrow-next">下一关 ${icon('arrow-right', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="arrow-retry">重来本关</button>`
            }
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#arrow-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#arrow-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#arrow-next')?.addEventListener('click', () => loadLevel(levelIndex + 1));
    els.overlay.querySelector('#arrow-retry')?.addEventListener('click', () => loadLevel(levelIndex));
    (els.overlay.querySelector('#arrow-next') || els.overlay.querySelector('#arrow-again'))?.focus();
  }

  function spawnFly(dir, index) {
    const cell = els.board.querySelector(`[data-index="${index}"]`);
    if (!cell) return;
    const boardRect = els.board.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    const node = document.createElement('span');
    node.className = `arrow-fly arrow-fly--${dir}`;
    node.innerHTML = arrowGlyph(dir);
    node.style.left = `${rect.left - boardRect.left}px`;
    node.style.top = `${rect.top - boardRect.top}px`;
    node.style.width = `${rect.width}px`;
    node.style.height = `${rect.height}px`;
    els.fx.appendChild(node);
    flying += 1;
    window.setTimeout(() => {
      node.remove();
      flying = Math.max(0, flying - 1);
    }, 520);
  }

  function handleCell(index) {
    if (phase !== 'playing' || paused) return;
    const r = Math.floor(index / board.length);
    const c = index % board.length;
    if (!board[r][c]) return;
    if (!canRemoveArrow(board, r, c)) {
      const cell = els.board.querySelector(`[data-index="${index}"]`);
      cell?.classList.remove('is-shaking');
      if (cell) {
        void cell.offsetWidth;
        cell.classList.add('is-shaking');
        window.setTimeout(() => cell.classList.remove('is-shaking'), 280);
      }
      ctx.playSfx('click');
      ctx.toast('前面还有箭头挡着，先把它们送出去');
      els.hintText.textContent = '这支箭头前面还有别的箭头。先找一支路上没有阻挡的。';
      return;
    }
    const result = removeArrow(board, r, c);
    if (!result.removed) return;
    spawnFly(result.dir, index);
    board = result.board;
    clearedCount += 1;
    score += 10;
    ctx.playSfx('pop');
    clearHint();
    if (countArrows(board) === 0) {
      renderBoard();
      showLevelComplete();
      return;
    }
    renderBoard();
  }

  function showHint() {
    if (phase !== 'playing' || paused || hintsLeft <= 0) return;
    const cells = arrowRemovableCells(board);
    if (!cells.length) {
      ctx.toast('这一局好像没有可走的箭头了，试试重来本关');
      return;
    }
    clearHint();
    const pick = cells[Math.floor(Math.random() * cells.length)];
    hintIndex = pick.r * board.length + pick.c;
    hintsLeft -= 1;
    renderBoard();
    ctx.playSfx('select');
    els.hintText.textContent = '亮起来的那支箭头，现在就能飞出去。';
    hintTimer = window.setTimeout(() => {
      hintIndex = null;
      hintTimer = 0;
      renderBoard();
    }, 3200);
  }

  function onBoardClick(event) {
    const button = event.target.closest('.arrow-cell[data-index]');
    if (!button) return;
    handleCell(Number(button.dataset.index));
  }

  els.board.addEventListener('click', onBoardClick);
  els.hint.addEventListener('click', showHint);
  els.restartLevel.addEventListener('click', () => loadLevel(levelIndex));

  loadLevel(0);

  const handle = {
    destroy() {
      destroyed = true;
      els.board.removeEventListener('click', onBoardClick);
      if (hintTimer) window.clearTimeout(hintTimer);
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
  };
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      mode,
      levelIndex,
      levelTotal,
      score,
      clearedCount,
      hintsLeft,
      phase,
      paused,
      destroyed,
      flying,
      board: board.map((row) => [...row]),
    });
    handle.debugSolveLevel = () => {
      if (phase !== 'playing') return false;
      let guard = 0;
      while (countArrows(board) > 0 && guard < 200) {
        guard += 1;
        const cells = arrowRemovableCells(board);
        if (!cells.length) return false;
        const cell = cells[0];
        const result = removeArrow(board, cell.r, cell.c);
        board = result.board;
        clearedCount += 1;
        score += 10;
      }
      renderBoard();
      if (countArrows(board) === 0) showLevelComplete();
      return true;
    };
  }
  return handle;
}
