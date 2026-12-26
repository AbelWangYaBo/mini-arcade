import {
  FEIHUA_ROUNDS,
  FEIHUA_SIZE,
  buildFeihuaPuzzle,
  feihuaNeighbors,
  feihuaPathMatches,
  feihuaScore,
  feihuaShareText,
} from '../logic/feihua.js';
import { icon } from '../lib/icons.js';
import { copyText } from '../lib/clipboard.js';
import { formatScore } from '../lib/utils.js';
import { getLocalDateKey } from '../lib/profile.js';
import { poemSpeechText } from '../logic/daily-poem.js';
import { idiomModeNavMarkup } from './idiom-modes.js';

function template() {
  return `
    <div class="feihua-game">
      <div class="play-layout">
        <div class="play-main">
          ${idiomModeNavMarkup('feihua')}
          <section class="stage-wrap feihua-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('sparkles', 15)} 飞花令 <strong id="feihua-keyword">月</strong></span>
                <span class="hud-pill">${icon('book', 15)} 五言诗句 <strong>5</strong> 字</span>
                <span class="hud-pill">${icon('star', 15)} 得分 <strong id="feihua-score">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="feihua-round" id="feihua-round">第 1 / ${FEIHUA_ROUNDS} 句</span>
            </div>
            <div class="feihua-board-wrap">
              <div class="feihua-keyword">
                <span>含「<strong id="feihua-keyword-big">月</strong>」的五言诗句</span>
                <small>按相邻格连出这一句</small>
              </div>
              <div class="feihua-slots" id="feihua-slots" aria-label="已连出的字"></div>
              <div class="feihua-grid" id="feihua-grid" role="grid" aria-label="飞花令字阵"></div>
              <div class="feihua-reveal" id="feihua-reveal" hidden></div>
            </div>
            <p class="feihua-hint" id="feihua-hint" aria-live="polite">从任意一格开始，按上下左右或斜角相邻格依次连出五言诗句。</p>
            <div id="feihua-overlay"></div>
          </section>
          <div class="feihua-actions">
            <button class="btn btn--ghost" id="feihua-hint-btn" type="button">${icon('sparkles', 16)} 提示下一步</button>
            <button class="btn btn--ghost" id="feihua-clear-btn" type="button">${icon('restart', 16)} 清空重连</button>
            <button class="btn btn--ghost" id="feihua-restart" type="button">${icon('restart', 16)} 重新开局</button>
            <a class="btn btn--ghost" href="#/play/idiom?mode=feihua&daily=${getLocalDateKey()}">${icon('clock', 16)} 每日飞花令</a>
            <a class="btn btn--ghost" href="#/play/idiom">${icon('book', 16)} 换回限时拼字</a>
            <p>连字可以走横、竖、斜 8 个方向；同一个字不能重复使用。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 本局目标</p>
            <div class="feihua-goal">
              <strong>连出 5 句诗</strong>
              <span>字阵里藏着五言诗句</span>
            </div>
            <p class="panel__text">每局 5 句。先看关键字，再从任意一格出发，按 8 方向相邻把 5 个字连成一句完整的五言诗；连对会展开整首诗。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('book', 15)} 怎么玩</p>
            <ul class="feihua-steps">
              <li><span>01</span><p>看关键字：要连出的诗句里一定含有这个字。</p></li>
              <li><span>02</span><p>从任意一格开始，按上下左右或斜角相邻格依次点字；5 个字自动判断。</p></li>
              <li><span>03</span><p>点已选中的格子可以回退到那里；连错会自动清空，可以重新试。</p></li>
              <li><span>04</span><p>每局 5 句；提示会亮出下一格，但会扣一点分。连对后展开整首诗，读完点「下一句」。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先找关键字在格子里出现的位置，再想哪一句五言诗含有它；很多诗里「月」「山」「风」「花」会反复出现。连错时留意刚才有没有走过相邻的字。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountFeihua(root, ctx) {
  let roundIndex = 0;
  let puzzle = null;
  let selected = [];
  let solvedRounds = 0;
  let solvedLines = [];
  let hintsUsed = 0;
  let score = 0;
  let phase = 'playing';
  let finished = false;
  let paused = false;
  let hintCell = -1;
  let usedLines = new Set();
  let pending = null;

  root.innerHTML = template();
  const els = {
    keyword: root.querySelector('#feihua-keyword'),
    keywordBig: root.querySelector('#feihua-keyword-big'),
    round: root.querySelector('#feihua-round'),
    score: root.querySelector('#feihua-score'),
    slots: root.querySelector('#feihua-slots'),
    grid: root.querySelector('#feihua-grid'),
    reveal: root.querySelector('#feihua-reveal'),
    hint: root.querySelector('#feihua-hint'),
    overlay: root.querySelector('#feihua-overlay'),
    hintBtn: root.querySelector('#feihua-hint-btn'),
    clearBtn: root.querySelector('#feihua-clear-btn'),
    restart: root.querySelector('#feihua-restart'),
  };

  function updateHud() {
    els.keyword.textContent = puzzle?.keyword || '';
    els.keywordBig.textContent = puzzle?.keyword || '';
    els.round.textContent = `第 ${Math.min(FEIHUA_ROUNDS, roundIndex + 1)} / ${FEIHUA_ROUNDS} 句`;
    score = feihuaScore({ rounds: solvedRounds, hints: hintsUsed });
    els.score.textContent = formatScore(score);
    els.hintBtn.disabled = finished || paused || phase !== 'playing';
    els.clearBtn.disabled = finished || paused || phase !== 'playing';
  }

  function renderSlots() {
    els.slots.innerHTML = Array.from({ length: FEIHUA_SIZE }, (_, index) => {
      const cell = selected[index];
      if (cell === undefined) return `<span class="feihua-slot is-empty" aria-hidden="true">${index + 1}</span>`;
      return `<span class="feihua-slot is-filled">${puzzle.grid[cell]}</span>`;
    }).join('');
  }

  function renderGrid() {
    els.grid.innerHTML = puzzle.grid
      .map((char, index) => {
        const order = selected.indexOf(index);
        const classes = ['feihua-cell'];
        if (order >= 0) classes.push('is-selected');
        if (order === selected.length - 1 && selected.length) classes.push('is-last');
        if (index === hintCell) classes.push('is-hint');
        return `<button class="${classes.join(' ')}" type="button" data-cell="${index}" role="gridcell" aria-label="第 ${Math.floor(index / FEIHUA_SIZE) + 1} 行第 ${(index % FEIHUA_SIZE) + 1} 列，${char}${order >= 0 ? `，已选第 ${order + 1} 个` : ''}" ${phase !== 'playing' || paused ? 'disabled' : ''}>${char}${order >= 0 ? `<small>${order + 1}</small>` : ''}</button>`;
      })
      .join('');
  }

  function renderAll() {
    renderSlots();
    renderGrid();
    updateHud();
  }

  function startPuzzle() {
    if (finished) return;
    window.speechSynthesis?.cancel?.();
    puzzle = buildFeihuaPuzzle(Math.random, usedLines);
    usedLines.add(`${puzzle.title}::${puzzle.author}::${puzzle.lineIndex}`);
    selected = [];
    hintCell = -1;
    phase = 'playing';
    els.reveal.hidden = true;
    els.reveal.innerHTML = '';
    els.overlay.innerHTML = '';
    els.hint.textContent = '从任意一格开始，按上下左右或斜角相邻格依次连出五言诗句。';
    renderAll();
  }

  function clearSelection(message = '已清空，可以重新连。') {
    selected = [];
    hintCell = -1;
    els.hint.textContent = message;
    renderAll();
  }

  function shakeAndClear() {
    els.grid.classList.add('is-shaking');
    els.hint.textContent = '这 5 个字还不对：顺序或路线不对，再试一次。';
    ctx.playSfx('fail');
    pending = window.setTimeout(() => {
      pending = null;
      if (!destroyed) {
        els.grid.classList.remove('is-shaking');
        selected = [];
        hintCell = -1;
        renderAll();
      }
    }, 420);
  }

  let destroyed = false;
  function revealPoem() {
    phase = 'reveal';
    solvedLines = [...solvedLines, puzzle.line];
    score = feihuaScore({ rounds: solvedRounds, hints: hintsUsed });
    els.reveal.hidden = false;
    els.reveal.innerHTML = `
      <div class="feihua-poem-card">
        <p class="eyebrow">${icon('sparkles', 14)} 连对了</p>
        <h3>《${puzzle.title}》<small>${puzzle.author}</small></h3>
        <div class="feihua-poem-lines">
          ${puzzle.lines
            .map(
              (line, index) =>
                `<span class="${index === puzzle.lineIndex ? 'is-answer' : ''}">${line}${index % 2 === 0 ? '，' : '。'}</span>`,
            )
            .join('')}
        </div>
        <div class="feihua-poem-actions">
          <button class="btn btn--ghost btn--small" type="button" id="feihua-read">${icon('volume', 15)} 朗读全诗</button>
          <button class="btn btn--coral" type="button" id="feihua-next">${solvedRounds >= FEIHUA_ROUNDS ? '看看本局成绩' : '下一句'} ${icon('arrow-right', 16)}</button>
        </div>
      </div>
    `;
    els.reveal.querySelector('#feihua-read')?.addEventListener('click', () => {
      const synth = window.speechSynthesis;
      if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') {
        ctx.toast?.('当前浏览器不支持朗读，可以读一读文字');
        return;
      }
      if (synth.speaking || synth.pending) {
        synth.cancel();
        ctx.toast?.('已停止朗读');
        return;
      }
      const utterance = new SpeechSynthesisUtterance(poemSpeechText(puzzle));
      utterance.lang = 'zh-CN';
      utterance.rate = 0.86;
      const voices = synth.getVoices?.() || [];
      const zhVoice = voices.find((voice) => /^zh(-|_)?(CN|Hans)/i.test(voice.lang)) || voices.find((voice) => /^zh/i.test(voice.lang));
      if (zhVoice) utterance.voice = zhVoice;
      synth.cancel();
      synth.speak(utterance);
      ctx.toast?.('正在朗读这一首…');
    });
    els.reveal.querySelector('#feihua-next')?.addEventListener('click', () => {
      if (solvedRounds >= FEIHUA_ROUNDS) {
        finish();
        return;
      }
      roundIndex += 1;
      startPuzzle();
    });
    els.reveal.querySelector('#feihua-next')?.focus();
    ctx.playSfx('sparkle');
    renderAll();
  }

  function finish() {
    if (finished) return;
    finished = true;
    phase = 'done';
    window.speechSynthesis?.cancel?.();
    els.reveal.hidden = true;
    els.reveal.innerHTML = '';
    score = feihuaScore({ rounds: solvedRounds, hints: hintsUsed });
    ctx.onFinish(score, solvedRounds >= FEIHUA_ROUNDS);
    ctx.playSfx('win');
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay feihua-result-overlay">
        <div class="result-card feihua-result-card" role="dialog" aria-modal="true" aria-labelledby="feihua-result-title">
          <span class="result-card__icon is-win">${icon('trophy', 28)}</span>
          <p class="eyebrow">FEIHUA · ${solvedRounds} / ${FEIHUA_ROUNDS}</p>
          <h2 id="feihua-result-title">飞花令，五句连成！</h2>
          <p class="result-card__desc">关键字、相邻格、五言诗——这一局都接上了。再开一局，换一批诗句和关键字。</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${solvedRounds} / ${FEIHUA_ROUNDS}</strong><span>连对诗句</span></div>
            <div class="result-card__stat"><strong>${hintsUsed}</strong><span>使用提示</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(ctx.getBest()?.score || 0, score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="feihua-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="feihua-share">${icon('sparkles', 16)} 复制战绩</button>
            <a class="btn btn--ghost" href="#/play/idiom">换回限时拼字</a>
            <button class="btn btn--ghost" type="button" id="feihua-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#feihua-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#feihua-share')?.addEventListener('click', async () => {
      const text = feihuaShareText({ lines: solvedLines, solved: solvedRounds, score, hints: hintsUsed, daily: Boolean(ctx.dailyDate) });
      const copied = await copyText(text);
      ctx.toast?.(copied ? '已复制飞花令战绩，去分享吧' : '复制失败，可以截图分享');
    });
    els.overlay.querySelector('#feihua-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#feihua-again')?.focus({ preventScroll: true });
  }

  function onCell(cell) {
    if (finished || paused || phase !== 'playing') return;
    const existing = selected.indexOf(cell);
    if (existing >= 0) {
      selected = selected.slice(0, existing);
      hintCell = -1;
      ctx.playSfx('select');
      els.hint.textContent = '已回退到这一步，继续连下一个字。';
      renderAll();
      return;
    }
    if (selected.length && !feihuaNeighbors(selected[selected.length - 1], FEIHUA_SIZE).includes(cell)) {
      selected = [cell];
      hintCell = -1;
      els.hint.textContent = '从新的一格重新开始；要连下一个字，必须和上一个字相邻。';
      ctx.playSfx('click');
      renderAll();
      return;
    }
    selected.push(cell);
    hintCell = -1;
    ctx.playSfx('click');
    els.hint.textContent = selected.length === FEIHUA_SIZE
      ? '五个字连好了，正在看是不是一句诗…'
      : `已连 ${selected.length} / ${FEIHUA_SIZE} 个字；继续找相邻的下一字。`;
    renderAll();
    if (selected.length === FEIHUA_SIZE) {
      if (feihuaPathMatches(puzzle, selected)) {
        solvedRounds += 1;
        els.hint.textContent = '连对了！这是一句真实的五言诗。';
        ctx.playSfx('merge');
        revealPoem();
      } else {
        shakeAndClear();
      }
    }
  }

  function showHint() {
    if (finished || paused || phase !== 'playing') return;
    hintsUsed += 1;
    const isPrefix = selected.every((cell, index) => puzzle.path[index] === cell);
    hintCell = isPrefix ? puzzle.path[selected.length] : puzzle.path[0];
    if (!isPrefix) {
      selected = [];
      els.hint.textContent = '提示：从闪动的那一格重新开始连。';
    } else {
      els.hint.textContent = `提示：第 ${selected.length + 1} 个字在闪动的格子里。`;
    }
    ctx.playSfx('sparkle');
    renderAll();
  }

  els.grid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cell]');
    if (button) onCell(Number(button.dataset.cell));
  });
  els.hintBtn.addEventListener('click', showHint);
  els.clearBtn.addEventListener('click', () => {
    if (finished || paused || phase !== 'playing') return;
    clearSelection();
    ctx.playSfx('select');
  });
  els.restart.addEventListener('click', () => ctx.restart());

  startPuzzle();

  const handle = {
    destroy() {
      destroyed = true;
      if (pending) window.clearTimeout(pending);
    },
    pause() {
      paused = true;
      updateHud();
      renderGrid();
    },
    resume() {
      paused = false;
      updateHud();
      renderGrid();
    },
  };

  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      keyword: puzzle?.keyword,
      line: puzzle?.line,
      title: puzzle?.title,
      author: puzzle?.author,
      grid: puzzle?.grid,
      path: puzzle?.path,
      selected: [...selected],
      roundIndex,
      solvedRounds,
      hintsUsed,
      score,
      phase,
      finished,
      paused,
      hintCell,
    });
    handle.debugSolve = () => {
      if (finished || phase !== 'playing') return false;
      selected = [...puzzle.path];
      solvedRounds += 1;
      els.hint.textContent = '连对了！这是一句真实的五言诗。';
      renderAll();
      revealPoem();
      return true;
    };
  }
  return handle;
}
