import {
  MARBLE_LAUNCHER,
  MARBLE_WORLD,
  countMarbleTargets,
  createMarbleBall,
  createMarbleLevel,
  marbleComboBonus,
  marbleHitScore,
  marbleLastHitBonus,
  marbleTargetsBeforeHit,
  marbleModeConfig,
  stepMarbleBall,
} from '../logic/marble.js';
import { icon } from '../lib/icons.js';
import { getItem, setItem } from '../lib/storage.js';
import { clamp, formatScore } from '../lib/utils.js';

const W = MARBLE_WORLD.width;
const H = MARBLE_WORLD.height;
const LEVEL_TOTAL = 999;
const EXPEDITION_LAYERS = 30;
const MARBLE_META_KEY = 'arcade-marble-meta';

const MARBLE_GARDENERS = [
  {
    id: 'gardener',
    name: '小园丁',
    title: '基础园丁',
    desc: '没有额外加成，稳稳地打。',
    icon: 'leaf',
    cost: 0,
    apply() {},
  },
  {
    id: 'dew',
    name: '露珠精灵',
    title: '每关弹珠 +1',
    desc: '每关初始弹珠 +1。',
    icon: 'sparkles',
    cost: 80,
    apply(cfg) { cfg.balls += 1; },
  },
  {
    id: 'wind',
    name: '风铃草',
    title: '保底提前',
    desc: '连续 1 发未中即触发追踪保底。',
    icon: 'bolt',
    cost: 140,
    apply(cfg) { cfg.assistMisses = Math.min(cfg.assistMisses ?? 2, 1); },
  },
  {
    id: 'magnet',
    name: '磁力蘑菇',
    title: '吸附 +20%',
    desc: '吸附范围 +20%。',
    icon: 'target',
    cost: 200,
    apply(cfg) { cfg.magnetRange *= 1.2; },
  },
  {
    id: 'hunter',
    name: '花王猎手',
    title: '花王克星',
    desc: '花王花苞每次命中扣 2 血。',
    icon: 'flame',
    cost: 260,
    apply(cfg) { cfg.bossDamage = Math.max(cfg.bossDamage ?? 1, 2); },
  },
  {
    id: 'sprout',
    name: '绿芽使者',
    title: '绿芽双倍',
    desc: '绿色花苞额外 +1 弹珠。',
    icon: 'leaf',
    cost: 200,
    apply(cfg) { cfg.greenBonus = (cfg.greenBonus ?? 0) + 1; },
  },
];

function loadMarbleMeta() {
  try {
    const parsed = JSON.parse(getItem(MARBLE_META_KEY) || 'null');
    const unlocked = Array.isArray(parsed?.unlocked)
      ? parsed.unlocked.filter((id) => MARBLE_GARDENERS.some((gardener) => gardener.id === id))
      : [];
    if (!unlocked.includes('gardener')) unlocked.push('gardener');
    const flowers = Array.isArray(parsed?.flowers)
      ? [...new Set(parsed.flowers.filter((id) => MARBLE_FLOWERS.some((flower) => flower.id === id)))]
      : [];
    return {
      dew: Math.max(0, Math.round(Number(parsed?.dew) || 0)),
      unlocked,
      active: unlocked.includes(parsed?.active) ? parsed.active : 'gardener',
      flowers,
    };
  } catch {
    return { dew: 0, unlocked: ['gardener'], active: 'gardener', flowers: [] };
  }
}

function saveMarbleMeta(meta) {
  try {
    setItem(MARBLE_META_KEY, JSON.stringify(meta));
  } catch {
    // Local storage can be unavailable in private modes; the run still works.
  }
}

