import {
  JIELONG_ROUNDS,
  buildJielongGame,
  jielongGain,
  jielongScore,
  jielongShareText,
} from '../logic/jielong.js';
import { icon } from '../lib/icons.js';
import { copyText } from '../lib/clipboard.js';
import { cancelSpeech, toggleSpeech } from '../lib/speech.js';
import { formatScore } from '../lib/utils.js';
import { getLocalDateKey } from '../lib/profile.js';
import { idiomModeNavMarkup } from './idiom-modes.js';

const JIELONG_EASY_SECONDS = 70;
const JIELONG_STANDARD_SECONDS = 60;

function template(seconds) {
  return `
    <div class="jielong-game">
      <div class="play-layout">
        <div class="play-main">
          ${idiomModeNavMarkup('jielong')}
          <section class="stage-wrap jielong-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('clock', 15)} 时间 <strong id="jielong-time">${seconds}</strong>s</span>
                <span class="hud-pill">${icon('star', 15)} 得分 <strong id="jielong-score">0</strong></span>
                <span class="hud-pill">${icon('flame', 15)} 连对 <strong id="jielong-combo">×0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="jielong-round" id="jielong-round">第 1 / ${JIELONG_ROUNDS} 棒</span>
            </div>
            <div class="jielong-board">
              <p class="jielong-eyebrow">${icon('sparkles', 14)} 当前成语</p>
              <div class="jielong-word" id="jielong-word" aria-live="polite"></div>
              <p class="jielong-prompt">下一个成语，要以 <strong id="jielong-tail"></strong> 开头</p>
              <div class="jielong-options" id="jielong-options"></div>
              <div class="jielong-trail" id="jielong-trail" aria-label="已接成语"></div>
            </div>
            <p class="jielong-hint" id="jielong-hint" aria-live="polite">点一个以末字开头的成语，开始计时。</p>
            <div id="jielong-overlay"></div>
          </section>
          <div class="jielong-actions">
            <button class="btn btn--ghost" id="jielong-restart" type="button">${icon('restart', 16)} 重新开始</button>
            <a class="btn btn--ghost" href="#/play/idiom?mode=jielong&daily=${getLocalDateKey()}">${icon('clock', 16)} 每日接龙</a>
            <a class="btn btn--ghost" href="#/play/idiom">${icon('book', 16)} 换回限时拼字</a>
            <p>接错会扣 5 秒并清空连对；挑战 60 秒 / 轻松 70 秒内接完 6 棒过关。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 本局目标</p>
            <div class="jielong-goal">
              <strong>接满 6 棒</strong>
              <span>首尾相连的成语接力</span>
            </div>
            <p class="panel__text">每棒给出一个当前成语和四个候选。选出以当前成语末字开头的那个，接上去，再进入下一棒；挑战 60 秒 / 轻松 70 秒内接完 6 棒过关。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('book', 15)} 怎么玩</p>
            <ul class="jielong-steps">
              <li><span>01</span><p>看当前成语的最后一个字，它必须是下一个成语的第一个字。</p></li>
              <li><span>02</span><p>在 4 个候选里点唯一一个「以这个字开头」的成语；点对 +100 分。</p></li>
              <li><span>03</span><p>连续接对有连对加成（每多一棒 +20 分）；接错 -5 秒并清空连对。</p></li>
              <li><span>04</span><p>第一次点击才开始计时；接满 6 棒或时间用完结算。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先锁定当前成语的末字，再扫 4 个选项的第一个字；不要被首字相近的干扰项带走。接错会扣时间，拿不准时先看清首字。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountJielong(root, ctx) {
  const seconds = ctx.mode === 'easy' ? JIELONG_EASY_SECONDS : JIELONG_STANDARD_SECONDS;
  let game = null;
  let stepIndex = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let combo = 0;
  let score = 0;
  let gains = [];
  let timeLeft = seconds;
  let started = false;
  let paused = false;
  let finished = false;
  let phase = 'playing';
  let checking = false;
  let pending = null;
  let tickId = null;
  let lastTick = 0;
  let wrongIndices = new Set();
  let trail = [];
  let destroyed = false;

  root.innerHTML = template(seconds);
  const els = {
    time: root.querySelector('#jielong-time'),
    score: root.querySelector('#jielong-score'),
    combo: root.querySelector('#jielong-combo'),
    round: root.querySelector('#jielong-round'),
    word: root.querySelector('#jielong-word'),
    tail: root.querySelector('#jielong-tail'),
    options: root.querySelector('#jielong-options'),
    trail: root.querySelector('#jielong-trail'),
    hint: root.querySelector('#jielong-hint'),
    overlay: root.querySelector('#jielong-overlay'),
    restart: root.querySelector('#jielong-restart'),
  };

  function currentStep() {
    return game?.steps[stepIndex] || null;
  }

  function updateHud() {
    els.time.textContent = String(Math.max(0, Math.ceil(timeLeft)));
    els.score.textContent = formatScore(score);
    els.combo.textContent = `×${combo}`;
    els.round.textContent = `第 ${Math.min(JIELONG_ROUNDS, stepIndex + 1)} / ${JIELONG_ROUNDS} 棒`;
  }

  function renderWord() {
    const step = currentStep();
    if (!step) return;
    const chars = [...step.word];
    els.word.innerHTML = chars
      .map((char, index) => `<span class="jielong-char${index === chars.length - 1 ? ' is-tail' : ''}">${char}</span>`)
      .join('');
    els.tail.textContent = step.tail;
  }

  function renderOptions() {
    const step = currentStep();
    if (!step) return;
    els.options.innerHTML = step.options
      .map((word, index) => {
        const disabled = phase !== 'playing' || paused || checking || wrongIndices.has(index);
        const cls = ['jielong-option'];
        if (wrongIndices.has(index)) cls.push('is-wrong');
        return `<button class="${cls.join(' ')}" type="button" data-option="${index}" ${disabled ? 'disabled' : ''} aria-label="候选：${word}">${[...word]
          .map((char, charIndex) => `<span class="${charIndex === 0 ? 'is-head' : ''}">${char}</span>`)
          .join('')}</button>`;
      })
      .join('');
  }

  function renderTrail() {
    if (!trail.length) {
      els.trail.innerHTML = '';
      return;
    }
    els.trail.innerHTML = `<span class="jielong-trail__label">已接</span>${trail
      .map((word) => `<span class="jielong-trail__word">${word}</span>`)
      .join(`<span class="jielong-trail__arrow" aria-hidden="true">→</span>`)}`;
  }

  function renderAll() {
    renderWord();
    renderOptions();
    renderTrail();
    updateHud();
  }

  function tick() {
    if (paused || finished || !started) return;
    const now = performance.now();
    const dt = Math.min(0.5, (now - lastTick) / 1000);
    lastTick = now;
    timeLeft = Math.max(0, timeLeft - dt);
    updateHud();
    if (timeLeft <= 0) finish(false);
  }

  function startClock() {
    if (started) return;
    started = true;
    lastTick = performance.now();
    tickId = window.setInterval(tick, 100);
  }

  function finish(won) {
    if (finished) return;
    finished = true;
    phase = 'done';
    checking = false;
    if (pending) {
      window.clearTimeout(pending);
      pending = null;
    }
    if (tickId) {
      window.clearInterval(tickId);
      tickId = null;
    }
    score = jielongScore({ gains });
    ctx.onFinish(score, won);
    ctx.playSfx(won ? 'win' : 'fail');
    updateHud();
    renderOptions();
    els.overlay.innerHTML = `
      <div class="result-overlay jielong-result-overlay">
        <div class="result-card jielong-result-card" role="dialog" aria-modal="true" aria-labelledby="jielong-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'trophy' : 'book', 28)}</span>
          <p class="eyebrow">JIELONG · ${correctCount} / ${JIELONG_ROUNDS}</p>
          <h2 id="jielong-result-title">${won ? '成语接龙，六棒连成！' : '时间到，接龙停在半路'}</h2>
          <p class="result-card__desc">${won ? '首尾相接，一棒不落。再来一局，试试更短的用时和更高的连对。' : '先看当前成语的末字，再扫选项的第一个字；下一局会换一组成语。'}</p>
          ${trail.length ? `<div class="jielong-result-chain" aria-label="本局已接成语"><b>已接</b>${trail.map((word, index) => `${index ? '<i>→</i>' : ''}<span>${word}</span>`).join('')}</div>` : ''}
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${correctCount} / ${JIELONG_ROUNDS}</strong><span>接对棒数</span></div>
            <div class="result-card__stat"><strong>${wrongCount}</strong><span>接错次数</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(ctx.getBest()?.score || 0, score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="jielong-again">再来一局 ${icon('restart', 16)}</button>
            ${trail.length ? `<button class="btn btn--ghost" type="button" id="jielong-read">${icon('volume', 16)} 朗读成语链</button>` : ''}
            <button class="btn btn--ghost" type="button" id="jielong-share">${icon('sparkles', 16)} 复制战绩</button>
            <a class="btn btn--ghost" href="#/play/idiom">换回限时拼字</a>
            <button class="btn btn--ghost" type="button" id="jielong-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#jielong-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#jielong-read')?.addEventListener('click', () => {
      const result = toggleSpeech(`成语接龙：${trail.join('，')}`);
      if (result === 'unsupported') ctx.toast?.('当前浏览器不支持朗读，可以读一读文字');
      else if (result === 'stopped') ctx.toast?.('已停止朗读');
      else ctx.toast?.('正在朗读成语链…');
    });
    els.overlay.querySelector('#jielong-share')?.addEventListener('click', async () => {
      const text = jielongShareText({ trail, correct: correctCount, wrong: wrongCount, score, daily: Boolean(ctx.dailyDate) });
      const copied = await copyText(text);
      ctx.toast?.(copied ? '已复制接龙战绩，去分享吧' : '复制失败，可以截图分享');
    });
    els.overlay.querySelector('#jielong-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#jielong-again')?.focus({ preventScroll: true });
  }

  function choose(index) {
    if (finished || paused || checking) return;
    const step = currentStep();
    if (!step || index < 0 || index >= step.options.length || wrongIndices.has(index)) return;
    startClock();
    if (step.options[index] === step.answer) {
      checking = true;
      correctCount += 1;
      combo += 1;
      const gain = jielongGain(combo);
      gains.push(gain);
      score = jielongScore({ gains });
      trail = [...trail, step.word];
      wrongIndices = new Set();
      ctx.playSfx('merge');
      els.hint.textContent = `接对了！${step.word} → ${step.answer}${combo > 1 ? ` · 连对 ×${combo}` : ''}`;
      renderAll();
      const button = els.options.querySelector(`[data-option="${index}"]`);
      button?.classList.add('is-correct');
      pending = window.setTimeout(() => {
        pending = null;
        if (destroyed) return;
        if (correctCount >= JIELONG_ROUNDS) {
          finish(true);
          return;
        }
        stepIndex += 1;
        checking = false;
        els.hint.textContent = '接上了，继续看下一棒的末字。';
        renderAll();
      }, 420);
      return;
    }
    wrongCount += 1;
    combo = 0;
    timeLeft = Math.max(0, timeLeft - 5);
    wrongIndices.add(index);
    ctx.playSfx('fail');
    els.hint.textContent = `「${step.options[index]}」不是以「${step.tail}」开头的成语，-5 秒；再想想。`;
    renderAll();
    if (timeLeft <= 0) finish(false);
  }

  function startGame() {
    cancelSpeech();
    game = buildJielongGame(Math.random);
    stepIndex = 0;
    correctCount = 0;
    wrongCount = 0;
    combo = 0;
    score = 0;
    gains = [];
    timeLeft = seconds;
    started = false;
    paused = false;
    finished = false;
    phase = 'playing';
    checking = false;
    wrongIndices = new Set();
    trail = [];
    if (pending) {
      window.clearTimeout(pending);
      pending = null;
    }
    if (tickId) {
      window.clearInterval(tickId);
      tickId = null;
    }
    els.overlay.innerHTML = '';
    els.hint.textContent = '点一个以末字开头的成语，开始计时。';
    renderAll();
  }

  els.options.addEventListener('click', (event) => {
    const button = event.target.closest('[data-option]');
    if (button) choose(Number(button.dataset.option));
  });
  els.restart.addEventListener('click', () => ctx.restart());

  startGame();

  const handle = {
    destroy() {
      destroyed = true;
      if (pending) window.clearTimeout(pending);
      if (tickId) window.clearInterval(tickId);
      cancelSpeech();
    },
    pause() {
      paused = true;
      renderOptions();
    },
    resume() {
      paused = false;
      lastTick = performance.now();
      renderOptions();
    },
  };

  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      mode: ctx.mode,
      seconds,
      steps: game?.steps,
      stepIndex,
      answer: currentStep()?.answer,
      options: currentStep()?.options,
      word: currentStep()?.word,
      tail: currentStep()?.tail,
      correctCount,
      wrongCount,
      combo,
      gains: [...gains],
      score,
      timeLeft,
      started,
      paused,
      finished,
      phase,
      checking,
      wrongIndices: [...wrongIndices],
      trail: [...trail],
    });
    handle.debugSolve = () => {
      const step = currentStep();
      if (!step || finished || checking) return false;
      choose(step.options.indexOf(step.answer));
      return true;
    };
    handle.debugWrong = () => {
      const step = currentStep();
      if (!step || finished || checking) return false;
      const index = step.options.findIndex((word, i) => word !== step.answer && !wrongIndices.has(i));
      if (index < 0) return false;
      choose(index);
      return true;
    };
  }
  return handle;
}
