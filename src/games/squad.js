import {
  SQUAD_BASE_X,
  SQUAD_LANES,
  SQUAD_MAX_LEVEL,
  SQUAD_SLOTS,
  SQUAD_SKILLS,
  SQUAD_TOTAL_WAVES,
  SQUAD_UNITS,
  SQUAD_UPGRADES,
  activateSquadSkill,
  applySquadUpgrade,
  buildSquadWave,
  canMergeSquadUnits,
  createSquadState,
  getSquadRecruitCost,
  generateSquadWavePlan,
  getSquadUnitName,
  getSquadUnitStats,
  getSquadUpgradeChoices,
  getSquadWaveBonus,
  makeSquadEnemy,
  makeSquadUnit,
  squadScore,
  squadWaveSummaryFromPlan,
} from '../logic/squad.js';
import { icon } from '../lib/icons.js';
import { getQaGameSpeed } from '../lib/qa.js';
import { clamp, formatScore } from '../lib/utils.js';

const MAX_WAVE = SQUAD_TOTAL_WAVES;
const CANVAS_W = 1000;
const CANVAS_H = 600;

const ENEMY_COLORS = {
  slime: { body: '#83bb99', dark: '#3e6e58', belly: '#c8e0b6', eye: '#1e382b' },
  runner: { body: '#e18564', dark: '#8d3e2b', belly: '#f5c5a7', eye: '#482215' },
  brute: { body: '#c7a166', dark: '#6f5127', belly: '#ebd3a3', eye: '#3a2a14' },
  boss: { body: '#6a9b82', dark: '#1f3f33', belly: '#a8c9b0', eye: '#f4d36d' },
};

function unitSvg(type) {
  if (type === 'shield') {
    return `
      <svg class="unit-art" viewBox="0 0 64 64" aria-hidden="true">
        <ellipse cx="32" cy="58" rx="19" ry="4" fill="rgba(22,42,30,.16)" />
        <path d="M16 45C16 30 24 23 32 23C40 23 48 30 48 45L43 57H21Z" fill="#c96b47" />
        <path d="M22 44H42V57H22Z" fill="#9e4d33" opacity=".55" />
        <circle cx="32" cy="29" r="12.5" fill="#f4e5c6" />
        <path d="M18 29C18 14 45 14 46 29C41 24 38 23 32 23C26 23 23 24 18 29Z" fill="#d9caa7" stroke="#7c6c4d" stroke-width="1.5" />
        <path d="M30 12H34V21H30Z" fill="#2f5b45" />
        <path d="M34 13H44L39 17L44 21H34Z" fill="#e9bf57" />
        <circle cx="27" cy="31" r="1.5" fill="#2c2a20" /><circle cx="37" cy="31" r="1.5" fill="#2c2a20" />
        <path d="M29 36Q32 38 35 36" fill="none" stroke="#735c3c" stroke-width="1.4" stroke-linecap="round" />
        <path d="M40 38C52 37 53 48 52 51C50 58 43 60 41 60C33 56 32 50 32 47C33 41 36 39 40 38Z" fill="#c7d3af" stroke="#586f5c" stroke-width="2" />
        <path d="M40 43C46 42 46 48 45 51C44 54 42 55 41 55C36 52 36 49 36 47C36 44 38 43 40 43Z" fill="#f6edd5" />
        <path d="M40 45V52M36.5 48.5H43.5" stroke="#b38a43" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    `;
  }
  if (type === 'archer') {
    return `
      <svg class="unit-art" viewBox="0 0 64 64" aria-hidden="true">
        <ellipse cx="32" cy="58" rx="17" ry="4" fill="rgba(22,42,30,.16)" />
        <path d="M20 45C20 34 25 27 32 27C39 27 44 34 44 45L42 57H22Z" fill="#d77d52" />
        <path d="M18 44L14 55H23Z" fill="#9d4a32" />
        <circle cx="32" cy="28" r="11.5" fill="#f2e2c0" />
        <path d="M20 29C20 14 44 14 44 29C39 22 37 22 32 22C27 22 25 22 20 29Z" fill="#eadcbb" stroke="#877653" stroke-width="1.4" />
        <path d="M21 30C18 37 20 41 23 45L27 37Z" fill="#eadcbb" />
        <circle cx="27" cy="31" r="1.5" fill="#2d2a1f" /><circle cx="37" cy="31" r="1.5" fill="#2d2a1f" />
        <path d="M29 36Q32 38 35 36" fill="none" stroke="#755d3c" stroke-width="1.4" stroke-linecap="round" />
        <path d="M46 28C55 31 56 44 49 51" fill="none" stroke="#7b5b31" stroke-width="2.4" stroke-linecap="round" />
        <path d="M46 28L49 51" fill="none" stroke="#d6b77c" stroke-width="1.1" stroke-linecap="round" />
        <path d="M43 39H57" stroke="#8a6637" stroke-width="1.5" stroke-linecap="round" />
        <path d="M55 36L59 39L55 42Z" fill="#e9bf57" />
        <path d="M22 43C18 41 15 38 15 34C20 36 23 38 25 42Z" fill="#9a5536" />
      </svg>
    `;
  }
  return `
    <svg class="unit-art" viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="58" rx="18" ry="4" fill="rgba(22,42,30,.16)" />
      <path d="M19 46C19 36 24 28 32 28C40 28 45 36 45 46L43 58H21Z" fill="#4f8265" />
      <path d="M25 45H39L42 58H22Z" fill="#2f5b45" opacity=".55" />
      <circle cx="32" cy="30" r="10.5" fill="#f2e4c7" />
      <path d="M24 24C26 11 38 11 41 24C36 20 29 20 24 24Z" fill="#2f5b45" />
      <path d="M25 22H40" stroke="#e9bf57" stroke-width="2.2" stroke-linecap="round" />
      <circle cx="28" cy="31" r="1.5" fill="#2d2a1f" /><circle cx="36" cy="31" r="1.5" fill="#2d2a1f" />
      <path d="M29 36Q32 38 35 36" fill="none" stroke="#735d3c" stroke-width="1.4" stroke-linecap="round" />
      <path d="M46 26L49 57" stroke="#8e6d3e" stroke-width="2.2" stroke-linecap="round" />
      <circle cx="46" cy="24" r="7" fill="#e9bf57" />
      <path d="M46 17C49 20 51 22 49 27C48 30 45 31 43 29C41 26 44 23 46 17Z" fill="#ef7c49" />
      <circle cx="46" cy="24" r="2.4" fill="#fff1b4" />
      <circle cx="55" cy="21" r="1.4" fill="#e9bf57" /><circle cx="38" cy="16" r="1" fill="#e9bf57" />
    </svg>
  `;
}

function unitTokenMarkup(unit) {
  const pct = clamp((unit.hp / unit.maxHp) * 100, 0, 100);
  return `
    <span class="unit-token unit-token--${unit.type}">
      <span class="unit-token__art">${unitSvg(unit.type)}</span>
      <span class="unit-token__level">${unit.level}</span>
      <span class="unit-token__hp" aria-hidden="true"><i style="width:${pct}%"></i></span>
    </span>
  `;
}