function shuffledThemes(expeditionIndex) {
  const order = [...MARBLE_THEMES];
  let seed = (Math.imul(expeditionIndex + 1, 2654435761) + 0x9e3779b9) >>> 0;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const PEG_COLORS = {
  orange: ['#ffbe72', '#d96a3d'],
  green: ['#c8e993', '#5e9b58'],
  blue: ['#9bd8d0', '#3c8589'],
};

const MARBLE_THEMES = [
  { name: '春芽', top: '#143c35', mid: '#1f5143', bottom: '#17372f' },
  { name: '雨林', top: '#113b36', mid: '#1e5b49', bottom: '#15342d' },
  { name: '夜光', top: '#1b2e3d', mid: '#274c5e', bottom: '#162a37' },
  { name: '霜庭', top: '#1d3a43', mid: '#2d5b67', bottom: '#19333c' },
  { name: '沙庭', top: '#3b3320', mid: '#5a4a2a', bottom: '#322b1b' },
];

const MARBLE_FLOWER_NAMES = [
  ['迎春花', '樱草', '郁金香', '风信子', '铃兰', '雏菊', '三色堇', '蒲公英', '紫罗兰', '木棉', '山茶', '玉兰'],
  ['苔藓', '蕨叶', '雨林兰', '龟背竹', '凤梨', '藤蔓', '小蘑菇', '滴水观音', '榕芽', '猪笼草', '空气凤梨', '雨林玫瑰'],
  ['月见草', '夜来香', '昙花', '萤火苔', '星铃', '月桂', '夜光菇', '紫茉莉', '夜百合', '星苔', '月影蕨', '夜光兰'],
  ['雪滴花', '冰晶花', '霜铃', '寒梅', '雪莲', '霜苔', '冰凌草', '雪绒花', '冷杉芽', '霜玫瑰', '冰百合', '雾凇草'],
  ['沙棘', '仙人掌花', '沙丘玫瑰', '日轮花', '沙铃', '沙枣花', '沙漠百合', '烈日花', '流沙苔', '沙星花', '沙棘果', '绿洲兰'],
];

export const MARBLE_FLOWERS = MARBLE_FLOWER_NAMES.flatMap((names, theme) =>
  names.map((name, index) => ({
    id: `flower-${theme}-${index}`,
    name,
    theme,
    icon: theme === 2 ? 'sparkles' : theme === 3 ? 'star' : 'leaf',
  })),
);

const MARBLE_TOOLS = [
  {
    id: 'extra-ball',
    name: '露珠弹夹',
    desc: '每关初始弹珠 +1',
    icon: 'sparkles',
    apply(cfg) { cfg.balls += 1; },
  },
  {
    id: 'big-ball',
    name: '圆润弹珠',
    desc: '弹珠半径 +2，更容易碰到花苞',
    icon: 'target',
    apply(cfg) { cfg.ballRadius = (cfg.ballRadius ?? 12) + 2; },
  },
  {
    id: 'orange-size',
    name: '饱满花苞',
    desc: '橙色花苞碰撞范围 +2px',
    icon: 'leaf',
    apply(cfg) { cfg.orangeRadiusBonus = (cfg.orangeRadiusBonus ?? 0) + 2; },
  },
  {
    id: 'magnet',
    name: '花香引力',
    desc: '吸附范围与强度 +15%',
    icon: 'sparkles',
    apply(cfg) {
      cfg.magnetRange *= 1.15;
      cfg.magnetStrength *= 1.15;
    },
  },
  {
    id: 'green-double',
    name: '双生露珠',
    desc: '绿色花苞额外多补 1 颗弹珠',
    icon: 'leaf',
    apply(cfg) { cfg.greenBonus = (cfg.greenBonus ?? 0) + 1; },
  },
  {
    id: 'early-assist',
    name: '早来的风',
    desc: '连续 1 发未中即触发追踪保底',
    icon: 'bolt',
    apply(cfg) { cfg.assistMisses = Math.max(1, (cfg.assistMisses ?? 2) - 1); },
  },
  {
    id: 'splash',
    name: '花露飞溅',
    desc: '击中橙色时，溅射 70px 内的其他橙色',
    icon: 'flame',
    apply(cfg) { cfg.splashRadius = (cfg.splashRadius ?? 0) + 70; },
  },
  {
    id: 'wall-grip',
    name: '苔藓护墙',
    desc: '墙面反弹更稳，损耗更低',
    icon: 'shield',
    apply(cfg) { cfg.wallBounce = Math.min(1, (cfg.wallBounce ?? 0.96) + 0.02); },
  },
];

function template() {
  return `
    <div class="marble-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap marble-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="marble-score">0</strong></span>
                <span class="hud-pill">${icon('target', 15)} 橙色 <strong id="marble-targets">0</strong></span>
                <span class="hud-pill">${icon('sparkles', 15)} 弹珠 <strong id="marble-balls">7</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 关卡 <strong id="marble-level">1</strong> / ${LEVEL_TOTAL}</span>
                <span class="hud-pill">${icon('trophy', 15)} 远征 <strong id="marble-expedition">1</strong> · 层 <strong id="marble-layer">1</strong> / ${EXPEDITION_LAYERS}</span>
                <span class="hud-pill">${icon('leaf', 15)} <span id="marble-theme">春芽</span></span>
                <span class="hud-pill">${icon('sparkles', 15)} 工具 <strong id="marble-tools">0</strong></span>
                <span class="hud-pill">${icon('leaf', 15)} 花露 <strong id="marble-dew">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="marble-status" id="marble-status">拖动瞄准 · 松手发射</span>
            </div>
            <div class="marble-canvas-wrap">
              <canvas id="marble-canvas" class="marble-canvas" role="img" aria-label="弹珠花园：瞄准并发射弹珠，清掉橙色花苞"></canvas>
              <div id="marble-overlay"></div>
            </div>
            <p class="marble-hint" id="marble-hint">按住画布拖动瞄准，松手发射。先清掉所有橙色花苞；绿色花苞会额外奖励一颗弹珠。</p>
          </section>
          <div class="marble-actions">
            <button class="btn btn--ghost" id="marble-restart" type="button">${icon('restart', 16)} 重新开始</button>
            <p>每一关的花苞阵型都是随机生成的；999 关，看看你能走多远。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关</p>
            <div class="arrow-goal">
              <div><strong id="marble-target-side">0</strong><span>橙色花苞</span></div>
              <div><strong id="marble-balls-side">7</strong><span>剩余弹珠</span></div>
            </div>
            <p class="panel__text">每颗弹珠都会弹来弹去。把橙色花苞全部清掉就能进入下一关；关卡会一直随机生成，能走多远看你的手感。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 花庭远征</p>
            <p class="panel__title">每 2 层，选一件园丁工具</p>
            <p class="panel__text" id="marble-tools-list">还没有工具。清掉第 2 层后，从三件工具里选一件，效果保留到本轮远征结束（30 层）。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('leaf', 15)} 园丁</p>
            <p class="panel__title" id="marble-gardener-name">小园丁</p>
            <p class="panel__text" id="marble-gardener-desc">没有额外加成，稳稳地打。</p>
            <p class="panel__text">花露 <strong id="marble-dew-side">0</strong> · 每过一关获得，用来解锁新园丁。</p>
            <button class="btn btn--ghost btn--small" id="marble-gardeners-side" type="button">更换园丁</button>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('book', 15)} 花庭图鉴</p>
            <p class="panel__title"><span id="marble-flowers">0</span> / 60 朵花</p>
            <p class="panel__text">每清一关，按当前主题点亮一朵新花；跨远征保留。</p>
            <button class="btn btn--ghost btn--small" id="marble-flowers-side" type="button">翻开图鉴</button>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="marble-steps">
              <li><span>01</span><p>按住画布拖动，虚线会指示发射方向。</p></li>
              <li><span>02</span><p>松手发射弹珠；弹珠会撞上花苞和墙壁反弹。</p></li>
              <li><span>03</span><p>橙色花苞集中在靠下的两排，是目标；蓝色是普通花苞，绿色会额外 +1 弹珠。只剩最后 6 颗橙色时，它们会发出光晕并轻轻吸引弹珠，越少越强。</p></li>
              <li><span>04</span><p>连续两发都没碰到橙色、或只剩最后 2 颗时，下一发会获得追踪保底：弹珠会主动追向最近的橙色花苞。</p></li>
              <li><span>05</span><p>弹珠掉出底部就算一次机会用完；用完前清掉所有橙色。</p></li>
              <li><span>06</span><p>每 30 层为一轮远征：每清掉 2 层从三件园丁工具里选一件，每 5 层换一座主题花园；完成 30 层后工具重置，开始下一轮远征。</p></li>
              <li><span>07</span><p>每过一关获得花露，在「园丁」面板解锁并切换 5 种园丁角色：露珠精灵、风铃草、磁力蘑菇、花王猎手、绿芽使者。</p></li>
              <li><span>08</span><p>每清一关，按当前主题点亮一朵花；花庭图鉴共 60 朵（5 主题 × 12），跨远征保留。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">橙色花苞集中在下方两排，先瞄准它们扎堆的位置；上方的蓝色花苞可以把弹珠弹到更好的角度。绿色花苞虽然不扣目标，但能让你多一颗弹珠。只剩最后 6 颗橙色时，它们会发出光晕并轻轻吸引弹珠，越少越强。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function roundRect(g, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + width, y, x + width, y + height, r);
  g.arcTo(x + width, y + height, x, y + height, r);
  g.arcTo(x, y + height, x, y, r);
  g.arcTo(x, y, x + width, y, r);
  g.closePath();
}

export function mountMarble(root, ctx) {
  const baseConfig = marbleModeConfig(ctx.mode);
  let meta = loadMarbleMeta();
  let tools = [];
  let config = baseConfig;
  let levelIndex = 0;
  let themeOrder = shuffledThemes(0);
  let level = createMarbleLevel(ctx.mode, levelIndex, Math.random);
  let score = 0;
  let ballsLeft = config.balls;
  let activeBall = null;
  let aimAngle = -Math.PI / 2;
  let pointerActive = false;
  let levelCleared = false;
  let missStreak = 0;
  let activeBallHitOrange = false;
  let activeBallOrangeHits = 0;
  let feverMs = 0;
  let toolPickedForLevel = -1;
  let gardenerOpen = false;
  let gardenerWasPaused = false;
  let flowerOpen = false;
  let flowerWasPaused = false;
  let toolChoices = [];
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let lastFrame = performance.now();
  let raf = 0;
  let statusTimer = 0;
  const particles = [];
  const floats = [];
  const bestBefore = ctx.getBest()?.score || 0;

  root.innerHTML = template();
  const els = {
    canvas: root.querySelector('#marble-canvas'),
    overlay: root.querySelector('#marble-overlay'),
    score: root.querySelector('#marble-score'),
    targets: root.querySelector('#marble-targets'),
    balls: root.querySelector('#marble-balls'),
    level: root.querySelector('#marble-level'),
    expedition: root.querySelector('#marble-expedition'),
    layer: root.querySelector('#marble-layer'),
    theme: root.querySelector('#marble-theme'),
    toolsCount: root.querySelector('#marble-tools'),
    toolsList: root.querySelector('#marble-tools-list'),
    dew: root.querySelector('#marble-dew'),
    dewSide: root.querySelector('#marble-dew-side'),
    gardenerName: root.querySelector('#marble-gardener-name'),
    gardenerDesc: root.querySelector('#marble-gardener-desc'),
    gardenersSide: root.querySelector('#marble-gardeners-side'),
    flowers: root.querySelector('#marble-flowers'),
    flowersSide: root.querySelector('#marble-flowers-side'),
    targetsSide: root.querySelector('#marble-target-side'),
    ballsSide: root.querySelector('#marble-balls-side'),
    status: root.querySelector('#marble-status'),
    hint: root.querySelector('#marble-hint'),
    restart: root.querySelector('#marble-restart'),
  };
  const g = els.canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  els.canvas.width = W * dpr;
  els.canvas.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  function targetsLeft() {
    return countMarbleTargets(level.pegs);
  }

  function bossLeft() {
    return level.pegs.filter((peg) => peg.boss && !peg.hit).length;
  }

  function currentTheme() {
    const layer = levelIndex % EXPEDITION_LAYERS;
    return themeOrder[Math.floor(layer / 5) % themeOrder.length];
  }

  function buildRunConfig() {
    const next = { ...baseConfig };
    const gardener = MARBLE_GARDENERS.find((item) => item.id === meta.active) || MARBLE_GARDENERS[0];
    gardener.apply(next);
    for (const id of tools) {
      const tool = MARBLE_TOOLS.find((item) => item.id === id);
      if (tool) tool.apply(next);
    }
    return next;
  }

  config = buildRunConfig();
  ballsLeft = config.balls;

  function assistReady() {
    return missStreak >= (config.assistMisses ?? 2) || targetsLeft() <= 2;
  }

  function toolChoiceDue() {
    return (levelIndex % EXPEDITION_LAYERS + 1) % 2 === 0 && toolPickedForLevel !== levelIndex;
  }

  function updateHud() {
    const left = targetsLeft();
    els.score.textContent = formatScore(score);
    els.targets.textContent = left;
    els.balls.textContent = ballsLeft;
    els.level.textContent = levelIndex + 1;
    if (els.expedition) els.expedition.textContent = String(Math.floor(levelIndex / EXPEDITION_LAYERS) + 1);
    if (els.layer) els.layer.textContent = String((levelIndex % EXPEDITION_LAYERS) + 1);
    if (els.theme) els.theme.textContent = currentTheme().name;
    if (els.toolsCount) els.toolsCount.textContent = String(tools.length);
    if (els.toolsList) {
      els.toolsList.textContent = tools.length
        ? `本局工具：${tools.map((id) => MARBLE_TOOLS.find((tool) => tool.id === id)?.name || id).join('、')}`
        : '还没有工具。清掉第 2 层后，从三件工具里选一件，效果保留到本轮远征结束（30 层）。';
    }
    const activeGardener = MARBLE_GARDENERS.find((item) => item.id === meta.active) || MARBLE_GARDENERS[0];
    if (els.dew) els.dew.textContent = String(meta.dew);
    if (els.dewSide) els.dewSide.textContent = String(meta.dew);
    if (els.gardenerName) els.gardenerName.textContent = activeGardener.name;
    if (els.gardenerDesc) els.gardenerDesc.textContent = `${activeGardener.title}：${activeGardener.desc}`;
    if (els.flowers) els.flowers.textContent = String(meta.flowers.length);
    els.targetsSide.textContent = left;
    els.ballsSide.textContent = ballsLeft;
    els.status.textContent = paused
      ? '已暂停'
      : phase === 'level-clear'
        ? '花苞清空'
        : phase === 'tool-choice'
          ? '选择园丁工具'
        : activeBall
          ? '弹珠在飞'
          : ballsLeft <= 0
            ? '弹珠用完了'
            : assistReady()
              ? '追踪保底就绪 · 松手发射'
              : '拖动瞄准 · 松手发射';
  }

  function addFloat(x, y, text, color = '#fff5d7') {
    floats.push({ x, y, text, color, ttl: 0.95, max: 0.95 });
  }

  function spawnPegBurst(peg) {
    const colors = PEG_COLORS[peg.kind] || PEG_COLORS.blue;
    for (let i = 0; i < (peg.kind === 'orange' ? 12 : 6); i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 120;
      particles.push({
        x: peg.x,
        y: peg.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        size: 1.8 + Math.random() * 3.2,
        color: colors[Math.floor(Math.random() * colors.length)],
        ttl: 0.3 + Math.random() * 0.3,
        max: 0.6,
      });
    }
  }

  function updateEffects(dt) {
    for (const peg of level.pegs) {
      if (peg.hit && (peg.fade ?? 1) > 0) peg.fade = Math.max(0, (peg.fade ?? 1) - dt * 4.8);
      if (peg.hitFlash) peg.hitFlash = Math.max(0, peg.hitFlash - dt * 3.2);
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 260 * dt;
      particle.ttl -= dt;
      if (particle.ttl <= 0) particles.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      floats[i].y -= 28 * dt;
      floats[i].ttl -= dt;
      if (floats[i].ttl <= 0) floats.splice(i, 1);
    }
    if (statusTimer > 0) {
      statusTimer = Math.max(0, statusTimer - dt);
    }
  }

  function applyHits(hits) {
    const leftBefore = marbleTargetsBeforeHit(
      targetsLeft(),
      hits.filter((peg) => peg.kind === 'orange').length,
    );
    const allHits = [...hits];
    if ((config.splashRadius ?? 0) > 0) {
      for (const peg of hits) {
        if (peg.kind !== 'orange') continue;
        for (const other of level.pegs) {
          if (other.kind !== 'orange' || other.hit || other.boss || allHits.includes(other)) continue;
          if (Math.hypot(other.x - peg.x, other.y - peg.y) <= config.splashRadius) {
            other.hit = true;
            other.fade = 1;
            allHits.push(other);
          }
        }
      }
    }
    const orangeHits = allHits.filter((peg) => peg.kind === 'orange');
    if (orangeHits.length) {
      activeBallHitOrange = true;
      missStreak = 0;
      activeBallOrangeHits += orangeHits.length;
      const comboBonus = marbleComboBonus(activeBallOrangeHits);
      if (comboBonus > 0) {
        score += comboBonus;
        const lastOrange = orangeHits[orangeHits.length - 1];
        addFloat(lastOrange.x, lastOrange.y - 60, `连击 ×${activeBallOrangeHits} +${comboBonus}`, '#ffe2a8');
        ctx.playSfx('chain');
      }
    }
    for (const peg of allHits) {
      peg.fade = 1;
      const points = peg.boss ? 200 : marbleHitScore(peg.kind);
      score += points;
      spawnPegBurst(peg);
      addFloat(peg.x, peg.y - 18, `+${points}`, peg.kind === 'orange' ? '#ffe2a8' : '#dcf1df');
      if (peg.kind === 'green') {
        const bonus = 1 + (config.greenBonus ?? 0);
        ballsLeft += bonus;
        addFloat(peg.x, peg.y - 42, `+${bonus} 弹珠`, '#d9f2a0');
        ctx.playSfx('sparkle');
      } else if (peg.kind === 'orange') {
        ctx.playSfx('pop');
      } else {
        ctx.playSfx('click');
      }
    }
    if (allHits.length) {
      const left = targetsLeft();
      if (left === 0 && !levelCleared) {
        levelCleared = true;
        const lastBonus = marbleLastHitBonus(leftBefore, left);
        if (lastBonus > 0) {
          score += lastBonus;
          feverMs = 1100;
          const lastOrange = orangeHits[orangeHits.length - 1];
          if (lastOrange) addFloat(lastOrange.x, lastOrange.y - 80, `最后一颗！+${lastBonus}`, '#ffe2a8');
          els.hint.textContent = '最后一颗橙色花苞！慢镜头看它落下去，过关奖励马上到。';
          ctx.playSfx('sparkle');
        } else {
          ctx.playSfx('sparkle');
          els.hint.textContent = '橙色花苞清空了！等这颗弹珠落下去，就进入下一关。';
        }
      }
    }
    updateHud();
  }

  function applyBossHits(bossHits) {
    const damage = Math.max(1, Math.floor(config.bossDamage ?? 1));
    for (const peg of bossHits) {
      addFloat(peg.x, peg.y - 24, `花王 -${damage}`, '#ffe8a8');
      ctx.playSfx('click');
    }
  }

  function launchBall() {
    if (phase !== 'playing' || activeBall || ballsLeft <= 0 || paused) return;
    activeBall = createMarbleBall(aimAngle, config);
    activeBall.assist = assistReady();
    activeBallHitOrange = false;
    activeBallOrangeHits = 0;
    feverMs = 0;
    activeBall.trail = [];
    ballsLeft -= 1;
    pointerActive = false;
    ctx.playSfx('shoot');
    els.hint.textContent = activeBall.assist
      ? '追踪保底已触发：这颗弹珠会主动追向最近的橙色花苞。'
      : '弹珠出发！等它落出底部，再调整角度发射下一颗。';
    updateHud();
  }

  function showLevelClear() {
    phase = 'level-clear';
    const finalLevel = levelIndex >= LEVEL_TOTAL - 1;
    const expeditionEnd = !finalLevel && (levelIndex + 1) % EXPEDITION_LAYERS === 0;
    const toolDue = !finalLevel && !expeditionEnd && toolChoiceDue();
    const bossBonus = (levelIndex + 1) % 5 === 0 ? 200 : 0;
    const expeditionBonus = expeditionEnd ? 500 : 0;
    const bonus = 100 + levelIndex * 60 + bossBonus + expeditionBonus;
    score += bonus;
    const dewGain = 5 + Math.floor(levelIndex / 5) + ((levelIndex + 1) % 5 === 0 ? 5 : 0) + (expeditionEnd ? 30 : 0);
    meta.dew += dewGain;
    const themeIndex = Math.max(0, MARBLE_THEMES.findIndex((theme) => theme.name === currentTheme().name));
    const nextFlower =
      MARBLE_FLOWERS.find((flower) => flower.theme === themeIndex && !meta.flowers.includes(flower.id)) ||
      MARBLE_FLOWERS.find((flower) => !meta.flowers.includes(flower.id));
    if (nextFlower) meta.flowers.push(nextFlower.id);
    saveMarbleMeta(meta);
    ctx.playSfx(finalLevel ? 'win' : 'chain');
    updateHud();
    if (finalLevel) {
      ctx.onFinish(score, true);
    } else {
      ctx.onProgress?.(score, false);
    }
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="marble-result-title">
          <span class="result-card__icon ${finalLevel || expeditionEnd ? 'is-win' : ''}">${icon(finalLevel || expeditionEnd ? 'trophy' : 'sparkles', 28)}</span>
          <h2 id="marble-result-title">${finalLevel ? '弹珠花园通关！' : expeditionEnd ? `第 ${Math.floor(levelIndex / EXPEDITION_LAYERS) + 1} 轮远征完成！` : '这一关的花苞清空了'}</h2>
          <p class="result-card__desc">${finalLevel ? '999 座随机花园都被你清空了。下一轮会生成新的花苞阵型。' : expeditionEnd ? '30 层花庭已经走完。下一轮远征会重置园丁工具，带着新的三选一开始。' : '下一关会生成新的随机阵型。先看橙色花苞的位置，再决定角度。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${ballsLeft}</strong><span>剩余弹珠</span></div>
            <div class="result-card__stat"><strong>+${bonus}</strong><span>过关奖励</span></div>
            <div class="result-card__stat"><strong>${levelIndex + 1} / ${LEVEL_TOTAL}</strong><span>关卡</span></div>
            <div class="result-card__stat"><strong>+${dewGain}</strong><span>花露</span></div>
          </div>
          ${nextFlower ? `<p class="result-card__flower">${icon('leaf', 15)} 新图鉴：<strong>${nextFlower.name}</strong> · 第 ${meta.flowers.length} / ${MARBLE_FLOWERS.length} 朵</p>` : ''}
          <div class="result-card__actions">
            ${
              finalLevel
                ? `<button class="btn btn--coral" type="button" id="marble-again">再来一局 ${icon('restart', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="marble-exit">回到游乐场</button>`
                : `<button class="btn btn--coral" type="button" id="marble-next">${expeditionEnd ? '开始下一轮远征' : toolDue ? '选择园丁工具' : '下一关'} ${icon('arrow-right', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="marble-exit">回到游乐场</button>`
            }
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#marble-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#marble-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#marble-next')?.addEventListener('click', () => {
      if (expeditionEnd) startNextExpedition();
      else if (toolDue) showToolChoice();
      else loadLevel(levelIndex + 1);
    });
    (els.overlay.querySelector('#marble-next') || els.overlay.querySelector('#marble-again'))?.focus({ preventScroll: true });
  }

  function showToolChoice() {
    if (phase !== 'level-clear') return;
    phase = 'tool-choice';
    const pool = [...MARBLE_TOOLS];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    toolChoices = pool.slice(0, 3);
    const nextLayer = (levelIndex + 1) % EXPEDITION_LAYERS;
    const nextTheme = themeOrder[Math.floor(nextLayer / 5) % themeOrder.length].name;
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card marble-tool-panel" role="dialog" aria-modal="true" aria-labelledby="marble-tool-title">
          <span class="result-card__icon">${icon('sparkles', 28)}</span>
          <h2 id="marble-tool-title">选一件园丁工具</h2>
          <p class="result-card__desc">工具会保留到本轮远征结束。选一件，带着它进入第 ${nextLayer + 1} 层 · ${nextTheme}。</p>
          <div class="upgrade-cards">
            ${toolChoices
              .map(
                (tool, index) => `
                <button class="upgrade-card" type="button" data-tool="${tool.id}">
                  <span class="upgrade-card__key">${index + 1}</span>
                  <span class="upgrade-card__icon">${icon(tool.icon, 24)}</span>
                  <strong>${tool.name}</strong>
                  <span>${tool.desc}</span>
                </button>
              `,
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelectorAll('[data-tool]').forEach((button) => {
      button.addEventListener('click', () => chooseTool(button.dataset.tool));
    });
    els.overlay.querySelector('[data-tool]')?.focus({ preventScroll: true });
  }

  function chooseTool(id) {
    if (phase !== 'tool-choice') return;
    if (!MARBLE_TOOLS.some((tool) => tool.id === id)) return;
    tools.push(id);
    config = buildRunConfig();
    toolPickedForLevel = levelIndex;
    ctx.playSfx('select');
    loadLevel(levelIndex + 1);
  }

  function startNextExpedition() {
    tools = [];
    config = buildRunConfig();
    toolPickedForLevel = -1;
    themeOrder = shuffledThemes(Math.floor((levelIndex + 1) / EXPEDITION_LAYERS));
    loadLevel(levelIndex + 1);
  }

  function renderGardeners() {
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card marble-gardener-panel" role="dialog" aria-modal="true" aria-labelledby="marble-gardener-title">
          <span class="result-card__icon">${icon('leaf', 28)}</span>
          <h2 id="marble-gardener-title">选择园丁</h2>
          <p class="result-card__desc">花露 <strong>${meta.dew}</strong> · 每过一关获得花露；解锁后永久可用。切换园丁会立即改变本局规则（每关初始弹珠类效果从下一关生效）。</p>
          <div class="marble-gardener-grid">
            ${MARBLE_GARDENERS.map((gardener) => {
              const unlocked = meta.unlocked.includes(gardener.id);
              const active = meta.active === gardener.id;
              const affordable = unlocked || meta.dew >= gardener.cost;
              const status = active ? '使用中' : unlocked ? '已解锁' : `解锁 · ${gardener.cost} 花露`;
              return `
                <button class="marble-gardener-card ${active ? 'is-active' : ''} ${unlocked ? '' : 'is-locked'}" type="button" data-gardener="${gardener.id}" ${affordable ? '' : 'disabled'} aria-pressed="${active}">
                  <span class="marble-gardener-card__icon">${icon(gardener.icon, 20)}</span>
                  <strong>${gardener.name}</strong>
                  <small>${gardener.title}</small>
                  <span>${gardener.desc}</span>
                  <em>${status}</em>
                </button>
              `;
            }).join('')}
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" data-gardener-close>继续远征</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('[data-gardener-close]')?.addEventListener('click', closeGardeners);
    els.overlay.querySelectorAll('[data-gardener]').forEach((button) => {
      button.addEventListener('click', () => {
        const gardener = MARBLE_GARDENERS.find((item) => item.id === button.dataset.gardener);
        if (!gardener) return;
        if (!meta.unlocked.includes(gardener.id)) {
          if (meta.dew < gardener.cost) return;
          meta.dew -= gardener.cost;
          meta.unlocked.push(gardener.id);
          ctx.playSfx('sparkle');
        }
        meta.active = gardener.id;
        saveMarbleMeta(meta);
        config = buildRunConfig();
        refreshBossHint();
        updateHud();
        renderGardeners();
      });
    });
    els.overlay.querySelector('.marble-gardener-card.is-active')?.focus({ preventScroll: true });
  }

  function showGardeners() {
    if (gardenerOpen || phase !== 'playing') return;
    gardenerOpen = true;
    gardenerWasPaused = paused;
    paused = true;
    updateHud();
    renderGardeners();
  }

  function closeGardeners() {
    if (!gardenerOpen) return;
    gardenerOpen = false;
    els.overlay.innerHTML = '';
    paused = gardenerWasPaused;
    lastFrame = performance.now();
    updateHud();
  }

  function renderFlowers() {
    const owned = new Set(meta.flowers);
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card marble-flower-panel" role="dialog" aria-modal="true" aria-labelledby="marble-flower-title">
          <span class="result-card__icon">${icon('book', 28)}</span>
          <h2 id="marble-flower-title">花庭图鉴</h2>
          <p class="result-card__desc">已收集 <strong>${meta.flowers.length}</strong> / ${MARBLE_FLOWERS.length} 朵 · 每清一关，按当前主题点亮一朵新花；跨远征保留。</p>
          ${MARBLE_THEMES.map((theme, themeIndex) => {
            const flowers = MARBLE_FLOWERS.filter((flower) => flower.theme === themeIndex);
            const got = flowers.filter((flower) => owned.has(flower.id)).length;
            return `
              <div class="marble-flower-group">
                <p class="marble-flower-group__title">${theme.name} <span>${got} / ${flowers.length}</span></p>
                <div class="marble-flower-grid">
                  ${flowers.map((flower) => {
                    const unlocked = owned.has(flower.id);
                    return `
                      <div class="marble-flower-card ${unlocked ? '' : 'is-locked'}" title="${unlocked ? flower.name : '尚未点亮'}">
                        <span>${icon(unlocked ? flower.icon : 'help', 18)}</span>
                        <strong>${unlocked ? flower.name : '？？？'}</strong>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')}
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" data-flower-close>继续远征</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('[data-flower-close]')?.addEventListener('click', closeFlowers);
  }

  function showFlowers() {
    if (flowerOpen || phase !== 'playing') return;
    flowerOpen = true;
    flowerWasPaused = paused;
    paused = true;
    updateHud();
    renderFlowers();
  }

  function closeFlowers() {
    if (!flowerOpen) return;
    flowerOpen = false;
    els.overlay.innerHTML = '';
    paused = flowerWasPaused;
    lastFrame = performance.now();
    updateHud();
  }

  function showLevelFail() {
    phase = 'failed';
    ctx.onFinish(score, false);
    ctx.playSfx('fail');
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="marble-fail-title">
          <span class="result-card__icon is-lose">${icon('sparkles', 28)}</span>
          <h2 id="marble-fail-title">弹珠用完了</h2>
          <p class="result-card__desc">这一关还剩 ${targetsLeft()} 个橙色花苞。下一次，先瞄准花苞最密的地方，再让绿色花苞帮你补一颗弹珠。</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${levelIndex + 1} / ${LEVEL_TOTAL}</strong><span>到达关卡</span></div>
            <div class="result-card__stat"><strong>${targetsLeft()}</strong><span>剩余花苞</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(bestBefore, score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="marble-retry">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="marble-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#marble-retry')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#marble-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#marble-retry')?.focus({ preventScroll: true });
  }

  function loadLevel(index) {
    levelIndex = clamp(index, 0, LEVEL_TOTAL - 1);
    level = createMarbleLevel(ctx.mode, levelIndex, Math.random);
    ballsLeft = config.balls;
    activeBall = null;
    levelCleared = false;
    missStreak = 0;
    activeBallHitOrange = false;
    activeBallOrangeHits = 0;
    feverMs = 0;
    phase = 'playing';
    pointerActive = false;
    aimAngle = -Math.PI / 2;
    particles.length = 0;
    floats.length = 0;
    els.overlay.innerHTML = '';
    const bossHitsNeeded = Math.max(1, Math.ceil(2 / Math.max(1, Math.floor(config.bossDamage ?? 1))));
    els.hint.textContent =
      (levelIndex + 1) % 5 === 0
        ? `花王层：带皇冠的 3 个花王花苞各要打 ${bossHitsNeeded} 次；清掉它们就能过关。`
        : '按住画布拖动瞄准，松手发射。先清掉所有橙色花苞；绿色花苞会额外奖励一颗弹珠。';
    updateHud();
  }

  function refreshBossHint() {
    if (phase !== 'playing' || (levelIndex + 1) % 5 !== 0) return;
    const bossHitsNeeded = Math.max(1, Math.ceil(2 / Math.max(1, Math.floor(config.bossDamage ?? 1))));
    els.hint.textContent = `花王层：带皇冠的 3 个花王花苞各要打 ${bossHitsNeeded} 次；清掉它们就能过关。`;
  }

  function pointerToWorld(event) {
    const rect = els.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  function updateAim(event) {
    if (activeBall || phase !== 'playing' || paused) return;
    const point = pointerToWorld(event);
    const dx = point.x - MARBLE_LAUNCHER.x;
    const dy = point.y - MARBLE_LAUNCHER.y;
    let angle;
    if (dy < -42) angle = Math.atan2(dy, dx);
    else angle = -Math.PI / 2 + clamp(dx / (W * 0.43), -1, 1) * 1.08;
    aimAngle = clamp(angle, -Math.PI + 0.42, -0.42);
  }

  function onPointerMove(event) {
    if (pointerActive || event.pointerType === 'mouse') updateAim(event);
  }

  function onPointerDown(event) {
    if (activeBall || phase !== 'playing' || paused) return;
    event.preventDefault();
    pointerActive = true;
    updateAim(event);
    els.canvas.setPointerCapture?.(event.pointerId);
  }

  function onPointerUp(event) {
    if (!pointerActive) return;
    pointerActive = false;
    if (!activeBall && phase === 'playing' && !paused) launchBall();
  }

  function onPointerCancel() {
    pointerActive = false;
  }

  function onKeyDown(event) {
    if (paused || document.body.classList.contains('modal-open')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      aimAngle = clamp(aimAngle + (event.key === 'ArrowLeft' ? -0.07 : 0.07), -Math.PI + 0.42, -0.42);
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      launchBall();
    }
  }

  function updateBall(dt) {
    if (!activeBall) return;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let i = 0; i < steps && activeBall; i += 1) {
      const result = stepMarbleBall(activeBall, level.pegs, dt / steps, config);
      if (result.hits.length) applyHits(result.hits);
      if (result.bossHits?.length) applyBossHits(result.bossHits);
      activeBall.trail.push({ x: activeBall.x, y: activeBall.y });
      if (activeBall.trail.length > 18) activeBall.trail.shift();
      if (result.drained) {
        if (!activeBallHitOrange && !levelCleared) missStreak += 1;
        activeBall = null;
        if (levelCleared) {
          showLevelClear();
        } else if (ballsLeft <= 0) {
          showLevelFail();
        } else {
          els.hint.textContent = assistReady()
            ? '追踪保底已就绪：下一发会主动追向最近的橙色花苞。'
            : '弹珠落到底部了。还有机会，重新瞄准再发射。';
          ctx.playSfx('click');
        }
        updateHud();
        return;
      }
    }
  }

  function drawBackground() {
    const theme = currentTheme();
    const gradient = g.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, theme.top);
    gradient.addColorStop(0.55, theme.mid);
    gradient.addColorStop(1, theme.bottom);
    g.fillStyle = gradient;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255, 236, 173, 0.06)';
    g.beginPath();
    g.arc(680, 130, 170, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(184, 226, 161, 0.05)';
    g.beginPath();
    g.arc(100, 640, 220, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 18; i += 1) {
      const x = (i * 127 + 43) % W;
      const y = (i * 73 + 61) % H;
      g.fillStyle = `rgba(255, 246, 206, ${0.06 + (i % 3) * 0.02})`;
      g.beginPath();
      g.arc(x, y, 1.5 + (i % 2), 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawPeg(peg) {
    const alpha = peg.hit ? Math.max(0, peg.fade ?? 0) : 1;
    if (alpha <= 0.01) return;
    const colors = PEG_COLORS[peg.kind] || PEG_COLORS.blue;
    g.save();
    g.globalAlpha = alpha;
    if (peg.kind === 'orange') {
      g.shadowColor = 'rgba(255, 181, 99, 0.55)';
      g.shadowBlur = 18;
    } else if (peg.kind === 'green') {
      g.shadowColor = 'rgba(187, 232, 144, 0.4)';
      g.shadowBlur = 12;
    }
    const gradient = g.createRadialGradient(peg.x - 5, peg.y - 6, 2, peg.x, peg.y, peg.r);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(1, colors[1]);
    g.fillStyle = gradient;
    g.beginPath();
    g.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255, 255, 255, 0.28)';
    g.beginPath();
    g.arc(peg.x - 4, peg.y - 5, 4.5, 0, Math.PI * 2);
    g.fill();
    if (peg.kind === 'orange') {
      g.strokeStyle = 'rgba(255, 227, 166, 0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(peg.x, peg.y, peg.r + 5, 0, Math.PI * 2);
      g.stroke();
      if (targetsLeft() <= 6) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 220);
        g.strokeStyle = `rgba(255, 224, 151, ${(targetsLeft() <= 3 ? 0.32 : 0.2) + pulse * 0.28})`;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(peg.x, peg.y, peg.r + 9 + pulse * 4, 0, Math.PI * 2);
        g.stroke();
      }
      if (peg.boss) {
        g.strokeStyle = peg.hitFlash > 0 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 232, 168, 0.92)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(peg.x, peg.y, peg.r + 7, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#ffe8a8';
        g.font = '800 16px "Avenir Next", "PingFang SC", sans-serif';
        g.textAlign = 'center';
        g.fillText('♛', peg.x, peg.y - peg.r - 7);
        g.fillStyle = '#fff5d7';
        for (let i = 0; i < (peg.hp ?? 1); i += 1) {
          g.beginPath();
          g.arc(peg.x - 5 + i * 10, peg.y + peg.r + 4, 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else if (peg.kind === 'green') {
      g.fillStyle = '#f5ffd7';
      g.beginPath();
      g.arc(peg.x, peg.y, 3.4, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawAim() {
    if (activeBall || phase !== 'playing') return;
    g.save();
    g.strokeStyle = 'rgba(255, 241, 200, 0.68)';
    g.lineWidth = 3;
    g.setLineDash([3, 12]);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(MARBLE_LAUNCHER.x, MARBLE_LAUNCHER.y - 26);
    g.lineTo(
      MARBLE_LAUNCHER.x + Math.cos(aimAngle) * 152,
      MARBLE_LAUNCHER.y - 26 + Math.sin(aimAngle) * 152,
    );
    g.stroke();
    g.restore();
  }

  function drawLauncher() {
    g.save();
    g.fillStyle = 'rgba(8, 22, 18, 0.24)';
    g.beginPath();
    g.ellipse(MARBLE_LAUNCHER.x, MARBLE_LAUNCHER.y + 30, 70, 18, 0, 0, Math.PI * 2);
    g.fill();
    const gradient = g.createLinearGradient(0, MARBLE_LAUNCHER.y - 18, 0, MARBLE_LAUNCHER.y + 40);
    gradient.addColorStop(0, '#dcb474');
    gradient.addColorStop(1, '#8e5a38');
    g.fillStyle = gradient;
    roundRect(g, MARBLE_LAUNCHER.x - 52, MARBLE_LAUNCHER.y - 10, 104, 48, 22);
    g.fill();
    g.fillStyle = '#f5e5b9';
    g.beginPath();
    g.ellipse(MARBLE_LAUNCHER.x, MARBLE_LAUNCHER.y - 10, 35, 11, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#517d57';
    g.beginPath();
    g.ellipse(MARBLE_LAUNCHER.x - 46, MARBLE_LAUNCHER.y + 12, 18, 9, -0.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8bb474';
    g.beginPath();
    g.ellipse(MARBLE_LAUNCHER.x + 44, MARBLE_LAUNCHER.y + 18, 22, 9, 0.4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function drawBall(ball) {
    g.save();
    for (let i = 0; i < ball.trail.length; i += 1) {
      const point = ball.trail[i];
      g.fillStyle = `rgba(255, 231, 174, ${0.04 + (i / ball.trail.length) * 0.24})`;
      g.beginPath();
      g.arc(point.x, point.y, 3 + (i / ball.trail.length) * 7, 0, Math.PI * 2);
      g.fill();
    }
    const gradient = g.createRadialGradient(ball.x - 5, ball.y - 6, 2, ball.x, ball.y, ball.r);
    gradient.addColorStop(0, '#fff8df');
    gradient.addColorStop(0.55, '#f1c46f');
    gradient.addColorStop(1, '#b77a3d');
    g.fillStyle = gradient;
    g.shadowColor = 'rgba(255, 218, 135, 0.6)';
    g.shadowBlur = 16;
    g.beginPath();
    g.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255, 255, 255, 0.6)';
    g.beginPath();
    g.arc(ball.x - 4, ball.y - 5, 3.4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function draw() {
    drawBackground();
    for (const peg of level.pegs) drawPeg(peg);
    drawLauncher();
    drawAim();
    if (activeBall) drawBall(activeBall);
    for (const particle of particles) {
      g.globalAlpha = Math.max(0, particle.ttl / particle.max);
      g.fillStyle = particle.color;
      g.beginPath();
      g.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    for (const float of floats) {
      g.globalAlpha = Math.max(0, float.ttl / float.max);
      g.fillStyle = float.color;
      g.font = '800 20px "Avenir Next", "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText(float.text, float.x, float.y);
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255, 244, 204, 0.1)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, W - 2, H - 2);
  }

  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const rawDt = Math.min(0.035, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    let dt = rawDt;
    if (feverMs > 0) {
      feverMs = Math.max(0, feverMs - rawDt * 1000);
      dt *= 0.42;
    }
    if (!paused) {
      updateEffects(dt);
      if (activeBall && phase === 'playing') updateBall(dt);
    }
    draw();
  }

  els.canvas.addEventListener('pointermove', onPointerMove);
  els.canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);
  els.restart.addEventListener('click', () => ctx.restart());
  els.gardenersSide?.addEventListener('click', showGardeners);
  els.flowersSide?.addEventListener('click', showFlowers);

  updateHud();
  draw();
  raf = requestAnimationFrame(frame);

  const handle = {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
    },
    pause() {
      paused = true;
      updateHud();
    },
    resume() {
      paused = false;
      lastFrame = performance.now();
      updateHud();
    },
  };

  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      levelIndex,
      score,
      ballsLeft,
      targetsLeft: targetsLeft(),
      bossLeft: bossLeft(),
      missStreak,
      tools: [...tools],
      dew: meta.dew,
      gardener: meta.active,
      unlockedGardeners: [...meta.unlocked],
      flowers: [...meta.flowers],
      flowerCount: meta.flowers.length,
      theme: currentTheme().name,
      themeOrder: themeOrder.map((theme) => theme.name),
      expedition: Math.floor(levelIndex / EXPEDITION_LAYERS) + 1,
      layer: (levelIndex % EXPEDITION_LAYERS) + 1,
      phase,
      paused,
      activeBall: activeBall ? { ...activeBall, trail: undefined } : null,
      aimAngle,
      feverMs,
    });
    handle.debugLaunch = (angle) => {
      if (typeof angle === 'number') aimAngle = angle;
      launchBall();
      return Boolean(activeBall);
    };
    handle.debugClearTargets = () => {
      for (const peg of level.pegs) {
        if (peg.kind === 'orange') {
          peg.hit = true;
          peg.fade = 1;
        }
      }
      levelCleared = true;
      if (!activeBall) showLevelClear();
      return targetsLeft();
    };
  }

  return handle;
}
