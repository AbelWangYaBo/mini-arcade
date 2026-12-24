import { icon } from '../lib/icons.js';
import { getItem, setItem } from '../lib/storage.js';
import { formatScore } from '../lib/utils.js';
import {
  chordMinesweeperCell,
  createMinesweeperBoard,
  minesweeperModeConfig,
  minesweeperScore,
  remainingMinesweeperMines,
  revealMinesweeperCell,
  toggleMinesweeperFlag,
} from '../logic/minesweeper.js';

function template() {
  return `
    <div class="minesweeper-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap minesweeper-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="minesweeper-score">0</strong></span>
                <span class="hud-pill">${icon('flame', 15)} 剩余雷 <strong id="minesweeper-mines">0</strong></span>
                <span class="hud-pill">${icon('clock', 15)} 用时 <strong id="minesweeper-time">00:00</strong></span>
                <span class="hud-pill">${icon('grid', 15)} 已翻 <strong id="minesweeper-revealed">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="minesweeper-status" id="minesweeper-status">左键翻开 · 右键插旗</span>
            </div>
            <div class="minesweeper-board-wrap">
              <div class="minesweeper-board" id="minesweeper-board" role="grid" aria-label="扫雷花园棋盘"></div>
              <div id="minesweeper-overlay"></div>
            </div>
            <div class="minesweeper-actions">
              <button class="btn btn--ghost btn--small minesweeper-flag-btn" id="minesweeper-flag-mode" type="button" aria-pressed="false">${icon('target', 15)} 插旗模式 <span id="minesweeper-flag-mode-label">关</span></button>
              <button class="btn btn--ghost btn--small" id="minesweeper-restart" type="button">${icon('restart', 15)} 重新开始</button>
              <p id="minesweeper-hint-text">左键翻开格子；右键插旗。数字表示周围 8 格里有几颗雷。</p>
            </div>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一局</p>
            <div class="minesweeper-goal">
              <div><strong id="minesweeper-total-mines">0</strong><span>雷数</span></div>
              <div><strong id="minesweeper-progress">0%</strong><span>已翻开</span></div>
            </div>
            <p class="panel__text">第一次翻开的格子一定是安全的，并且会打开一片空白区域。把所有安全格都翻开就赢了；踩到雷就结束。</p>
            <p class="panel__text minesweeper-record" id="minesweeper-record"></p>
            <p class="panel__text minesweeper-noguess" id="minesweeper-noguess"></p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="minesweeper-steps">
              <li><span>01</span><p>左键点格子翻开；右键（或打开插旗模式后左键）插旗标记你认为是雷的格子。</p></li>
              <li><span>02</span><p>数字表示它周围 8 格里有几颗雷；空白 0 会自动扩散。</p></li>
              <li><span>03</span><p>当已翻开的数字周围旗子数等于数字时，再点这个数字可以一次翻开周围其余格子（和弦）。</p></li>
              <li><span>04</span><p>把所有非雷格子翻开即胜利；用时越短，得分越高。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先翻开边角，空白区域会很快展开。看到「1」时，如果它周围只剩一个没翻的格子，那通常就是雷。</p>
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

export function mountMinesweeper(root, ctx) {
  const config = minesweeperModeConfig(ctx.mode);
  const board = createMinesweeperBoard(ctx.mode, Math.random);
  let elapsed = 0;
  let score = 0;
  let flagMode = false;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let finished = false;
  const storedBestTime = getItem('arcade-minesweeper-best-time');
  let bestTime = storedBestTime === null ? null : Number(storedBestTime);
  if (!Number.isFinite(bestTime)) bestTime = null;
  let timerId = 0;

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#minesweeper-board'),
    overlay: root.querySelector('#minesweeper-overlay'),
    score: root.querySelector('#minesweeper-score'),
    mines: root.querySelector('#minesweeper-mines'),
    time: root.querySelector('#minesweeper-time'),
    revealed: root.querySelector('#minesweeper-revealed'),
    status: root.querySelector('#minesweeper-status'),
    flagMode: root.querySelector('#minesweeper-flag-mode'),
    flagModeLabel: root.querySelector('#minesweeper-flag-mode-label'),
    restart: root.querySelector('#minesweeper-restart'),
    hintText: root.querySelector('#minesweeper-hint-text'),
    totalMines: root.querySelector('#minesweeper-total-mines'),
    progress: root.querySelector('#minesweeper-progress'),
    record: root.querySelector('#minesweeper-record'),
    noGuess: root.querySelector('#minesweeper-noguess'),
  };

  function currentScore(won = false) {
    return minesweeperScore({ seconds: elapsed, mode: ctx.mode, won });
  }

  function updateHud() {
    const total = board.rows * board.cols;
    const safeTotal = total - board.mineTotal;
    // Once the round is finished, keep the final score (which includes the
    // win bonus) in sync with the best/daily record instead of recalculating
    // the live score without the bonus.
    if (!finished) score = currentScore(false);
    els.score.textContent = formatScore(score);
    els.mines.textContent = String(remainingMinesweeperMines(board));
    els.time.textContent = formatTime(elapsed);
    els.revealed.textContent = `${board.revealedCount} / ${safeTotal}`;
    els.totalMines.textContent = String(board.mineTotal);
    els.progress.textContent = `${Math.round((board.revealedCount / safeTotal) * 100)}%`;
    els.flagMode.setAttribute('aria-pressed', String(flagMode));
    els.flagModeLabel.textContent = flagMode ? '开' : '关';
    els.flagMode.classList.toggle('is-active', flagMode);
    els.status.textContent = paused
      ? '已暂停'
      : board.status === 'won'
        ? '扫雷完成'
        : board.status === 'lost'
          ? '踩到雷了'
          : flagMode
            ? '插旗模式 · 点格子插旗'
            : '左键翻开 · 右键插旗';
    if (els.record) {
      const best = ctx.getBest();
      const plays = Number(best?.plays) || 0;
      const wins = Number(best?.wins) || 0;
      const rate = plays ? `${Math.round((wins / plays) * 100)}%` : '—';
      els.record.textContent = `战绩：${wins} 胜 / ${plays} 局 · 胜率 ${rate}${bestTime !== null ? ` · 最佳时间 ${formatTime(bestTime)}` : ''}`;
    }
    if (els.noGuess) {
      els.noGuess.textContent =
        board.noGuess === null
          ? '无猜检测：首点后会验证本局能否纯逻辑解开。'
          : board.noGuess
            ? '无猜保证：本局首点后可纯逻辑解开。'
            : '本局需要一点猜测，祝你好运。';
      els.noGuess.classList.toggle('is-good', board.noGuess === true);
    }
  }

  function renderBoard() {
    els.board.style.setProperty('--cols', String(board.cols));
    els.board.innerHTML = board.cells
      .map((cell) => {
        const classes = ['minesweeper-cell'];
        if (cell.revealed) classes.push('is-revealed');
        if (cell.flagged && !cell.revealed) classes.push('is-flag');
        if (cell.revealed && cell.mine) classes.push('is-mine');
        if (cell.index === board.exploded) classes.push('is-exploded');
        if (cell.revealed && !cell.mine && cell.adjacent > 0) classes.push(`n${cell.adjacent}`);
        if (board.status === 'lost' && cell.flagged && !cell.mine) classes.push('is-wrong');
        if (board.status === 'lost' && cell.mine && !cell.revealed && cell.index !== board.exploded) classes.push('is-mine-hidden');
        const row = Math.floor(cell.index / board.cols) + 1;
        const col = (cell.index % board.cols) + 1;
        let content = '';
        if (cell.revealed) content = cell.mine ? '✹' : cell.adjacent > 0 ? String(cell.adjacent) : '';
        else if (cell.flagged) content = '⚑';
        else if (board.status === 'lost' && cell.mine) content = '✹';
        const label = `第 ${row} 行第 ${col} 列，${cell.revealed ? (cell.mine ? '雷' : `数字 ${cell.adjacent}`) : cell.flagged ? '已插旗' : '未翻开'}`;
        return `<button class="${classes.join(' ')}" type="button" role="gridcell" data-cell="${cell.index}" aria-label="${label}">${content}</button>`;
      })
      .join('');
  }

  function finish(won) {
    if (finished) return;
    finished = true;
    phase = won ? 'won' : 'lost';
    score = currentScore(won);
    if (won && (bestTime === null || elapsed < bestTime)) {
      bestTime = elapsed;
      setItem('arcade-minesweeper-best-time', String(bestTime));
    }
    ctx.onFinish(score, won);
    ctx.playSfx(won ? 'win' : 'fail');
    updateHud();
    const total = board.rows * board.cols;
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="minesweeper-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'trophy' : 'flame', 28)}</span>
          <h2 id="minesweeper-result-title">${won ? '扫雷完成！' : '踩到雷了'}</h2>
          <p class="result-card__desc">${won ? '所有安全格都翻开了。下一次试试更快一点。' : '先别急，第一次翻开的格子一定是安全的；用数字慢慢排除。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${formatTime(elapsed)}</strong><span>用时</span></div>
            <div class="result-card__stat"><strong>${board.revealedCount} / ${total - board.mineTotal}</strong><span>安全格</span></div>
            <div class="result-card__stat"><strong>${board.mineTotal}</strong><span>雷数</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="minesweeper-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="minesweeper-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#minesweeper-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#minesweeper-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#minesweeper-again')?.focus();
  }

  function doReveal(index) {
    if (paused || finished || board.status !== 'playing') return;
    const result = revealMinesweeperCell(board, index);
    if (!result.changed) return;
    renderBoard();
    updateHud();
    if (result.status === 'lost') finish(false);
    else if (result.status === 'won') finish(true);
    else ctx.playSfx('click');
  }

  function doFlag(index) {
    if (paused || finished || board.status !== 'playing') return;
    const result = toggleMinesweeperFlag(board, index);
    if (!result.changed) return;
    renderBoard();
    updateHud();
    ctx.playSfx('click');
  }

  function onBoardClick(event) {
    const button = event.target.closest('[data-cell]');
    if (!button) return;
    const index = Number(button.dataset.cell);
    const cell = board.cells[index];
    if (flagMode) {
      if (cell.revealed) return;
      doFlag(index);
      return;
    }
    if (cell.revealed) {
      if (cell.adjacent > 0 && board.status === 'playing') {
        const result = chordMinesweeperCell(board, index);
        if (result.changed) {
          renderBoard();
          updateHud();
          if (result.status === 'lost') finish(false);
          else if (result.status === 'won') finish(true);
          else ctx.playSfx('click');
        }
      }
      return;
    }
    doReveal(index);
  }

  function onBoardContextMenu(event) {
    const button = event.target.closest('[data-cell]');
    if (!button) return;
    event.preventDefault();
    doFlag(Number(button.dataset.cell));
  }

  function onKeyDown(event) {
    if (paused || finished || destroyed) return;
    if (event.key === 'f' || event.key === 'F') {
      flagMode = !flagMode;
      updateHud();
    }
  }

  els.board.addEventListener('click', onBoardClick);
  els.board.addEventListener('contextmenu', onBoardContextMenu);
  window.addEventListener('keydown', onKeyDown);
  els.flagMode.addEventListener('click', () => {
    flagMode = !flagMode;
    updateHud();
  });
  els.restart.addEventListener('click', () => ctx.restart());

  timerId = window.setInterval(() => {
    if (destroyed || paused || finished) return;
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
      els.board.removeEventListener('contextmenu', onBoardContextMenu);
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
      mode: board.mode,
      rows: board.rows,
      cols: board.cols,
      mineTotal: board.mineTotal,
      generated: board.generated,
      noGuess: board.noGuess,
      firstClick: board.firstClick,
      revealedCount: board.revealedCount,
      flags: board.flags,
      status: board.status,
      exploded: board.exploded,
      elapsed,
      score,
      flagMode,
      paused,
      finished,
      cells: board.cells.map((cell) => ({ ...cell })),
    });
    handle.debugReveal = (index) => doReveal(Number(index));
    handle.debugFlag = (index) => doFlag(Number(index));
    handle.debugWin = () => {
      if (finished || board.status !== 'playing') return;
      if (!board.generated) revealMinesweeperCell(board, 0);
      for (const cell of board.cells) {
        if (!cell.mine && !cell.revealed) revealMinesweeperCell(board, cell.index);
      }
      renderBoard();
      updateHud();
      if (board.status === 'won') finish(true);
    };
  }
  return handle;
}