function template() {
  return `
    <div class="squad-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap squad-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('heart', 15)} 营地 <strong id="squad-hp">14</strong><span class="squad-hp-max">/<span id="squad-hp-max">14</span></span></span>
                <span class="hud-pill">${icon('flag', 15)} 第 <strong id="squad-wave">1</strong>/${MAX_WAVE} 波</span>
                <span class="hud-pill">${icon('bolt', 15)} 战鼓 <strong id="squad-energy">10</strong></span>
                <span class="hud-pill">${icon('swords', 15)} 击杀 <strong id="squad-kills">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <button class="pill-btn squad-speed-btn" id="squad-speed" type="button" aria-label="切换战斗速度">2× 速度</button>
            </div>
            <div class="squad-arena-wrap" id="squad-arena-wrap">
              <canvas class="squad-canvas" id="squad-canvas" aria-label="进化小兵战场"></canvas>
              <div class="squad-slots" id="squad-slots"></div>
              <div class="squad-arena-banner" id="squad-banner" aria-live="polite"></div>
              <div id="squad-overlay"></div>
            </div>
            <div class="squad-bench-wrap">
              <div class="squad-bench-head">
                <div>
                  <p class="panel__eyebrow">${icon('layers', 15)} 待命营地</p>
                  <p>点击或拖动小兵到战场；相同兵种、同阶可合成。</p>
                </div>
                <span class="squad-selected-label" id="squad-selected-label"></span>
              </div>
              <div class="squad-bench" id="squad-bench"></div>
            </div>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel squad-mission">
            <p class="panel__eyebrow">${icon('target', 15)} 作战面板</p>
            <div class="squad-mission__row">
              <span>第 <strong id="squad-wave-side">1</strong> / ${MAX_WAVE} 波</span>
              <span class="squad-phase" id="squad-phase-label">布阵阶段</span>
            </div>
            <button class="btn btn--coral squad-start-btn" id="squad-start" type="button">${icon('swords', 18)} 迎战第 1 波</button>
            <div class="squad-wave-preview" id="squad-wave-preview"></div>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('plus', 15)} 招募新兵</p>
            <div class="squad-recruit" id="squad-recruit"></div>
            <p class="panel__text squad-recruit-hint" id="squad-recruit-hint">用战鼓招募新兵，新兵会先进入待命营地。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 已获得战利品</p>
            <div class="squad-buffs" id="squad-buffs"></div>
          </section>
          <section class="panel squad-skill-panel">
            <p class="panel__eyebrow">${icon('bolt', 15)} 指挥技能</p>
            <div class="squad-skills" id="squad-skills"></div>
            <p class="panel__text">战斗中可用：流星火雨清场，寒霜钟减速，营火回血。每个技能有独立冷却。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function seededRng(seed = 20261223) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function buildBackground() {
  const bg = document.createElement('canvas');
  bg.width = CANVAS_W;
  bg.height = CANVAS_H;
  const g = bg.getContext('2d');
  const rng = seededRng(8931);

  const sky = g.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#eff4e4');
  sky.addColorStop(0.55, '#e1ecd6');
  sky.addColorStop(1, '#d0e1c3');
  g.fillStyle = sky;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Soft hills in the distance.
  g.fillStyle = 'rgba(190, 214, 186, 0.55)';
  g.beginPath();
  g.ellipse(220, 22, 420, 125, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(173, 205, 171, 0.38)';
  g.beginPath();
  g.ellipse(820, 16, 380, 110, 0, 0, Math.PI * 2);
  g.fill();

  // Grass tufts and tiny flowers outside the lanes.
  for (let i = 0; i < 240; i += 1) {
    const x = rng() * CANVAS_W;
    const y = rng() * CANVAS_H;
    if (SQUAD_LANES.some((lane) => Math.abs(lane - y) < 58)) continue;
    const size = 4 + rng() * 5;
    g.strokeStyle = rng() > 0.5 ? 'rgba(70, 110, 77, 0.22)' : 'rgba(96, 134, 86, 0.2)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - size * 0.5, y - size);
    g.moveTo(x, y);
    g.lineTo(x + size * 0.45, y - size * 0.85);
    g.stroke();
    if (rng() > 0.82) {
      g.fillStyle = rng() > 0.5 ? 'rgba(233, 191, 87, 0.6)' : 'rgba(216, 108, 69, 0.5)';
      g.beginPath();
      g.arc(x + 3, y - size, 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Three lanes: front camp on the left, enemies coming from the right.
  for (const y of SQUAD_LANES) {
    g.save();
    roundRect(g, 100, y - 56, 900, 112, 56);
    g.fillStyle = 'rgba(251, 247, 227, 0.7)';
    g.fill();
    g.strokeStyle = 'rgba(120, 143, 102, 0.17)';
    g.lineWidth = 2;
    g.stroke();
    g.setLineDash([16, 20]);
    g.beginPath();
    g.moveTo(138, y + 2);
    g.lineTo(984, y + 2);
    g.strokeStyle = 'rgba(104, 125, 87, 0.2)';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
  }

  // A little camp on the left edge.
  g.save();
  g.translate(54, 300);
  g.fillStyle = 'rgba(36, 57, 37, 0.15)';
  g.beginPath();
  g.ellipse(0, 163, 62, 17, 0, 0, Math.PI * 2);
  g.fill();
  roundRect(g, -42, -118, 84, 260, 24);
  g.fillStyle = '#f1e5c9';
  g.fill();
  g.strokeStyle = '#8e805e';
  g.lineWidth = 2.4;
  g.stroke();
  g.beginPath();
  g.moveTo(-58, -104);
  g.lineTo(0, -174);
  g.lineTo(58, -104);
  g.closePath();
  g.fillStyle = '#2f5b45';
  g.fill();
  g.strokeStyle = '#1f4234';
  g.stroke();
  g.fillStyle = '#d86c45';
  g.fillRect(25, -170, 3, 48);
  g.beginPath();
  g.moveTo(28, -168);
  g.lineTo(55, -157);
  g.lineTo(28, -146);
  g.closePath();
  g.fill();
  roundRect(g, -20, -15, 40, 78, 18);
  g.fillStyle = '#8c6a43';
  g.fill();
  g.fillStyle = '#e9bf57';
  g.beginPath();
  g.arc(8, 26, 3.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.3)';
  roundRect(g, -31, -100, 12, 184, 6);
  g.fill();
  g.restore();

  // Trees in the corners.
  function tree(x, y, s) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(40, 70, 43, 0.14)';
    g.beginPath();
    g.ellipse(0, 0, 28 * s, 8 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7c5e3c';
    g.fillRect(-4 * s, -20 * s, 8 * s, 22 * s);
    g.fillStyle = '#5f9570';
    g.beginPath();
    g.arc(-11 * s, -30 * s, 15 * s, 0, Math.PI * 2);
    g.arc(11 * s, -30 * s, 15 * s, 0, Math.PI * 2);
    g.arc(0, -44 * s, 17 * s, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(195, 224, 180, 0.55)';
    g.beginPath();
    g.arc(-6 * s, -44 * s, 8 * s, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  tree(44, 78, 0.9);
  tree(946, 62, 0.8);
  tree(922, 572, 0.95);
  tree(54, 574, 0.78);

  // A tiny enemy banner on the right.
  g.save();
  g.translate(965, 548);
  g.strokeStyle = '#7d6b4d';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -52);
  g.stroke();
  g.fillStyle = 'rgba(216, 108, 69, 0.7)';
  g.beginPath();
  g.moveTo(2, -50);
  g.lineTo(35, -40);
  g.lineTo(2, -29);
  g.closePath();
  g.fill();
  g.restore();

  return bg;
}

export function mountSquad(root, ctx) {
  const qaGameSpeed = getQaGameSpeed();
  let state = createSquadState(ctx.mode);
  let paused = false;
  let finished = false;
  let selected = null;
  let drag = null;
  let ghost = null;
  let unitsDirty = false;
  let destroyed = false;
  let raf = null;
  let lastFrame = performance.now();
  let bannerTimer = null;
  let rewardChoices = [];
  let lastSoundAt = {};
  let lastHudSignature = '';
  let debugDrawCalls = 0;
  let debugEnemyDrawCalls = 0;

  root.innerHTML = template();
  const els = {
    canvas: root.querySelector('#squad-canvas'),
    arenaWrap: root.querySelector('#squad-arena-wrap'),
    slots: root.querySelector('#squad-slots'),
    bench: root.querySelector('#squad-bench'),
    overlay: root.querySelector('#squad-overlay'),
    banner: root.querySelector('#squad-banner'),
    hp: root.querySelector('#squad-hp'),
    hpMax: root.querySelector('#squad-hp-max'),
    wave: root.querySelector('#squad-wave'),
    waveSide: root.querySelector('#squad-wave-side'),
    energy: root.querySelector('#squad-energy'),
    kills: root.querySelector('#squad-kills'),
    speed: root.querySelector('#squad-speed'),
    start: root.querySelector('#squad-start'),
    phaseLabel: root.querySelector('#squad-phase-label'),
    wavePreview: root.querySelector('#squad-wave-preview'),
    recruit: root.querySelector('#squad-recruit'),
    recruitHint: root.querySelector('#squad-recruit-hint'),
    buffs: root.querySelector('#squad-buffs'),
    skills: root.querySelector('#squad-skills'),
    selectedLabel: root.querySelector('#squad-selected-label'),
  };
  const drawCtx = els.canvas.getContext('2d');
  const bgCanvas = buildBackground();

  function playThrottled(name, gap = 80) {
    const now = performance.now();
    if ((lastSoundAt[name] || 0) + gap > now) return;
    lastSoundAt[name] = now;
    ctx.playSfx(name);
  }

  function getUnitAt(zone, index) {
    return zone === 'bench' ? state.bench[index] : state.slots[index];
  }

  function setUnitAt(zone, index, unit) {
    if (zone === 'bench') state.bench[index] = unit;
    else state.slots[index] = unit;
  }

  function findEmptyBench() {
    return state.bench.findIndex((unit) => !unit);
  }

  function currentWaveSummary() {
    return squadWaveSummaryFromPlan(state.wavePlan);
  }

  function renderSlots() {
    const editable = state.phase === 'prep';
    els.slots.innerHTML = SQUAD_SLOTS.map((slot, index) => {
      const unit = state.slots[index];
      const isSelected = selected && selected.zone === 'slot' && selected.index === index;
      const label = unit
        ? `${getSquadUnitName(unit)}，生命 ${Math.ceil(unit.hp)} / ${unit.maxHp}`
        : `${slot.col === 0 ? '前排' : '后排'}空位，${slot.lane === 0 ? '上路' : slot.lane === 1 ? '中路' : '下路'}`;
      return `
        <button
          class="squad-slot${unit ? '' : ' is-empty'}${isSelected ? ' is-selected' : ''}"
          type="button"
          data-unit-zone="slot"
          data-unit-index="${index}"
          aria-label="${label}"
          aria-pressed="${Boolean(isSelected)}"
          style="left:${(slot.x / CANVAS_W) * 100}%;top:${(slot.y / CANVAS_H) * 100}%"
          ${editable ? '' : 'disabled'}
        >
          ${unit ? unitTokenMarkup(unit) : `<span class="squad-slot__label">${slot.col === 0 ? '前排' : '后排'}</span><span class="squad-slot__plus">${icon('plus', 17)}</span>`}
        </button>
      `;
    }).join('');
  }

  function renderBench() {
    const editable = state.phase === 'prep';
    els.bench.innerHTML = state.bench.map((unit, index) => {
      const isSelected = selected && selected.zone === 'bench' && selected.index === index;
      return `
        <button
          class="squad-bench-slot${unit ? '' : ' is-empty'}${isSelected ? ' is-selected' : ''}"
          type="button"
          data-unit-zone="bench"
          data-unit-index="${index}"
          aria-label="${unit ? getSquadUnitName(unit) + '，待命' : '空营地位置'}"
          aria-pressed="${Boolean(isSelected)}"
          ${editable ? '' : 'disabled'}
        >
          ${unit ? unitTokenMarkup(unit) : `<span class="squad-bench-slot__plus">${icon('plus', 20)}</span>`}
        </button>
      `;
    }).join('');
    if (selected) {
      const unit = getUnitAt(selected.zone, selected.index);
      if (unit) {
        const stats = getSquadUnitStats(unit.type, unit.level, state.buffs);
        els.selectedLabel.textContent = `已选中 ${getSquadUnitName(unit)} · 生命 ${Math.ceil(unit.hp)} / ${unit.maxHp} · 攻击 ${stats.atk}`;
      } else {
        els.selectedLabel.textContent = '';
      }
    } else {
      els.selectedLabel.textContent = '';
    }
  }

  function renderRecruit() {
    const cost = getSquadRecruitCost(state.mode);
    const full = !state.bench.includes(null);
    const editable = state.phase === 'prep';
    els.recruit.innerHTML = Object.entries(SQUAD_UNITS)
      .map(([type, base]) => {
        const disabled = !editable || state.energy < cost || full;
        return `
          <button class="recruit-btn" data-recruit="${type}" type="button" ${disabled ? 'disabled' : ''}>
            <span class="recruit-btn__art">${unitSvg(type)}</span>
            <span class="recruit-btn__copy"><strong>${base.name}</strong><small>${base.short}</small></span>
            <span class="recruit-btn__cost">${cost} ${icon('bolt', 13)}</span>
          </button>
        `;
      })
      .join('');
    els.recruitHint.textContent = full
      ? '待命营地满了，先把小兵部署到战场，或把两只同阶小兵合成。'
      : state.phase === 'battle'
        ? '战斗中只能看，等这一波结束再调整阵容。'
        : '用战鼓招募新兵，新兵会先进入待命营地。';
  }

  function renderWavePreview() {
    const summary = currentWaveSummary();
    els.wavePreview.innerHTML = `
      <span class="squad-wave-preview__label">${icon('eye', 14)} 敌情</span>
      <div class="squad-wave-preview__chips">
        ${summary.map((item) => `<span class="enemy-chip enemy-chip--${item.type}"><i></i>${item.name} ×${item.count}</span>`).join('')}
      </div>
    `;
  }

  function renderBuffs() {
    const entries = Object.entries(state.upgradeCounts || {});
    if (!entries.length) {
      els.buffs.innerHTML = '<p class="panel__text">还没有战利品。守住第一波后，从三份强化里选一份。</p>';
      return;
    }
    els.buffs.innerHTML = entries
      .map(([id, count]) => {
        const upgrade = SQUAD_UPGRADES.find((item) => item.id === id);
        if (!upgrade) return '';
        return `<span class="squad-buff">${icon(upgrade.icon, 14)} ${upgrade.name}${count > 1 ? ` ×${count}` : ''}</span>`;
      })
      .join('');
  }

  function renderSkills() {
    els.skills.innerHTML = SQUAD_SKILLS.map((skill) => {
      const cooldown = state.skillCooldowns?.[skill.id] || 0;
      const ready = state.phase === 'battle' && cooldown <= 0;
      return `
        <button class="squad-skill${ready ? ' is-ready' : ' is-cooling'}" type="button" data-skill="${skill.id}" aria-label="${skill.name}：${skill.desc}" ${ready ? '' : 'disabled'}>
          <span class="squad-skill__icon">${icon(skill.icon, 18)}</span>
          <span class="squad-skill__copy"><strong>${skill.name}</strong><small>${skill.desc}</small></span>
          <span class="squad-skill__cooldown">${cooldown > 0 ? `${Math.ceil(cooldown)}s` : state.phase === 'battle' ? '就绪' : '待命'}</span>
        </button>
      `;
    }).join('');
    syncSkillButtons();
  }

  function syncSkillButtons() {
    for (const button of els.skills.querySelectorAll('[data-skill]')) {
      const skill = SQUAD_SKILLS.find((item) => item.id === button.dataset.skill);
      if (!skill) continue;
      const cooldown = state.skillCooldowns?.[skill.id] || 0;
      const ready = state.phase === 'battle' && cooldown <= 0;
      button.disabled = !ready;
      button.classList.toggle('is-ready', ready);
      button.classList.toggle('is-cooling', cooldown > 0);
      const label = button.querySelector('.squad-skill__cooldown');
      if (label) label.textContent = cooldown > 0 ? `${Math.ceil(cooldown)}s` : state.phase === 'battle' ? '就绪' : '待命';
    }
  }

  function updateHud() {
    const signature = [
      state.hp,
      state.wave,
      Math.floor(state.energy),
      state.kills,
      state.phase,
      state.speed,
    ].join('|');
    if (signature === lastHudSignature) return;
    lastHudSignature = signature;
    els.hp.textContent = Math.max(0, Math.ceil(state.hp));
    els.hpMax.textContent = state.maxHp;
    els.wave.textContent = state.wave;
    els.waveSide.textContent = state.wave;
    els.energy.textContent = Math.floor(state.energy);
    els.kills.textContent = state.kills;
    els.speed.textContent = `${state.speed}× 速度`;
    els.speed.classList.toggle('is-fast', state.speed > 1);
    const labels = { prep: '布阵阶段', battle: '战斗中', reward: '选择战利品', win: '胜利', lose: '失守' };
    els.phaseLabel.textContent = labels[state.phase] || '';
    els.start.disabled = state.phase !== 'prep';
    if (state.phase === 'prep') {
      els.start.innerHTML = `${icon('swords', 18)} 迎战第 ${state.wave} 波`;
    } else if (state.phase === 'battle') {
      els.start.innerHTML = `${icon('swords', 18)} 战斗中…`;
    } else if (state.phase === 'reward') {
      els.start.innerHTML = `${icon('sparkles', 18)} 先选战利品`;
    } else {
      els.start.innerHTML = `${icon('flag', 18)} 本局结束`;
    }
  }

  function renderAll() {
    renderSlots();
    renderBench();
    renderRecruit();
    renderWavePreview();
    renderBuffs();
    renderSkills();
    updateHud();
  }

  function showBanner(text, tone = '') {
    if (bannerTimer) window.clearTimeout(bannerTimer);
    els.banner.textContent = text;
    els.banner.className = `squad-arena-banner is-visible${tone ? ` squad-arena-banner--${tone}` : ''}`;
    bannerTimer = window.setTimeout(() => {
      els.banner.className = 'squad-arena-banner';
    }, 1700);
  }

  function spawnBurst(x, y, color, count = 8, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (40 + Math.random() * 110) * power;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 15,
        radius: 2 + Math.random() * 3.5,
        color,
        ttl: 0.3 + Math.random() * 0.25,
        maxTtl: 0.55,
      });
    }
  }

  function addFloating(x, y, text, color = '#4a2e1b') {
    state.floating.push({
      x,
      y,
      text: String(text),
      color,
      ttl: 0.62,
      maxTtl: 0.62,
      vy: -34,
    });
  }

  function handleRecruit(type) {
    if (state.phase !== 'prep') return;
    if (!SQUAD_UNITS[type]) return;
    const cost = getSquadRecruitCost(state.mode);
    if (state.energy < cost) {
      ctx.toast('战鼓还不够，再守住一波就能招募更多小兵');
      return;
    }
    const index = findEmptyBench();
    if (index < 0) {
      ctx.toast('待命营地满了，先把小兵部署到战场或合成');
      return;
    }
    state.energy -= cost;
    state.bench[index] = makeSquadUnit(type, 1, state.buffs, state.nextId++);
    ctx.playSfx('select');
    renderAll();
  }

  function startBattle() {
    if (state.phase !== 'prep' || finished) return;
    state.phase = 'battle';
    state.waveTime = 0;
    state.spawnQueue = buildSquadWave(state.wave, state.mode, Math.random, state.wavePlan);
    state.spawnIndex = 0;
    state.enemies = [];
    state.projectiles = [];
    state.particles = [];
    state.floating = [];
    state.selected = null;
    state.slowUntil = 0;
    selected = null;
    for (const unit of state.slots) {
      if (unit) unit.cooldown = 0;
    }
    ctx.playSfx('click');
    const bossWave = state.wave % 5 === 0;
    showBanner(bossWave ? `第 ${state.wave} 波 · 首领来袭！` : `第 ${state.wave} 波 · 敌人来袭`, bossWave ? 'danger' : '');
    renderAll();
  }

  function castSkill(id) {
    if (state.phase !== 'battle' || finished) return;
    const skill = SQUAD_SKILLS.find((item) => item.id === id);
    if (!skill) return;
    const result = activateSquadSkill(state, id);
    if (!result.ok) return;
    if (id === 'meteor') {
      const damage = skill.damage + state.wave * skill.waveDamage;
      for (const enemy of [...state.enemies]) {
        if (enemy.dead) continue;
        spawnBurst(enemy.x, enemy.y, '#e9bf57', 11, 1.3);
        damageEnemy(enemy, damage);
      }
      showBanner('流星火雨！', 'danger');
      ctx.playSfx('chain');
    } else if (id === 'frost') {
      for (const enemy of state.enemies.slice(0, 8)) {
        spawnBurst(enemy.x, enemy.y, '#bfe6f2', 5, 0.8);
      }
      showBanner('寒霜钟 · 敌人减速');
      ctx.playSfx('sparkle');
    } else if (id === 'heal') {
      spawnBurst(SQUAD_BASE_X + 48, 300, '#e9bf57', 18, 1.2);
      addFloating(SQUAD_BASE_X + 48, 254, `+${skill.amount}`, '#2f5b45');
      showBanner('营火 · 营地回复生命');
      ctx.playSfx('merge');
    }
    syncSkillButtons();
    updateHud();
  }

  function toggleSpeed() {
    state.speed = state.speed === 1 ? 2 : 1;
    ctx.playSfx('click');
    lastHudSignature = '';
    updateHud();
  }

  function damageEnemy(enemy, amount) {
    if (!enemy || enemy.dead) return;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitFlash = 0.12;
    addFloating(enemy.x, enemy.y - enemy.radius - 6, Math.round(amount), '#5a3520');
    if (enemy.hp <= 0) {
      enemy.dead = true;
      state.kills += 1;
      const style = ENEMY_COLORS[enemy.type] || ENEMY_COLORS.slime;
      spawnBurst(enemy.x, enemy.y, style.body, enemy.type === 'boss' ? 22 : 8, enemy.type === 'boss' ? 1.5 : 1);
      addFloating(enemy.x, enemy.y - enemy.radius - 20, '击破', '#b65230');
      playThrottled('hit', 60);
    }
  }

  function damageUnitAt(slotIndex, amount) {
    const unit = state.slots[slotIndex];
    if (!unit) return;
    unit.hp = Math.max(0, unit.hp - amount);
    unitsDirty = true;
    const slot = SQUAD_SLOTS[slotIndex];
    spawnBurst(slot.x + 18, slot.y, '#d86c45', 5, 0.7);
    addFloating(slot.x, slot.y - 24, `-${Math.round(amount)}`, '#b65230');
    if (unit.hp <= 0) {
      state.slots[slotIndex] = null;
      addFloating(slot.x, slot.y - 30, '退场', '#8c4f35');
      playThrottled('hurt', 160);
    }
  }

  function findBlocker(enemy) {
    let best = null;
    for (let i = 0; i < state.slots.length; i += 1) {
      const unit = state.slots[i];
      if (!unit) continue;
      const slot = SQUAD_SLOTS[i];
      if (slot.lane !== enemy.lane) continue;
      if (slot.x >= enemy.x) continue;
      if (enemy.x - slot.x > 30 + enemy.radius) continue;
      if (!best || slot.x > best.slot.x) best = { slot, index: i, unit };
    }
    return best;
  }

  function spawnProjectile(unit, slot, target, stats) {
    const startX = slot.x + 22;
    const startY = slot.y - 8;
    state.projectiles.push({
      x: startX,
      y: startY,
      tx: target.x,
      ty: target.y,
      target,
      speed: unit.type === 'mage' ? 360 : 520,
      damage: stats.atk,
      splash: stats.splash,
      kind: unit.type,
      ttl: 2.4,
    });
    playThrottled('shoot', 130);
  }

  function updateEffects(dt) {
    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 170 * dt;
      particle.ttl -= dt;
    }
    state.particles = state.particles.filter((particle) => particle.ttl > 0);
    for (const text of state.floating) {
      text.y += text.vy * dt;
      text.ttl -= dt;
    }
    state.floating = state.floating.filter((text) => text.ttl > 0);
  }

  function finishWin() {
    if (finished) return;
    finished = true;
    state.phase = 'win';
    state.selected = null;
    selected = null;
    ctx.onFinish(squadScore(state), true);
    renderAll();
    showResult(true);
  }

  function finishLose() {
    if (finished) return;
    finished = true;
    state.phase = 'lose';
    state.selected = null;
    selected = null;
    ctx.onFinish(squadScore(state), false);
    renderAll();
    showResult(false);
  }

  function handleWaveClear() {
    if (finished) return;
    if (state.wave >= MAX_WAVE) {
      finishWin();
      return;
    }
    ctx.onProgress?.(squadScore(state), false);
    state.phase = 'reward';
    state.energy += getSquadWaveBonus(state);
    state.projectiles = [];
    state.enemies = [];
    state.selected = null;
    selected = null;
    rewardChoices = getSquadUpgradeChoices(state, Math.random);
    ctx.playSfx('chain');
    renderAll();
    showRewardOverlay();
  }

  function showRewardOverlay() {
    els.overlay.innerHTML = `
      <div class="squad-overlay">
        <div class="squad-reward" role="dialog" aria-modal="true" aria-labelledby="squad-reward-title">
          <p class="eyebrow">WAVE ${state.wave} CLEARED</p>
          <h2 id="squad-reward-title">守住了！选一份战利品</h2>
          <p class="squad-reward__lead">下一波是第 ${state.wave + 1} 波。强化会立刻生效，也可以叠加。</p>
          <div class="squad-upgrades">
            ${rewardChoices.map((upgrade, index) => `
              <button class="upgrade-card" type="button" data-upgrade="${upgrade.id}">
                <span class="upgrade-card__key">${index + 1}</span>
                <span class="upgrade-card__icon">${icon(upgrade.icon, 24)}</span>
                <strong>${upgrade.name}</strong>
                <span>${upgrade.desc}</span>
              </button>
            `).join('')}
          </div>
          <p class="squad-reward__hint">点击卡片，或按数字键 1 / 2 / 3 选择</p>
        </div>
      </div>
    `;
    els.overlay.querySelector('.upgrade-card')?.focus();
  }

  function chooseUpgrade(id) {
    if (state.phase !== 'reward') return;
    if (!rewardChoices.some((choice) => choice.id === id)) return;
    applySquadUpgrade(state, id);
    state.wave += 1;
    state.wavePlan = generateSquadWavePlan(state.wave, state.mode, Math.random);
    state.phase = 'prep';
    state.waveTime = 0;
    state.spawnQueue = [];
    state.spawnIndex = 0;
    state.enemies = [];
    state.projectiles = [];
    state.particles = [];
    state.floating = [];
    rewardChoices = [];
    els.overlay.innerHTML = '';
    ctx.playSfx('select');
    showBanner(`第 ${state.wave} 波 · 布阵准备`);
    renderAll();
  }

  function showResult(won) {
    const kills = state.kills;
    const waveText = won ? `${MAX_WAVE} / ${MAX_WAVE}` : `${state.wave} / ${MAX_WAVE}`;
    const hpText = Math.max(0, Math.ceil(state.hp));
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="squad-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'trophy' : 'heart', 28)}</span>
          <h2 id="squad-result-title">${won ? '营地守住了！' : '营地失守了…'}</h2>
          <p class="result-card__desc">${won ? `${MAX_WAVE} 波敌人都被挡在了营地外面，你的小兵军团做到了。` : '别灰心，先合出高阶盾卫，再给后排留够输出位置。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(squadScore(state))}</strong><span>得分</span></div>
            <div class="result-card__stat"><strong>${waveText}</strong><span>抵达波次</span></div>
            <div class="result-card__stat"><strong>${kills}</strong><span>击杀敌人</span></div>
            <div class="result-card__stat"><strong>${hpText}</strong><span>剩余营地生命</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" data-result-action="again">再战一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" data-result-action="exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('[data-result-action="again"]')?.focus();
  }

  function attemptMove(source, target) {
    if (!source || !target) return;
    if (source.zone === target.zone && source.index === target.index) return;
    const fromUnit = getUnitAt(source.zone, source.index);
    const toUnit = getUnitAt(target.zone, target.index);
    if (!fromUnit) {
      selected = null;
      renderAll();
      return;
    }
    if (!toUnit) {
      setUnitAt(target.zone, target.index, fromUnit);
      setUnitAt(source.zone, source.index, null);
      selected = null;
      ctx.playSfx('click');
      renderAll();
      return;
    }
    if (canMergeSquadUnits(fromUnit, toUnit)) {
      const merged = makeSquadUnit(fromUnit.type, fromUnit.level + 1, state.buffs, state.nextId++);
      setUnitAt(target.zone, target.index, merged);
      setUnitAt(source.zone, source.index, null);
      selected = null;
      ctx.playSfx('merge');
      ctx.toast(`${SQUAD_UNITS[merged.type].name} 升到 ${merged.level} 阶！`);
      renderAll();
      return;
    }
    if (fromUnit.type === toUnit.type && fromUnit.level >= SQUAD_MAX_LEVEL) {
      ctx.toast('它们已经是最高阶啦');
    } else if (fromUnit.type !== toUnit.type) {
      ctx.toast('只有同一种兵才能合成');
    } else {
      ctx.toast('要两只同阶小兵才能合成');
    }
    selected = target;
    renderAll();
  }

  function handleTap(zone, index) {
    if (state.phase !== 'prep' || finished) return;
    const unit = getUnitAt(zone, index);
    if (!selected) {
      if (!unit) return;
      selected = { zone, index };
      ctx.playSfx('select');
      renderAll();
      return;
    }
    if (selected.zone === zone && selected.index === index) {
      selected = null;
      ctx.playSfx('click');
      renderAll();
      return;
    }
    attemptMove(selected, { zone, index });
  }

  function onPointerDown(event) {
    if (state.phase !== 'prep' || finished || event.button !== 0) return;
    const el = event.target.closest('[data-unit-zone]');
    if (!el) return;
    const zone = el.dataset.unitZone;
    const index = Number(el.dataset.unitIndex);
    if (!getUnitAt(zone, index) && !selected) return;
    drag = { pointerId: event.pointerId, source: { zone, index }, startX: event.clientX, startY: event.clientY, moved: false };
    el.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const unit = getUnitAt(drag.source.zone, drag.source.index);
    if (!drag.moved && unit && Math.hypot(dx, dy) > 7) {
      drag.moved = true;
      const sourceEl = root.querySelector(`[data-unit-zone="${drag.source.zone}"][data-unit-index="${drag.source.index}"]`);
      if (sourceEl) {
        ghost = sourceEl.cloneNode(true);
        ghost.classList.add('squad-ghost');
        ghost.removeAttribute('data-unit-zone');
        ghost.removeAttribute('data-unit-index');
        ghost.removeAttribute('disabled');
        ghost.setAttribute('aria-hidden', 'true');
        document.body.appendChild(ghost);
        sourceEl.classList.add('is-dragging');
      }
    }
    if (drag.moved && ghost) {
      event.preventDefault();
      ghost.style.left = `${event.clientX}px`;
      ghost.style.top = `${event.clientY}px`;
    }
  }

  function cleanupDrag() {
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
    root.querySelectorAll('.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
    drag = null;
  }

  function onPointerUp(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const current = drag;
    const wasMoved = current.moved;
    cleanupDrag();
    if (wasMoved) {
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const targetEl = under?.closest?.('[data-unit-zone]');
      if (targetEl) {
        const target = {
          zone: targetEl.dataset.unitZone,
          index: Number(targetEl.dataset.unitIndex),
        };
        if (target.zone !== current.source.zone || target.index !== current.source.index) {
          attemptMove(current.source, target);
        }
      }
    } else {
      handleTap(current.source.zone, current.source.index);
    }
  }

  function onPointerCancel(event) {
    if (drag && drag.pointerId === event.pointerId) cleanupDrag();
  }

  function onRootClick(event) {
    if (event.detail === 0) {
      const unitEl = event.target.closest('[data-unit-zone]');
      if (unitEl) {
        handleTap(unitEl.dataset.unitZone, Number(unitEl.dataset.unitIndex));
        return;
      }
    }
    const recruit = event.target.closest('[data-recruit]');
    if (recruit) {
      handleRecruit(recruit.dataset.recruit);
      return;
    }
    const skillButton = event.target.closest('[data-skill]');
    if (skillButton) {
      castSkill(skillButton.dataset.skill);
      return;
    }
    if (event.target.closest('#squad-speed')) {
      toggleSpeed();
      return;
    }
    if (event.target.closest('#squad-start')) {
      startBattle();
    }
  }

  function onOverlayClick(event) {
    const upgradeBtn = event.target.closest('[data-upgrade]');
    if (upgradeBtn) {
      chooseUpgrade(upgradeBtn.dataset.upgrade);
      return;
    }
    const action = event.target.closest('[data-result-action]')?.dataset.resultAction;
    if (action === 'again') ctx.restart();
    if (action === 'exit') ctx.exit();
  }

  function onKeyDown(event) {
    if (document.body.classList.contains('modal-open')) return;
    if (state.phase === 'reward' && ['1', '2', '3'].includes(event.key)) {
      const index = Number(event.key) - 1;
      if (rewardChoices[index]) chooseUpgrade(rewardChoices[index].id);
    }
  }

  function updateBattle(dt) {
    state.waveTime += dt;
    for (const skill of SQUAD_SKILLS) {
      const cooldown = state.skillCooldowns?.[skill.id] || 0;
      if (cooldown > 0) state.skillCooldowns[skill.id] = Math.max(0, cooldown - dt);
    }
    syncSkillButtons();
    while (
      state.spawnIndex < state.spawnQueue.length &&
      state.spawnQueue[state.spawnIndex].delay <= state.waveTime
    ) {
      const item = state.spawnQueue[state.spawnIndex];
      state.spawnIndex += 1;
      const x = CANVAS_W + 40 + Math.random() * 40;
      const enemy = makeSquadEnemy(item.type, item.lane, x, state.nextEnemyId++, state.mode);
      state.enemies.push(enemy);
    }

    // Units attack enemies in the same lane.
    for (let i = 0; i < state.slots.length; i += 1) {
      const unit = state.slots[i];
      if (!unit) continue;
      const slot = SQUAD_SLOTS[i];
      const stats = getSquadUnitStats(unit.type, unit.level, state.buffs);
      unit.cooldown = Math.max(0, (unit.cooldown || 0) - dt);
      if (unit.cooldown > 0) continue;
      let target = null;
      for (const enemy of state.enemies) {
        if (enemy.dead || enemy.lane !== slot.lane) continue;
        const gap = enemy.x - slot.x;
        if (gap < -8 || gap > stats.range) continue;
        if (!target || enemy.x < target.x) target = enemy;
      }
      if (!target) continue;
      unit.cooldown = stats.interval;
      if (stats.isRanged) {
        spawnProjectile(unit, slot, target, stats);
      } else {
        damageEnemy(target, stats.atk);
        state.particles.push({
          x: slot.x + 38,
          y: slot.y - 6,
          vx: 0,
          vy: 0,
          radius: 15,
          color: 'rgba(255,255,255,0.45)',
          ttl: 0.12,
          maxTtl: 0.12,
        });
      }
    }

    // Projectiles home toward their target, then apply splash if needed.
    for (const projectile of state.projectiles) {
      if (projectile.target && !projectile.target.dead) {
        projectile.tx = projectile.target.x;
        projectile.ty = projectile.target.y;
      }
      const dx = projectile.tx - projectile.x;
      const dy = projectile.ty - projectile.y;
      const distance = Math.hypot(dx, dy);
      const step = projectile.speed * dt;
      projectile.ttl -= dt;
      if (distance <= step + 8 || projectile.ttl <= 0) {
        projectile.done = true;
        if (projectile.splash > 0) {
          spawnBurst(projectile.tx, projectile.ty, '#e9bf57', 9, 0.9);
          for (const enemy of state.enemies) {
            if (enemy.dead) continue;
            if (Math.hypot(enemy.x - projectile.tx, enemy.y - projectile.ty) <= projectile.splash + enemy.radius * 0.4) {
              damageEnemy(enemy, projectile.damage);
            }
          }
        } else if (projectile.target && !projectile.target.dead) {
          damageEnemy(projectile.target, projectile.damage);
        }
        spawnBurst(projectile.tx, projectile.ty, '#f3d67e', 3, 0.5);
      } else {
        projectile.x += (dx / distance) * step;
        projectile.y += (dy / distance) * step;
      }
    }
    state.projectiles = state.projectiles.filter((projectile) => !projectile.done);

    // Enemies walk toward the camp, stop at a blocker, or leak through.
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      const blocker = findBlocker(enemy);
      if (blocker) {
        enemy.attackCooldown -= dt;
        if (enemy.attackCooldown <= 0) {
          enemy.attackCooldown = 1.05;
          damageUnitAt(blocker.index, enemy.damage);
        }
      } else {
        const slowMul = state.time < (state.slowUntil || 0) ? 0.52 : 1;
        enemy.x -= enemy.speed * slowMul * dt;
        if (enemy.x <= SQUAD_BASE_X + 14) {
          enemy.dead = true;
          state.hp = Math.max(0, state.hp - enemy.damage);
          addFloating(SQUAD_BASE_X + 44, enemy.y - 22, `-${enemy.damage}`, '#b65230');
          spawnBurst(SQUAD_BASE_X + 34, enemy.y, '#d86c45', 10, 0.9);
          playThrottled('hurt', 160);
        }
      }
    }
    state.enemies = state.enemies.filter((enemy) => !enemy.dead);
    updateEffects(dt);

    if (unitsDirty) {
      unitsDirty = false;
      renderSlots();
      renderBench();
      updateHud();
    } else {
      updateHud();
    }

    if (state.hp <= 0) {
      finishLose();
      return;
    }
    if (
      state.phase === 'battle' &&
      state.spawnIndex >= state.spawnQueue.length &&
      state.enemies.length === 0
    ) {
      handleWaveClear();
    }
  }

  function drawEnemy(g, enemy) {
    const style = ENEMY_COLORS[enemy.type] || ENEMY_COLORS.slime;
    const r = enemy.radius;
    const bob = enemy.type === 'slime' ? Math.sin(state.time * 5 + (enemy.wobble ?? 0)) * 2 : 0;
    g.save();
    g.translate(enemy.x, enemy.y + bob);
    g.fillStyle = 'rgba(38, 55, 36, 0.18)';
    g.beginPath();
    g.ellipse(0, r * 0.85, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
    g.fill();

    if (enemy.type === 'runner') {
      g.strokeStyle = 'rgba(154, 70, 45, 0.28)';
      g.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        g.beginPath();
        g.moveTo(r + 4 + i * 5, -r * 0.4 + i * 4);
        g.lineTo(r + 18 + i * 5, -r * 0.4 + i * 4);
        g.stroke();
      }
      g.fillStyle = style.body;
      g.beginPath();
      g.ellipse(0, 0, r * 1.25, r, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(r * 1.05, -r * 0.5);
      g.lineTo(r * 1.6, -r * 0.85);
      g.lineTo(r * 1.15, -r * 0.05);
      g.closePath();
      g.fill();
      g.fillStyle = style.belly;
      g.beginPath();
      g.ellipse(r * 0.35, r * 0.25, r * 0.45, r * 0.35, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = style.eye;
      g.beginPath();
      g.arc(r * 0.45, -r * 0.2, 1.8, 0, Math.PI * 2);
      g.fill();
    } else if (enemy.type === 'brute') {
      g.fillStyle = style.body;
      g.beginPath();
      g.ellipse(0, 0, r * 1.05, r * 1.08, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = style.dark;
      g.beginPath();
      g.moveTo(-r * 0.85, -r * 0.55);
      g.lineTo(-r * 1.2, -r * 1.05);
      g.lineTo(-r * 0.45, -r * 0.8);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(r * 0.85, -r * 0.55);
      g.lineTo(r * 1.2, -r * 1.05);
      g.lineTo(r * 0.45, -r * 0.8);
      g.closePath();
      g.fill();
      g.fillStyle = style.belly;
      g.beginPath();
      g.ellipse(0, r * 0.35, r * 0.58, r * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = style.eye;
      g.beginPath();
      g.arc(-r * 0.35, -r * 0.15, 2.4, 0, Math.PI * 2);
      g.arc(r * 0.35, -r * 0.15, 2.4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = style.dark;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-r * 0.25, r * 0.22);
      g.lineTo(r * 0.25, r * 0.22);
      g.stroke();
    } else if (enemy.type === 'boss') {
      g.fillStyle = 'rgba(233, 191, 87, 0.22)';
      g.beginPath();
      g.arc(0, 0, r * 1.45, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = style.body;
      g.beginPath();
      g.ellipse(0, 0, r * 1.05, r * 1.12, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = style.dark;
      g.beginPath();
      g.moveTo(-r * 0.8, -r * 0.6);
      g.lineTo(-r * 1.28, -r * 1.16);
      g.lineTo(-r * 0.4, -r * 0.86);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(r * 0.8, -r * 0.6);
      g.lineTo(r * 1.28, -r * 1.16);
      g.lineTo(r * 0.4, -r * 0.86);
      g.closePath();
      g.fill();
      g.fillStyle = '#e9bf57';
      g.beginPath();
      g.moveTo(-r * 0.45, -r * 0.78);
      g.lineTo(-r * 0.32, -r * 1.13);
      g.lineTo(-r * 0.08, -r * 0.86);
      g.lineTo(r * 0.08, -r * 1.18);
      g.lineTo(r * 0.28, -r * 0.84);
      g.lineTo(r * 0.5, -r * 1.08);
      g.lineTo(r * 0.55, -r * 0.72);
      g.closePath();
      g.fill();
      g.fillStyle = style.belly;
      g.beginPath();
      g.ellipse(0, r * 0.3, r * 0.6, r * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = style.eye;
      g.beginPath();
      g.arc(-r * 0.38, -r * 0.12, 3.5, 0, Math.PI * 2);
      g.arc(r * 0.38, -r * 0.12, 3.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = style.dark;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-r * 0.26, r * 0.24);
      g.lineTo(r * 0.26, r * 0.24);
      g.stroke();
    } else {
      g.fillStyle = style.body;
      g.beginPath();
      g.ellipse(0, 0, r * 1.08, r * 0.95, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = style.belly;
      g.beginPath();
      g.ellipse(0, r * 0.25, r * 0.62, r * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = style.eye;
      g.beginPath();
      g.arc(-r * 0.35, -r * 0.15, 2.2, 0, Math.PI * 2);
      g.arc(r * 0.35, -r * 0.15, 2.2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = style.dark;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(0, r * 0.1, r * 0.24, 0.1, Math.PI - 0.1);
      g.stroke();
    }

    if (enemy.hitFlash > 0) {
      g.globalAlpha = Math.min(0.75, enemy.hitFlash * 6);
      g.fillStyle = '#fff8e7';
      g.beginPath();
      g.arc(0, 0, r * 1.1, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }

    const showBar = enemy.hp < enemy.maxHp || enemy.type === 'boss' || enemy.type === 'brute';
    if (showBar) {
      const width = Math.max(32, r * 2.2);
      const y = -r - 14;
      g.fillStyle = 'rgba(30, 50, 37, 0.25)';
      roundRect(g, -width / 2, y, width, 5, 2.5);
      g.fill();
      g.fillStyle = enemy.type === 'boss' ? '#e9bf57' : '#d86c45';
      roundRect(g, -width / 2, y, width * (enemy.hp / enemy.maxHp), 5, 2.5);
      g.fill();
    }
    g.restore();
  }

  function draw() {
    if (!drawCtx) return;
    debugDrawCalls += 1;
    const sx = els.canvas.width / CANVAS_W;
    const sy = els.canvas.height / CANVAS_H;
    if (!sx || !sy) return;
    drawCtx.setTransform(sx, 0, 0, sy, 0, 0);
    drawCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    drawCtx.drawImage(bgCanvas, 0, 0, CANVAS_W, CANVAS_H);

    for (const enemy of state.enemies) {
      debugEnemyDrawCalls += 1;
      drawEnemy(drawCtx, enemy);
    }

    for (const projectile of state.projectiles) {
      const angle = Math.atan2(projectile.ty - projectile.y, projectile.tx - projectile.x);
      drawCtx.save();
      drawCtx.translate(projectile.x, projectile.y);
      drawCtx.rotate(angle);
      if (projectile.kind === 'mage') {
        drawCtx.shadowColor = 'rgba(233, 191, 87, 0.8)';
        drawCtx.shadowBlur = 14;
        drawCtx.fillStyle = '#f2cc67';
        drawCtx.beginPath();
        drawCtx.arc(0, 0, 6.5, 0, Math.PI * 2);
        drawCtx.fill();
        drawCtx.shadowBlur = 0;
        drawCtx.fillStyle = '#fff5cb';
        drawCtx.beginPath();
        drawCtx.arc(-1, -1, 2.5, 0, Math.PI * 2);
        drawCtx.fill();
      } else {
        drawCtx.strokeStyle = '#6b4a28';
        drawCtx.lineWidth = 2.2;
        drawCtx.beginPath();
        drawCtx.moveTo(-14, 0);
        drawCtx.lineTo(10, 0);
        drawCtx.stroke();
        drawCtx.fillStyle = '#e9bf57';
        drawCtx.beginPath();
        drawCtx.moveTo(11, 0);
        drawCtx.lineTo(4, -4);
        drawCtx.lineTo(4, 4);
        drawCtx.closePath();
        drawCtx.fill();
        drawCtx.strokeStyle = '#d86c45';
        drawCtx.lineWidth = 2;
        drawCtx.beginPath();
        drawCtx.moveTo(-14, 0);
        drawCtx.lineTo(-20, -4);
        drawCtx.moveTo(-14, 0);
        drawCtx.lineTo(-20, 4);
        drawCtx.stroke();
      }
      drawCtx.restore();
    }

    for (const particle of state.particles) {
      const alpha = Math.max(0, particle.ttl / particle.maxTtl);
      drawCtx.globalAlpha = alpha;
      drawCtx.fillStyle = particle.color;
      drawCtx.beginPath();
      drawCtx.arc(particle.x, particle.y, particle.radius * (0.6 + alpha * 0.5), 0, Math.PI * 2);
      drawCtx.fill();
    }
    drawCtx.globalAlpha = 1;

    for (const text of state.floating) {
      const alpha = Math.max(0, text.ttl / text.maxTtl);
      drawCtx.globalAlpha = Math.min(1, alpha * 1.5);
      drawCtx.fillStyle = text.color;
      drawCtx.font = '800 17px "Avenir Next", "PingFang SC", sans-serif';
      drawCtx.textAlign = 'center';
      drawCtx.textBaseline = 'middle';
      drawCtx.fillText(text.text, text.x, text.y);
    }
    drawCtx.globalAlpha = 1;
  }

  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const raw = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (!paused) {
      state.time += raw;
      if (state.phase === 'battle') {
        const total = raw * state.speed * qaGameSpeed;
        const steps = qaGameSpeed > 1 ? Math.max(1, Math.ceil(total / 0.05)) : 1;
        for (let step = 0; step < steps && state.phase === 'battle'; step += 1) {
          updateBattle(total / steps);
        }
      } else {
        updateEffects(raw);
      }
    }
    draw();
  }

  function resizeCanvas() {
    const rect = els.arenaWrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (els.canvas.width !== width || els.canvas.height !== height) {
      els.canvas.width = width;
      els.canvas.height = height;
    }
  }

  const resizeObserver = new ResizeObserver(resizeCanvas);
  resizeObserver.observe(els.arenaWrap);

  els.overlay.addEventListener('click', onOverlayClick);
  root.addEventListener('click', onRootClick);
  root.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);

  renderAll();
  resizeCanvas();
  raf = requestAnimationFrame(frame);
  showBanner('布阵准备 · 把小兵放到战场上');

  const handle = {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(bannerTimer);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
      cleanupDrag();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      lastFrame = performance.now();
    },
  };
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({ state, paused, destroyed, waveTime: state.waveTime, spawnQueue: state.spawnQueue, debugDrawCalls, debugEnemyDrawCalls });
  }
  return handle;
}
