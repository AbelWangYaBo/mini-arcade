// 原始超进化 · 实时 3D 战场（Three.js + Blender 导出的 GLB 角色）
//
// 设计取舍（v22.1）：
// - 战场是真正的实时 3D 场景：透视相机、三点光、阴影、雾、粒子、实时动画与镜头震动；
// - 16 个角色（10 兵种 + 5 敌人 + 时空恶霸）由 scripts/blender/primal_units.py 在 Blender
//   里建模并导出 GLB（不是预渲染贴图），在 Three.js 中按节点做程序化动画；
// - 棋盘、图鉴、面板、封面等 2D 场景继续用 mmx 生成的美术；WebGL 不可用时自动回退到
//   原来的 2.5D 背景 + 精灵方案（DOM 渲染），所以不会因为 3D 坏掉而玩不了。
//
// 这个模块只通过动态 import 加载，首页与其它游戏不会下载 three。

const UNIT_BASE = 'assets/primal3d/units/';
const BASE_BASE = 'assets/primal3d/bases/';
const BEASTS = new Set(['sabertooth', 'dragon', 'alien']);
const ALLY_YAW = 0.95;
const ENEMY_YAW = -0.95;

export function is3DSupported() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

// 世界坐标：x=0.05 是我方营地，x=0.95 是敌方营地；三条兵线用 z 区分前后。
const WORLD = {
  xMin: -5.6,
  xSpan: 11.2,
  lanes: [0.95, 0.05, -0.85],
  allyBaseX: -6.05,
  enemyBaseX: 6.05,
  bossX: 5.05,
  humanoidScale: 0.74,
  beastScale: 0.66,
  bossScale: 1.32,
};

function worldX(x) {
  return WORLD.xMin + Math.max(0, Math.min(1, x)) * WORLD.xSpan;
}

function laneZ(lane) {
  return WORLD.lanes[Math.max(0, Math.min(2, Math.round(lane) || 0))];
}

const ERA_CFG = {
  1: {
    key: 'stone',
    sky: ['#e26a3a', '#ff9a56', '#ffd28a', '#ffe8c2'],
    fog: '#e8a468',
    fogNear: 18,
    fogFar: 42,
    ground: '#5f7636',
    ground2: '#4c622c',
    path: '#a67c48',
    pathEdge: '#7a5c36',
    hemiSky: '#ffe4bc',
    hemiGround: '#4b3a22',
    key: '#ffd9a0',
    keyInt: 2.7,
    rim: '#ff8a4a',
    rimInt: 1.5,
    sun: { x: -7.2, y: 4.7, r: 2.0, color: '#fff0bc', opacity: 0.95 },
    sunDir: [-6, 11, 7],
    hill: '#7a5a3a',
    motes: { color: '#ffe0a0', count: 26, size: 0.085, area: { x: [-7.5, 7.5], y: [0.4, 4.4], z: [-3.2, 2.6] }, vel: { x: 0.12, y: 0.12, z: 0 } },
  },
  2: {
    key: 'bronze',
    sky: ['#c97a3a', '#f2b060', '#ffd894', '#fff2cf'],
    fog: '#edc58a',
    fogNear: 18,
    fogFar: 42,
    ground: '#8a7a4a',
    ground2: '#74663c',
    path: '#c2a66a',
    pathEdge: '#9c8450',
    hemiSky: '#ffeccb',
    hemiGround: '#4f3d25',
    key: '#ffe0ae',
    keyInt: 2.8,
    rim: '#ffa25a',
    rimInt: 1.4,
    sun: { x: 6.4, y: 5.0, r: 1.9, color: '#fff4cf', opacity: 0.9 },
    sunDir: [5, 11, 7],
    hill: '#8a6a3f',
    motes: { color: '#ffe9b0', count: 22, size: 0.075, area: { x: [-7.5, 7.5], y: [0.5, 4.6], z: [-3.2, 2.6] }, vel: { x: 0.1, y: 0.14, z: 0 } },
  },
  3: {
    key: 'feudal',
    sky: ['#b84a44', '#e8785a', '#ffb078', '#ffe2b4'],
    fog: '#e7a577',
    fogNear: 18,
    fogFar: 42,
    ground: '#7c705c',
    ground2: '#665b4a',
    path: '#b8a47c',
    pathEdge: '#92805e',
    hemiSky: '#ffe1c2',
    hemiGround: '#4a3a2a',
    key: '#ffd7a8',
    keyInt: 2.6,
    rim: '#ff7a5a',
    rimInt: 1.5,
    sun: { x: -6.6, y: 4.5, r: 2.0, color: '#ffedc2', opacity: 0.92 },
    sunDir: [-6, 10, 7],
    hill: '#7a5a4a',
    motes: { color: '#ffc2b0', count: 26, size: 0.095, area: { x: [-7.5, 7.5], y: [1.2, 5.2], z: [-3.2, 2.8] }, vel: { x: 0.28, y: -0.22, z: 0.05 }, additive: false },
  },
  4: {
    key: 'steam',
    sky: ['#2f4a52', '#6f8072', '#b8a878', '#e0c48a'],
    fog: '#b8a67e',
    fogNear: 16,
    fogFar: 38,
    ground: '#5a544c',
    ground2: '#48433c',
    path: '#7a6c5a',
    pathEdge: '#5e5446',
    hemiSky: '#f0dfb8',
    hemiGround: '#3f382e',
    key: '#ffe1b0',
    keyInt: 2.5,
    rim: '#ff9a5a',
    rimInt: 1.6,
    sun: { x: 6.8, y: 4.6, r: 1.8, color: '#ffe9bc', opacity: 0.72 },
    sunDir: [6, 10, 7],
    hill: '#5a5a4a',
    motes: { color: '#f2e2c0', count: 24, size: 0.11, area: { x: [-7.5, 7.5], y: [0.8, 5.2], z: [-3.2, 2.8] }, vel: { x: 0.24, y: 0.18, z: 0 }, opacity: 0.5, additive: false },
  },
  5: {
    key: 'space',
    sky: ['#04061a', '#0c1030', '#241a4a', '#3a2a66'],
    fog: '#1a1838',
    fogNear: 18,
    fogFar: 46,
    ground: '#322a48',
    ground2: '#241e38',
    path: '#4f4270',
    pathEdge: '#3a3058',
    hemiSky: '#9a8cff',
    hemiGround: '#1a1630',
    key: '#dfe6ff',
    keyInt: 2.2,
    rim: '#b06aff',
    rimInt: 2.0,
    sun: null,
    sunDir: [-4, 11, 7],
    hill: '#241e3c',
    motes: { color: '#b6a0ff', count: 30, size: 0.1, area: { x: [-7.5, 7.5], y: [0.5, 5.2], z: [-3.2, 2.8] }, vel: { x: 0.05, y: 0.16, z: 0 } },
  },
};

// ---------- 小工具 ----------

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gradientTexture(THREE, stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach((color, i) => grad.addColorStop(i / Math.max(1, stops.length - 1), color));
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function patternTexture(THREE, kind, colors) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = colors.bg;
  g.fillRect(0, 0, size, size);
  if (kind === 'tiles') {
    g.strokeStyle = colors.line;
    g.lineWidth = 3;
    for (let i = 0; i <= size; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, size);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(size, i);
      g.stroke();
    }
    g.fillStyle = colors.hi;
    for (let y = 0; y < size; y += 32) {
      for (let x = 0; x < size; x += 32) {
        if ((x / 32 + y / 32) % 2 === 0) g.fillRect(x + 3, y + 3, 26, 26);
      }
    }
  } else if (kind === 'cobble') {
    g.strokeStyle = colors.line;
    g.lineWidth = 4;
    for (let row = 0; row < 6; row += 1) {
      const y = row * 24;
      const off = row % 2 ? 14 : 0;
      for (let x = -20; x < size; x += 34) {
        g.beginPath();
        g.roundRect(x + off, y + 2, 30, 20, 8);
        g.stroke();
      }
    }
  } else if (kind === 'dirt') {
    const rng = makeRng(91);
    for (let i = 0; i < 70; i += 1) {
      const r = 2 + rng() * 9;
      g.fillStyle = i % 2 ? colors.line : colors.hi;
      g.globalAlpha = 0.25 + rng() * 0.3;
      g.beginPath();
      g.ellipse(rng() * size, rng() * size, r, r * (0.4 + rng() * 0.6), rng() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  } else if (kind === 'craters') {
    const rng = makeRng(77);
    for (let i = 0; i < 26; i += 1) {
      const r = 4 + rng() * 12;
      g.fillStyle = i % 2 ? colors.line : colors.hi;
      g.globalAlpha = 0.35;
      g.beginPath();
      g.arc(rng() * size, rng() * size, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// ---------- 环境构建 ----------

function buildEnvironment(THREE, eraId, camera) {
  const cfg = ERA_CFG[eraId] || ERA_CFG[1];
  const group = new THREE.Group();
  group.name = `era-${eraId}`;
  const rng = makeRng(eraId * 7919 + 17);
  const anim = { banners: [], lanterns: [], gears: [], floaters: [], flames: [], motes: [], spinners: [], pulses: [] };
  const matCache = new Map();

  function mat(color, opts = {}) {
    const { rough = 0.85, metal = 0, emissive = null, emissiveIntensity = 1, flat = false, transparent = false, opacity = 1, side = THREE.FrontSide, map = null } = opts;
    const key = `${color}|${rough}|${metal}|${emissive}|${emissiveIntensity}|${flat}|${transparent}|${opacity}|${side}|${map ? map.uuid : ''}`;
    if (matCache.has(key)) return matCache.get(key);
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: metal,
      flatShading: flat,
      transparent,
      opacity,
      side,
      map,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? emissiveIntensity : 0,
    });
    matCache.set(key, m);
    return m;
  }

  function add(geo, material, o = {}) {
    const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, cast = true, receive = false, parent = group, name = '' } = o;
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  const geoCache = new Map();
  function boxGeo(w, h, d) {
    const k = `b|${w}|${h}|${d}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
    return geoCache.get(k);
  }
  function sphereGeo(r, ws = 20, hs = 14) {
    const k = `s|${r}|${ws}|${hs}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.SphereGeometry(r, ws, hs));
    return geoCache.get(k);
  }
  function cylGeo(rt, rb, h, seg = 16) {
    const k = `c|${rt}|${rb}|${h}|${seg}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.CylinderGeometry(rt, rb, h, seg));
    return geoCache.get(k);
  }
  function coneGeo(r, h, seg = 14) {
    const k = `k|${r}|${h}|${seg}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.ConeGeometry(r, h, seg));
    return geoCache.get(k);
  }
  function icoGeo(r, detail = 0) {
    const k = `i|${r}|${detail}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.IcosahedronGeometry(r, detail));
    return geoCache.get(k);
  }

  function box(w, h, d, color, o = {}) {
    return add(boxGeo(w, h, d), o.material || mat(color, o), o);
  }
  function ball(r, color, o = {}) {
    return add(sphereGeo(r, o.ws || 20, o.hs || 14), o.material || mat(color, o), o);
  }
  function cyl(rt, rb, h, color, o = {}) {
    return add(cylGeo(rt, rb, h, o.seg || 16), o.material || mat(color, o), o);
  }
  function cone(r, h, color, o = {}) {
    return add(coneGeo(r, h, o.seg || 14), o.material || mat(color, o), o);
  }
  function rock(x, z, scale = 1, color = '#7a7a6a', o = {}) {
    return add(icoGeo(0.6 * scale, 0), mat(color, { rough: 0.95, flat: true }), {
      x,
      y: 0.34 * scale + (o.y || 0),
      z,
      rx: rng() * 0.5,
      ry: rng() * Math.PI * 2,
      rz: rng() * 0.4,
      sx: 1 + rng() * 0.5,
      sy: 0.75 + rng() * 0.4,
      sz: 1 + rng() * 0.5,
      cast: o.cast !== false,
      receive: false,
    });
  }
  function crystal(x, z, color = '#b98cf0', scale = 1, y = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const m = mat(color, { rough: 0.25, emissive: color, emissiveIntensity: 1.1, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 3; i += 1) {
      const h = (0.5 + rng() * 0.6) * scale;
      add(new THREE.OctahedronGeometry(0.16 * scale, 0), m, {
        x: (i - 1) * 0.18 * scale,
        y: h * 0.5,
        z: (rng() - 0.5) * 0.2 * scale,
        rx: (rng() - 0.5) * 0.3,
        rz: (rng() - 0.5) * 0.45,
        sy: h / (0.32 * scale),
        cast: true,
        parent: g,
      });
    }
    group.add(g);
    anim.pulses.push({ mesh: g, phase: rng() * 6, speed: 1.2 + rng() * 0.8, base: 1 });
    return g;
  }

  function tree(x, z, scale = 1, foliage = ['#4f7a34', '#6a9a44', '#3f6a2c'], trunk = '#6b4a2c') {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const t = mat(trunk, { rough: 0.95 });
    add(cylGeo(0.14 * scale, 0.2 * scale, 1.7 * scale, 10), t, { y: 0.85 * scale, parent: g });
    for (let i = 0; i < 4; i += 1) {
      const r = (0.62 - i * 0.06) * scale;
      add(icoGeo(r, 1), mat(foliage[i % foliage.length], { rough: 0.92 }), {
        x: (rng() - 0.5) * 0.7 * scale,
        y: (1.75 + i * 0.42) * scale,
        z: (rng() - 0.5) * 0.6 * scale,
        ry: rng() * 6,
        sx: 1.05,
        sy: 0.9,
        sz: 1.05,
        parent: g,
      });
    }
    group.add(g);
    return g;
  }

  function pine(x, z, scale = 1, colors = ['#3f6a3c', '#4f7a44', '#2f5632']) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    add(cylGeo(0.13 * scale, 0.19 * scale, 1.4 * scale, 9), mat('#5e432a', { rough: 0.95 }), { y: 0.7 * scale, parent: g });
    for (let i = 0; i < 3; i += 1) {
      add(coneGeo((0.85 - i * 0.2) * scale, 1.1 * scale, 10), mat(colors[i % colors.length], { rough: 0.92 }), {
        y: (1.55 + i * 0.62) * scale,
        ry: rng() * 3,
        parent: g,
      });
    }
    group.add(g);
    return g;
  }

  function grass(x, z, color = '#6f8a3c', scale = 1) {
    const m = mat(color, { rough: 0.95 });
    for (let i = 0; i < 4; i += 1) {
      add(coneGeo(0.06 * scale, (0.3 + rng() * 0.24) * scale, 5), m, {
        x: x + (rng() - 0.5) * 0.28,
        y: 0.16 * scale,
        z: z + (rng() - 0.5) * 0.2,
        rx: (rng() - 0.5) * 0.3,
        rz: (rng() - 0.5) * 0.4,
        cast: false,
      });
    }
  }

  function banner(x, z, color, o = {}) {
    const { h = 2.4, w = 0.62, clothH = 1.0, face = 1 } = o;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    add(cylGeo(0.035, 0.05, h, 8), mat('#5e432a', { rough: 0.9 }), { y: h / 2, parent: g });
    add(sphereGeo(0.09, 10, 8), mat('#e8b34f', { rough: 0.35, metal: 0.6 }), { y: h + 0.04, parent: g });
    const cloth = add(new THREE.PlaneGeometry(w, clothH, 4, 3), mat(color, { rough: 0.9, side: THREE.DoubleSide }), {
      x: face * w * 0.5,
      y: h - clothH * 0.5 - 0.08,
      z: 0.02,
      cast: true,
      parent: g,
    });
    // simple emblem stripe
    add(new THREE.PlaneGeometry(w * 0.42, clothH * 0.42), mat('#ffe2a0', { rough: 0.8, side: THREE.DoubleSide }), {
      x: face * w * 0.5,
      y: h - clothH * 0.5 - 0.08,
      z: 0.035,
      parent: g,
    });
    group.add(g);
    anim.banners.push({ cloth, phase: rng() * 6, base: 0 });
    return g;
  }

  function lantern(x, y, z, color = '#ff7a4a', scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    add(sphereGeo(0.22 * scale, 14, 10), mat(color, { rough: 0.35, emissive: color, emissiveIntensity: 1.9 }), { sy: 1.12, parent: g });
    add(cylGeo(0.11 * scale, 0.13 * scale, 0.09 * scale, 10), mat('#3a2a20', { rough: 0.6 }), { y: 0.26 * scale, parent: g });
    add(cylGeo(0.08 * scale, 0.1 * scale, 0.09 * scale, 10), mat('#3a2a20', { rough: 0.6 }), { y: -0.26 * scale, parent: g });
    add(coneGeo(0.06 * scale, 0.26 * scale, 8), mat('#e8b34f', { rough: 0.6 }), { y: -0.42 * scale, parent: g });
    group.add(g);
    anim.lanterns.push({ mesh: g, phase: rng() * 6, amp: 0.08 });
    return g;
  }

  function campfire(x, z, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const stone = mat('#6f6a5e', { rough: 0.95, flat: true });
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      add(icoGeo(0.16 * scale, 0), stone, { x: Math.cos(a) * 0.46 * scale, y: 0.1 * scale, z: Math.sin(a) * 0.46 * scale, ry: rng() * 3, sx: 1.1, sy: 0.8, sz: 1.1, parent: g });
    }
    const log = mat('#5a3a22', { rough: 0.95 });
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      add(cylGeo(0.07 * scale, 0.08 * scale, 0.86 * scale, 8), log, { x: Math.cos(a) * 0.2 * scale, y: 0.22 * scale, z: Math.sin(a) * 0.2 * scale, rx: 0.75, rz: a + 0.3, parent: g });
    }
    const flame = new THREE.Group();
    flame.position.y = 0.26 * scale;
    const f1 = add(coneGeo(0.26 * scale, 0.9 * scale, 8), mat('#ffb347', { rough: 0.4, emissive: '#ff9a2a', emissiveIntensity: 3.0, transparent: true, opacity: 0.95 }), { y: 0.44 * scale, parent: flame });
    const f2 = add(coneGeo(0.17 * scale, 0.62 * scale, 8), mat('#ffe08a', { rough: 0.4, emissive: '#ffd35a', emissiveIntensity: 3.2, transparent: true, opacity: 0.96 }), { x: 0.1 * scale, y: 0.34 * scale, z: 0.06 * scale, parent: flame });
    const f3 = add(coneGeo(0.13 * scale, 0.5 * scale, 8), mat('#ff8a3a', { rough: 0.4, emissive: '#ff6a2a', emissiveIntensity: 2.8, transparent: true, opacity: 0.92 }), { x: -0.12 * scale, y: 0.28 * scale, z: -0.07 * scale, parent: flame });
    g.add(flame);
    const light = new THREE.PointLight('#ff9a4a', 14 * scale, 7 * scale, 2);
    light.position.set(x, 0.9 * scale, z);
    group.add(light);
    group.add(g);
    anim.flames.push({ group: flame, light, phase: rng() * 6, base: 14 * scale });
    return g;
  }

  function addMotes(opts) {
    const { count = 24, color = '#ffe0a0', size = 0.09, area = { x: [-7, 7], y: [0.4, 4], z: [-3, 2] }, vel = { x: 0, y: 0.12, z: 0 }, opacity = 0.85, additive = true, jitter = 0.3 } = opts;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = area.x[0] + rng() * (area.x[1] - area.x[0]);
      positions[i * 3 + 1] = area.y[0] + rng() * (area.y[1] - area.y[0]);
      positions[i * 3 + 2] = area.z[0] + rng() * (area.z[1] - area.z[0]);
      speeds[i] = 0.6 + rng() * 0.9;
      phases[i] = rng() * 6.28;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    group.add(points);
    anim.motes.push({ points, geo, positions, speeds, phases, area, vel, jitter });
    return points;
  }

  let skyTexture = null;
  function buildSky() {
    skyTexture = gradientTexture(THREE, cfg.sky);
    if (cfg.sun) {
      const sun = new THREE.Mesh(
        new THREE.CircleGeometry(cfg.sun.r, 32),
        new THREE.MeshBasicMaterial({ color: cfg.sun.color, transparent: true, opacity: cfg.sun.opacity, depthWrite: false, fog: false }),
      );
      sun.position.set(cfg.sun.x, cfg.sun.y, -19);
      sun.renderOrder = -9;
      group.add(sun);
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(cfg.sun.r * 2.2, 32),
        new THREE.MeshBasicMaterial({ color: cfg.sun.color, transparent: true, opacity: 0.18, depthWrite: false, fog: false }),
      );
      glow.position.set(cfg.sun.x, cfg.sun.y, -19.2);
      glow.renderOrder = -9;
      group.add(glow);
    }
    // clouds
    if (eraId !== 5) {
      const cloudMat = new THREE.MeshBasicMaterial({ color: '#fff0d6', transparent: true, opacity: 0.55, depthWrite: false, fog: false });
      for (let i = 0; i < 5; i += 1) {
        const c = new THREE.Group();
        const cx = -14 + i * 7 + rng() * 3;
        const cy = 3.5 + rng() * 1.6;
        for (let j = 0; j < 4; j += 1) {
          const m = new THREE.Mesh(new THREE.SphereGeometry(1.2 + rng() * 0.9, 10, 8), cloudMat);
          m.position.set((j - 1.5) * 1.5, (rng() - 0.5) * 0.5, 0);
          m.scale.set(1.6, 0.62, 0.8);
          c.add(m);
        }
        c.position.set(cx, cy, -17);
        group.add(c);
      }
    }
    // distant hills / silhouettes
    if (eraId === 5) {
      // stars
      const starGeo = new THREE.BufferGeometry();
      const n = 340;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i += 1) {
        pos[i * 3] = -24 + rng() * 48;
        pos[i * 3 + 1] = 0.5 + rng() * 11;
        pos[i * 3 + 2] = -28 + rng() * 10;
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#dfe6ff', size: 0.14, transparent: true, opacity: 0.95, depthWrite: false, fog: false, sizeAttenuation: true }));
      stars.renderOrder = -8;
      group.add(stars);
      // ringed planet
      const planet = new THREE.Mesh(new THREE.SphereGeometry(2.1, 28, 20), new THREE.MeshStandardMaterial({ color: '#6a4a9a', roughness: 0.8, emissive: '#2a1a4a', emissiveIntensity: 0.5, fog: false }));
      planet.position.set(-7.2, 5.6, -19);
      group.add(planet);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.15, 8, 40), new THREE.MeshBasicMaterial({ color: '#c9a8f0', transparent: true, opacity: 0.7, fog: false }));
      ring.position.copy(planet.position);
      ring.rotation.set(1.15, 0.2, 0.3);
      group.add(ring);
      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), new THREE.MeshStandardMaterial({ color: '#8f9ad0', roughness: 0.9, emissive: '#3a3a6a', emissiveIntensity: 0.6, fog: false }));
      moon.position.set(8.4, 4.8, -17);
      group.add(moon);
    } else {
      const hillMat = new THREE.MeshStandardMaterial({ color: cfg.hill, roughness: 1, flatShading: true });
      for (let i = 0; i < 7; i += 1) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(3.2 + rng() * 3.4, 10, 7), hillMat);
        m.position.set(-16 + i * 5.4 + rng() * 2, 0.2 + rng() * 1.3, -18 - rng() * 5);
        m.scale.set(1.4, 0.8 + rng() * 0.7, 1);
        m.rotation.y = rng() * 6;
        group.add(m);
      }
      if (eraId === 1) {
        // volcano
        const v = new THREE.Mesh(new THREE.ConeGeometry(5.4, 7.6, 12), new THREE.MeshStandardMaterial({ color: '#4a3528', roughness: 1, flatShading: true }));
        v.position.set(-8.5, 2.6, -19);
        group.add(v);
        const crater = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff9a3a', fog: false }));
        crater.position.set(-8.5, 6.4, -18.8);
        group.add(crater);
      }
      if (eraId === 4) {
        // distant factory silhouettes
        const sil = new THREE.MeshStandardMaterial({ color: '#3f4038', roughness: 1 });
        for (let i = 0; i < 5; i += 1) {
          const h = 2.6 + rng() * 3.4;
          const b = new THREE.Mesh(new THREE.BoxGeometry(2.2 + rng() * 1.6, h, 2), sil);
          b.position.set(-12 + i * 5.6, h / 2, -17 - rng() * 3);
          group.add(b);
          const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.4 + rng() * 2, 10), sil);
          stack.position.set(b.position.x + 0.6, h + 1.2, b.position.z);
          group.add(stack);
        }
      }
    }
  }

  function buildGround() {
    let groundMap = null;
    let pathMap = null;
    if (eraId === 1) {
      groundMap = patternTexture(THREE, 'dirt', { bg: cfg.ground, line: cfg.ground2, hi: '#6f8a40' });
      groundMap.repeat.set(7, 4);
      pathMap = patternTexture(THREE, 'dirt', { bg: cfg.path, line: '#8a6238', hi: '#b98c54' });
      pathMap.repeat.set(6, 2);
    } else if (eraId === 2) {
      groundMap = patternTexture(THREE, 'dirt', { bg: cfg.ground, line: cfg.ground2, hi: '#9a8a58' });
      groundMap.repeat.set(7, 4);
      pathMap = patternTexture(THREE, 'tiles', { bg: cfg.path, line: '#a98f58', hi: '#cdb47c' });
      pathMap.repeat.set(8, 2.2);
    } else if (eraId === 3) {
      groundMap = patternTexture(THREE, 'tiles', { bg: '#93846c', line: '#7a6d58', hi: '#9d8f76' });
      groundMap.repeat.set(10, 7);
      pathMap = patternTexture(THREE, 'tiles', { bg: '#c9b58a', line: '#ad9a72', hi: '#d4c299' });
      pathMap.repeat.set(8, 2.4);
    } else if (eraId === 4) {
      groundMap = patternTexture(THREE, 'cobble', { bg: '#6d655a', line: '#544d43', hi: '#766e62' });
      groundMap.repeat.set(10, 7);
      pathMap = patternTexture(THREE, 'cobble', { bg: '#8c7d68', line: '#71624f', hi: '#998a73' });
      pathMap.repeat.set(8, 2.4);
    } else if (eraId === 5) {
      groundMap = patternTexture(THREE, 'craters', { bg: '#3a3052', line: '#241e3c', hi: '#4a3f68' });
      groundMap.repeat.set(8, 5);
      pathMap = patternTexture(THREE, 'craters', { bg: '#5a4a7a', line: '#40345a', hi: '#6a5a8c' });
      pathMap.repeat.set(8, 2.2);
    }
    const groundMat = mat(cfg.ground, { rough: 0.96, map: groundMap });
    add(new THREE.PlaneGeometry(46, 28, 1, 1), groundMat, { rx: -Math.PI / 2, y: 0, receive: true, cast: false });
    // path
    add(new THREE.PlaneGeometry(15.2, 4.8, 1, 1), mat(cfg.path, { rough: 0.94, map: pathMap }), { rx: -Math.PI / 2, y: 0.015, receive: true, cast: false });
    // path borders: low curb stones
    const curb = mat(cfg.pathEdge, { rough: 0.95, flat: true });
    for (let i = 0; i < 18; i += 1) {
      const x = -7 + i * 0.82 + (rng() - 0.5) * 0.2;
      for (const z of [2.45, -2.45]) {
        add(icoGeo(0.14 + rng() * 0.08, 0), curb, { x, y: 0.05, z: z + (rng() - 0.5) * 0.12, ry: rng() * 3, sx: 1.3, sy: 0.55, sz: 1, cast: false });
      }
    }
    // scattered tufts / rocks on the sides
    for (let i = 0; i < 26; i += 1) {
      const x = -8 + rng() * 16;
      const z = (rng() > 0.5 ? 1 : -1) * (2.8 + rng() * 1.8);
      if (eraId === 5) {
        if (i % 4 === 0) crystal(x, z, '#b98cf0', 0.6 + rng() * 0.5);
      } else if (eraId === 4) {
        if (i % 3 === 0) rock(x, z, 0.4 + rng() * 0.3, '#5a544a');
      } else {
        grass(x, z, eraId === 3 ? '#7a8a4a' : eraId === 2 ? '#8a8a3c' : '#5f7a38', 0.8 + rng() * 0.6);
        if (i % 4 === 0) rock(x, z, 0.35 + rng() * 0.4, eraId === 3 ? '#8a8272' : '#6f6a58');
      }
    }
  }

  // ---------- 各时代基地与道具 ----------

  function stoneBase() {
    // ally: cave + thatched hut + totem + meat rack
    const caveRock = ['#7a6a52', '#6a5c46', '#8a7a60'];
    for (let i = 0; i < 5; i += 1) {
      rock(-7.2 + i * 0.5, -1.9 + (i % 2) * 0.3, 1.1 + (i % 2) * 0.3, caveRock[i % 3], { y: 0.2 });
    }
    rock(-7.0, -1.3, 1.4, '#6a5c46', { y: 0.5 });
    rock(-5.9, -1.5, 1.2, '#7a6a52', { y: 0.4 });
    rock(-6.5, -2.0, 1.0, '#5a4c3a', { y: 1.2 });
    // hut
    const hut = new THREE.Group();
    hut.position.set(-6.35, 0, -0.55);
    add(cylGeo(0.72, 0.82, 1.15, 12), mat('#c9a36a', { rough: 0.92 }), { y: 0.58, parent: hut });
    add(coneGeo(1.12, 1.15, 12), mat('#a8783f', { rough: 0.95 }), { y: 1.62, parent: hut });
    add(new THREE.CircleGeometry(0.34, 14), mat('#3a2a1c', { rough: 0.95 }), { x: 0.36, y: 0.55, z: 0.72, ry: 0.5, parent: hut, cast: false });
    add(sphereGeo(0.12, 10, 8), mat('#ffcf7a', { rough: 0.4, emissive: '#ffb347', emissiveIntensity: 2.2 }), { x: 0.36, y: 0.68, z: 0.75, parent: hut });
    group.add(hut);
    // totem
    const totem = new THREE.Group();
    totem.position.set(-5.55, 0, -1.55);
    add(cylGeo(0.16, 0.2, 2.0, 10), mat('#8a5a35', { rough: 0.92 }), { y: 1.0, parent: totem });
    for (let i = 0; i < 3; i += 1) {
      add(sphereGeo(0.24, 12, 10), mat(i === 1 ? '#c94a3a' : '#b9853f', { rough: 0.8 }), { y: 0.6 + i * 0.55, sx: 1.0, sy: 0.82, sz: 1.0, parent: totem });
      add(sphereGeo(0.045, 8, 6), mat('#2a211a', { rough: 0.4 }), { x: 0.14, y: 0.64 + i * 0.55, z: 0.18, parent: totem });
      add(sphereGeo(0.045, 8, 6), mat('#2a211a', { rough: 0.4 }), { x: -0.14, y: 0.64 + i * 0.55, z: 0.18, parent: totem });
    }
    add(coneGeo(0.26, 0.42, 8), mat('#c94a3a', { rough: 0.9 }), { y: 2.18, parent: totem });
    group.add(totem);
    // meat rack
    const rack = new THREE.Group();
    rack.position.set(-5.65, 0, -0.2);
    for (const x of [-0.42, 0.42]) add(cylGeo(0.045, 0.055, 1.35, 8), mat('#6b4526', { rough: 0.92 }), { x, y: 0.67, parent: rack });
    add(cylGeo(0.045, 0.045, 1.05, 8), mat('#6b4526', { rough: 0.92 }), { y: 1.32, rz: Math.PI / 2, parent: rack });
    for (let i = 0; i < 3; i += 1) {
      add(sphereGeo(0.14, 12, 9), mat('#c9704a', { rough: 0.85 }), { x: -0.28 + i * 0.28, y: 1.02, z: 0.02, sx: 0.75, sy: 1.2, sz: 0.75, parent: rack });
      add(cylGeo(0.012, 0.012, 0.24, 6), mat('#e8d8b0', { rough: 0.8 }), { x: -0.28 + i * 0.28, y: 1.22, parent: rack });
    }
    group.add(rack);
    campfire(-5.35, 1.35, 1.35);
    banner(-4.7, -1.75, '#c94a3a', { h: 2.5, w: 0.66, face: 1 });
    banner(-6.9, 0.9, '#b9853f', { h: 2.2, w: 0.56, face: 1 });
    // jungle trees at back / sides
    tree(-8.4, -2.2, 1.5);
    tree(-7.6, 1.8, 1.2);
    tree(7.8, -2.4, 1.5);
    tree(8.2, 1.6, 1.25);
    tree(4.9, -2.9, 1.05);
    tree(-4.6, -2.9, 1.0);
    // ferns
    for (const [x, z] of [[-7.4, 0.6], [-4.4, 1.6], [7.2, 0.6], [4.6, 1.8], [-8.0, -0.6]]) {
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        add(coneGeo(0.16, 0.8, 6), mat('#4f7a34', { rough: 0.92 }), { x: x + Math.cos(a) * 0.25, y: 0.34, z: z + Math.sin(a) * 0.25, rx: Math.cos(a) * 0.9, rz: Math.sin(a) * 0.9, sx: 0.7, sy: 1, sz: 0.28, cast: false });
      }
    }

    // enemy: dark bone cave with red banners
    const darkRock = ['#4a3a30', '#3a2e26', '#5a4638'];
    for (let i = 0; i < 5; i += 1) {
      rock(5.9 + i * 0.48, -1.9 + (i % 2) * 0.25, 1.15 + (i % 2) * 0.25, darkRock[i % 3], { y: 0.3 });
    }
    rock(5.7, -1.35, 1.35, '#3a2e26', { y: 0.55 });
    rock(6.9, -1.45, 1.25, '#4a3a30', { y: 0.45 });
    rock(6.3, -2.0, 1.15, '#2f2620', { y: 1.25 });
    // skull on top
    add(sphereGeo(0.42, 16, 12), mat('#efe3c6', { rough: 0.7 }), { x: 6.15, y: 2.65, z: -1.7, sx: 1.0, sy: 0.9, sz: 0.95 });
    add(sphereGeo(0.11, 10, 8), mat('#2a1a12', { rough: 0.5 }), { x: 5.98, y: 2.68, z: -1.36 });
    add(sphereGeo(0.11, 10, 8), mat('#2a1a12', { rough: 0.5 }), { x: 6.34, y: 2.68, z: -1.36 });
    for (const x of [6.02, 6.28]) add(coneGeo(0.09, 0.34, 7), mat('#efe3c6', { rough: 0.7 }), { x, y: 2.3, z: -1.35, rx: Math.PI });
    // red banners + spikes
    banner(5.35, -1.7, '#a83226', { h: 2.8, w: 0.72, face: -1 });
    banner(7.0, -1.65, '#8f2e24', { h: 2.5, w: 0.66, face: -1 });
    for (const [x, z] of [[5.35, 1.5], [6.0, 1.7], [6.6, 1.45], [4.8, 1.1]]) {
      add(coneGeo(0.12, 0.7, 7), mat('#e8d8b0', { rough: 0.8 }), { x, y: 0.3, z, rx: 0.15, rz: (rng() - 0.5) * 0.4 });
    }
    // bone pile
    for (let i = 0; i < 5; i += 1) {
      add(cylGeo(0.05, 0.06, 0.7 + rng() * 0.5, 8), mat('#efe3c6', { rough: 0.75 }), { x: 5.1 + rng() * 1.8, y: 0.12 + rng() * 0.12, z: 1.0 + rng() * 0.8, rx: 1.2 + rng() * 0.5, rz: rng() * 2 });
    }
    // enemy glow
    const glow = new THREE.PointLight('#ff5a3a', 10, 8, 2);
    glow.position.set(6.1, 1.4, -1.0);
    group.add(glow);
    anim.pulses.push({ mesh: glow, phase: 0, speed: 2.2, base: 10, light: true });
    addMotes({ ...cfg.motes, count: 14, color: '#ffd27a', area: { x: [-6.4, -4.4], y: [0.5, 2.2], z: [0.4, 2.0] }, vel: { x: 0.05, y: 0.42, z: 0 } });
  }

  function bronzeBase() {
    // ally: bronze hall with dome, columns, brazier
    const hall = new THREE.Group();
    hall.position.set(-6.4, 0, -0.9);
    add(boxGeo(3.0, 0.24, 2.2), mat('#a88f5c', { rough: 0.85 }), { y: 0.12, receive: true, parent: hall });
    add(boxGeo(2.4, 0.22, 1.8), mat('#b9a06a', { rough: 0.82 }), { y: 0.35, receive: true, parent: hall });
    add(cylGeo(0.92, 1.02, 1.3, 14), mat('#b9853f', { rough: 0.65 }), { y: 1.1, parent: hall });
    add(cylGeo(1.08, 0.92, 0.26, 14), mat('#c9973f', { rough: 0.45, metal: 0.55 }), { y: 1.88, parent: hall });
    add(coneGeo(1.16, 0.85, 14), mat('#8f6a2f', { rough: 0.6, metal: 0.35 }), { y: 2.42, parent: hall });
    add(sphereGeo(0.16, 12, 10), mat('#ffe2a0', { rough: 0.3, emissive: '#ffcf7a', emissiveIntensity: 2.4 }), { y: 2.92, parent: hall });
    // columns
    for (const [x, z] of [[-1.18, 0.82], [1.18, 0.82], [-1.18, -0.82], [1.18, -0.82]]) {
      add(cylGeo(0.11, 0.13, 1.7, 10), mat('#d0a850', { rough: 0.42, metal: 0.55 }), { x, y: 1.1, z, parent: hall });
      add(cylGeo(0.16, 0.16, 0.12, 10), mat('#8f6a2f', { rough: 0.5, metal: 0.4 }), { x, y: 1.98, z, parent: hall });
    }
    // door + glow
    add(new THREE.CircleGeometry(0.4, 16), mat('#3a2a1c', { rough: 0.95 }), { x: 0.5, y: 1.0, z: 0.94, ry: 0.28, parent: hall, cast: false });
    add(sphereGeo(0.14, 10, 8), mat('#ffcf7a', { rough: 0.35, emissive: '#ffb347', emissiveIntensity: 2.2 }), { x: 0.5, y: 1.16, z: 0.98, parent: hall });
    group.add(hall);
    // brazier
    const brazier = new THREE.Group();
    brazier.position.set(-5.35, 0, 1.35);
    add(cylGeo(0.1, 0.16, 0.9, 10), mat('#8f6a2f', { rough: 0.5, metal: 0.45 }), { y: 0.45, parent: brazier });
    add(cylGeo(0.4, 0.24, 0.3, 12), mat('#c9973f', { rough: 0.4, metal: 0.6 }), { y: 1.0, parent: brazier });
    add(coneGeo(0.28, 0.6, 8), mat('#ffb347', { rough: 0.4, emissive: '#ff9a2a', emissiveIntensity: 2.6, transparent: true, opacity: 0.94 }), { y: 1.42, parent: brazier });
    add(coneGeo(0.17, 0.42, 8), mat('#ffe08a', { rough: 0.4, emissive: '#ffd35a', emissiveIntensity: 2.8, transparent: true, opacity: 0.95 }), { y: 1.36, parent: brazier });
    const bl = new THREE.PointLight('#ffb060', 12, 7, 2);
    bl.position.set(-5.35, 1.5, 1.35);
    group.add(bl);
    group.add(brazier);
    anim.flames.push({ group: brazier, light: bl, phase: 1.4, base: 12 });
    // totem poles + banners
    for (const [x, z, c] of [[-4.8, -1.8, '#c94a3a'], [-7.2, 0.8, '#3f6ea8'], [-4.3, 0.2, '#c94a3a']]) banner(x, z, c, { h: 2.5, w: 0.64, face: 1 });
    // trees
    tree(-8.5, -2.1, 1.35);
    tree(-8.2, 1.6, 1.15);
    tree(7.9, -2.3, 1.4);
    tree(8.3, 1.7, 1.2);
    tree(4.8, -2.8, 1.0);
    tree(-4.4, -2.9, 0.95);

    // enemy: bronze gate with dragon head + towers
    const gate = new THREE.Group();
    gate.position.set(6.45, 0, -0.9);
    add(boxGeo(2.6, 2.0, 1.2), mat('#8a6a3f', { rough: 0.7 }), { y: 1.0, parent: gate });
    add(boxGeo(2.9, 0.34, 1.5), mat('#b9853f', { rough: 0.5, metal: 0.45 }), { y: 2.16, parent: gate });
    for (const x of [-1.02, 1.02]) {
      add(cylGeo(0.46, 0.54, 2.7, 12), mat('#a87a38', { rough: 0.62 }), { x, y: 1.35, z: 0.18, parent: gate });
      add(coneGeo(0.66, 0.9, 12), mat('#7a5a2a', { rough: 0.6, metal: 0.35 }), { x, y: 3.05, z: 0.18, parent: gate });
      add(sphereGeo(0.14, 10, 8), mat('#ffb347', { rough: 0.3, emissive: '#ff9a2a', emissiveIntensity: 2.2 }), { x, y: 2.4, z: 0.62, parent: gate });
    }
    // gate opening + glow
    add(new THREE.CircleGeometry(0.62, 18), mat('#2a1c12', { rough: 0.95 }), { x: 0, y: 0.86, z: 0.62, parent: gate, cast: false });
    add(new THREE.RingGeometry(0.62, 0.76, 20), mat('#c9973f', { rough: 0.4, metal: 0.6 }), { x: 0, y: 0.86, z: 0.64, parent: gate, cast: false });
    // dragon head crest
    const head = new THREE.Group();
    head.position.set(0, 2.65, 0.55);
    add(sphereGeo(0.46, 16, 12), mat('#a83226', { rough: 0.55 }), { sx: 1.05, sy: 0.9, sz: 0.95, parent: head });
    add(sphereGeo(0.28, 14, 10), mat('#c94a3a', { rough: 0.55 }), { x: 0.34, y: -0.1, z: 0.2, sx: 1.1, sy: 0.8, sz: 0.9, parent: head });
    for (const s of [-1, 1]) {
      add(coneGeo(0.1, 0.5, 8), mat('#e8b34f', { rough: 0.35, metal: 0.6 }), { x: s * 0.26, y: 0.42, z: -0.06, rx: -0.2, rz: -s * 0.5, parent: head });
      add(sphereGeo(0.07, 8, 6), mat('#ffe08a', { rough: 0.2, emissive: '#ffb347', emissiveIntensity: 2.8 }), { x: s * 0.18 + 0.1, y: 0.06, z: 0.36, parent: head });
    }
    for (const s of [-1, 1]) add(coneGeo(0.055, 0.22, 7), mat('#fff4d8', { rough: 0.5 }), { x: 0.36 + s * 0.09, y: -0.3, z: 0.32, rx: Math.PI, parent: head });
    gate.add(head);
    group.add(gate);
    banner(5.45, -1.6, '#8f2e24', { h: 2.7, w: 0.7, face: -1 });
    banner(7.25, -1.5, '#3f6ea8', { h: 2.5, w: 0.64, face: -1 });
    for (const [x, z] of [[5.2, 1.4], [5.9, 1.6], [6.6, 1.35], [7.2, 1.1]]) rock(x, z, 0.42, '#8a7a5a');
    const glow = new THREE.PointLight('#ff8a4a', 9, 7, 2);
    glow.position.set(6.4, 1.6, 0.2);
    group.add(glow);
    anim.pulses.push({ mesh: glow, phase: 0.8, speed: 2.4, base: 9, light: true });
    addMotes({ ...cfg.motes, count: 16, color: '#ffe6a8', area: { x: [-6.4, -4.4], y: [0.6, 2.6], z: [0.2, 2.0] }, vel: { x: 0.08, y: 0.36, z: 0 } });
  }

  function feudalBase() {
    // ally: red-column golden-roof pavilion
    const hall = new THREE.Group();
    hall.position.set(-6.45, 0, -0.85);
    add(boxGeo(3.1, 0.28, 2.3), mat('#b8a888', { rough: 0.9 }), { y: 0.14, receive: true, parent: hall });
    add(boxGeo(2.7, 0.26, 1.9), mat('#cbb994', { rough: 0.88 }), { y: 0.42, receive: true, parent: hall });
    // red columns
    for (const [x, z] of [[-1.05, 0.72], [1.05, 0.72], [-1.05, -0.72], [1.05, -0.72]]) {
      add(cylGeo(0.13, 0.15, 1.9, 12), mat('#b2362a', { rough: 0.62 }), { x, y: 1.48, z, parent: hall });
      add(cylGeo(0.2, 0.22, 0.16, 12), mat('#e8d8b0', { rough: 0.8 }), { x, y: 0.58, z, parent: hall });
    }
    // walls + door + window glow
    add(boxGeo(1.7, 1.3, 1.2), mat('#e8d8b0', { rough: 0.9 }), { y: 1.28, parent: hall });
    add(boxGeo(0.8, 1.05, 0.12), mat('#6a2a20', { rough: 0.85 }), { y: 1.2, z: 0.66, parent: hall });
    for (const s of [-1, 1]) {
      add(boxGeo(0.4, 0.52, 0.1), mat('#ffcf7a', { rough: 0.4, emissive: '#ffb347', emissiveIntensity: 1.7 }), { x: s * 0.86, y: 1.52, z: 0.64, parent: hall });
    }
    // golden hip roof (stacked tiers + upturned eaves)
    add(boxGeo(3.0, 0.2, 2.2), mat('#e8b34f', { rough: 0.42, metal: 0.55 }), { y: 2.42, parent: hall });
    add(boxGeo(2.4, 0.22, 1.7), mat('#d9a03c', { rough: 0.42, metal: 0.55 }), { y: 2.68, parent: hall });
    add(coneGeo(1.35, 0.95, 4), mat('#c98f32', { rough: 0.45, metal: 0.5 }), { y: 3.22, ry: Math.PI / 4, parent: hall });
    for (const [x, z] of [[-1.55, 1.15], [1.55, 1.15], [-1.55, -1.15], [1.55, -1.15]]) {
      add(coneGeo(0.26, 0.5, 6), mat('#e8b34f', { rough: 0.42, metal: 0.55 }), { x, y: 2.46, z, rx: 0.35, rz: x > 0 ? -0.5 : 0.5, parent: hall });
    }
    add(sphereGeo(0.16, 12, 10), mat('#ffe08a', { rough: 0.3, metal: 0.5, emissive: '#ffb347', emissiveIntensity: 1.6 }), { y: 3.78, parent: hall });
    // lanterns hanging
    lantern(-7.75, 2.1, 0.35, '#ff6a4a', 0.95);
    lantern(-5.25, 2.1, 0.35, '#ff6a4a', 0.95);
    group.add(hall);
    // stone lantern + banners + trees
    for (const [x, z] of [[-5.1, 1.55], [-7.4, 1.3]]) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      add(cylGeo(0.14, 0.2, 0.8, 8), mat('#9a9488', { rough: 0.9 }), { y: 0.4, parent: g });
      add(boxGeo(0.42, 0.4, 0.42), mat('#b8b0a0', { rough: 0.85 }), { y: 1.0, parent: g });
      add(sphereGeo(0.16, 10, 8), mat('#ffcf7a', { rough: 0.35, emissive: '#ffb347', emissiveIntensity: 2.2 }), { y: 1.02, parent: g });
      add(coneGeo(0.42, 0.34, 4), mat('#8a8478', { rough: 0.9 }), { y: 1.38, ry: Math.PI / 4, parent: g });
      group.add(g);
    }
    banner(-4.55, -1.85, '#b2362a', { h: 2.6, w: 0.68, face: 1 });
    banner(-7.55, -0.4, '#e8b34f', { h: 2.4, w: 0.58, face: 1 });
    tree(-8.6, -2.0, 1.35, ['#c9583a', '#e07a4a', '#a8422a'], '#5a3a28');
    tree(-8.3, 1.7, 1.15, ['#d96a4a', '#e88a5a', '#b84a30'], '#5a3a28');
    tree(8.0, -2.4, 1.4, ['#c9583a', '#e07a4a', '#a8422a'], '#5a3a28');
    tree(8.4, 1.6, 1.2, ['#d96a4a', '#e88a5a', '#b84a30'], '#5a3a28');
    tree(4.6, -2.9, 0.95, ['#d96a4a', '#e88a5a', '#b84a30'], '#5a3a28');

    // enemy: stone fortress gate + towers + stone lions
    const fort = new THREE.Group();
    fort.position.set(6.5, 0, -0.95);
    add(boxGeo(3.2, 2.2, 1.1), mat('#8a8478', { rough: 0.92 }), { y: 1.1, parent: fort });
    for (let i = 0; i < 7; i += 1) {
      add(boxGeo(0.34, 0.38, 1.15), mat('#9a9488', { rough: 0.9 }), { x: -1.45 + i * 0.48, y: 2.38, parent: fort });
    }
    add(new THREE.CircleGeometry(0.66, 18), mat('#2a2018', { rough: 0.95 }), { y: 0.9, z: 0.57, parent: fort, cast: false });
    add(new THREE.RingGeometry(0.66, 0.82, 20), mat('#b2362a', { rough: 0.7 }), { y: 0.9, z: 0.6, parent: fort, cast: false });
    for (const x of [-1.35, 1.35]) {
      add(boxGeo(0.95, 3.1, 1.3), mat('#7a7468', { rough: 0.92 }), { x, y: 1.55, z: 0.1, parent: fort });
      for (let i = 0; i < 3; i += 1) add(boxGeo(0.26, 0.3, 1.34), mat('#8a8478', { rough: 0.9 }), { x: x - 0.3 + i * 0.3, y: 3.24, z: 0.1, parent: fort });
      add(coneGeo(0.78, 0.7, 4), mat('#3a4a52', { rough: 0.7 }), { x, y: 3.7, ry: Math.PI / 4, z: 0.1, parent: fort });
      add(sphereGeo(0.16, 10, 8), mat('#ffb347', { rough: 0.3, emissive: '#ff9a2a', emissiveIntensity: 2.4 }), { x, y: 2.3, z: 0.78, parent: fort });
    }
    // stone lions
    for (const x of [-0.62, 0.62]) {
      const lion = new THREE.Group();
      lion.position.set(x, 0, 1.25);
      add(boxGeo(0.5, 0.34, 0.7), mat('#b0a898', { rough: 0.9 }), { y: 0.3, parent: lion });
      add(sphereGeo(0.3, 14, 10), mat('#c2baa8', { rough: 0.88 }), { y: 0.72, z: 0.12, sx: 1.0, sy: 0.95, sz: 1.05, parent: lion });
      add(sphereGeo(0.24, 12, 9), mat('#d0c8b4', { rough: 0.85 }), { y: 1.02, z: 0.24, sx: 1.05, sy: 0.95, sz: 1.0, parent: lion });
      for (const s of [-1, 1]) {
        add(sphereGeo(0.07, 8, 6), mat('#3a342c', { rough: 0.5 }), { x: s * 0.1, y: 1.08, z: 0.45, parent: lion });
        add(sphereGeo(0.1, 8, 6), mat('#b0a898', { rough: 0.9 }), { x: s * 0.17, y: 1.24, z: 0.16, parent: lion });
      }
      add(sphereGeo(0.1, 8, 6), mat('#8a8272', { rough: 0.8 }), { y: 0.98, z: 0.46, parent: lion });
      group.add(lion);
    }
    group.add(fort);
    banner(5.25, -1.65, '#b2362a', { h: 2.8, w: 0.72, face: -1 });
    banner(7.35, -1.55, '#3a4a52', { h: 2.5, w: 0.64, face: -1 });
    for (const [x, z] of [[4.9, 1.4], [5.5, 1.6], [6.4, 1.45], [7.0, 1.2]]) rock(x, z, 0.38, '#8a8478');
    const glow = new THREE.PointLight('#ff8a4a', 9, 8, 2);
    glow.position.set(6.4, 1.8, 0.4);
    group.add(glow);
    anim.pulses.push({ mesh: glow, phase: 2.1, speed: 2.0, base: 9, light: true });
    addMotes({ ...cfg.motes, count: 20, color: '#ffc2b0', area: { x: [-7.6, 7.6], y: [1.0, 5.0], z: [-2.6, 2.8] }, vel: { x: 0.32, y: -0.2, z: 0.06 }, additive: false });
  }

  function steamBase() {
    // ally: brick workshop + chimney + gears + crane
    const shop = new THREE.Group();
    shop.position.set(-6.55, 0, -0.85);
    add(boxGeo(2.6, 1.7, 1.8), mat('#9a5a3a', { rough: 0.9 }), { y: 0.86, parent: shop });
    add(boxGeo(2.9, 0.24, 2.1), mat('#4f4a42', { rough: 0.85 }), { y: 1.8, parent: shop });
    add(boxGeo(1.0, 1.2, 0.12), mat('#3a2e24', { rough: 0.9 }), { x: 0.3, y: 0.82, z: 0.92, parent: shop });
    for (const [x, y] of [[-0.62, 1.18], [0.72, 1.18], [-0.62, 0.66], [0.72, 0.66]]) {
      add(boxGeo(0.42, 0.36, 0.1), mat('#ffcf7a', { rough: 0.35, emissive: '#ffb347', emissiveIntensity: 2.0 }), { x, y, z: 0.92, parent: shop });
    }
    // chimney
    add(cylGeo(0.28, 0.36, 2.4, 12), mat('#7a4630', { rough: 0.9 }), { x: -1.05, y: 2.6, z: -0.35, parent: shop });
    add(cylGeo(0.36, 0.38, 0.2, 12), mat('#4f4a42', { rough: 0.8 }), { x: -1.05, y: 3.86, z: -0.35, parent: shop });
    // gear on wall
    const gear = new THREE.Group();
    gear.position.set(-6.55 - 0.2, 1.55, -0.85 + 0.98);
    add(new THREE.TorusGeometry(0.42, 0.11, 8, 18), mat('#c9973f', { rough: 0.42, metal: 0.65 }), { parent: gear });
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      add(boxGeo(0.16, 0.16, 0.14), mat('#c9973f', { rough: 0.42, metal: 0.65 }), { x: Math.cos(a) * 0.52, y: Math.sin(a) * 0.52, parent: gear });
    }
    add(cylGeo(0.14, 0.14, 0.2, 10), mat('#8a6527', { rough: 0.45, metal: 0.55 }), { rx: Math.PI / 2, parent: gear });
    group.add(gear);
    anim.gears.push({ mesh: gear, speed: 0.9 });
    // crane
    const crane = new THREE.Group();
    crane.position.set(-5.2, 0, -1.35);
    add(cylGeo(0.1, 0.14, 3.0, 10), mat('#5a4a3a', { rough: 0.7, metal: 0.3 }), { y: 1.5, parent: crane });
    add(boxGeo(2.2, 0.14, 0.16), mat('#5a4a3a', { rough: 0.7, metal: 0.3 }), { x: 0.85, y: 2.95, parent: crane });
    add(cylGeo(0.02, 0.02, 1.2, 6), mat('#3a3028', { rough: 0.7 }), { x: 1.75, y: 2.36, parent: crane });
    add(sphereGeo(0.14, 10, 8), mat('#c9973f', { rough: 0.45, metal: 0.6 }), { x: 1.75, y: 1.72, parent: crane });
    group.add(crane);
    // crates + barrels
    for (const [x, z, s] of [[-7.7, 0.9, 0.7], [-7.4, 0.6, 0.55], [-4.9, 1.7, 0.6]]) {
      add(boxGeo(0.8 * s, 0.8 * s, 0.8 * s), mat('#a8783f', { rough: 0.9 }), { x, y: 0.4 * s, z, ry: rng() * 0.6 });
    }
    for (const [x, z] of [[-8.0, 0.3], [-4.6, -1.6]]) {
      add(cylGeo(0.32, 0.32, 0.78, 12), mat('#7a5a3a', { rough: 0.85 }), { x, y: 0.39, z });
      add(cylGeo(0.34, 0.34, 0.08, 12), mat('#c9973f', { rough: 0.45, metal: 0.6 }), { x, y: 0.6, z });
    }
    group.add(shop);
    banner(-4.6, -1.9, '#c94a3a', { h: 2.6, w: 0.66, face: 1 });
    banner(-7.6, -1.9, '#3f8a8a', { h: 2.3, w: 0.58, face: 1 });
    pine(-8.5, -2.3, 1.25, ['#3f5a44', '#4a6a4c', '#334a3a']);
    pine(8.1, -2.5, 1.35, ['#3f5a44', '#4a6a4c', '#334a3a']);
    pine(4.7, -2.9, 1.0, ['#3f5a44', '#4a6a4c', '#334a3a']);
    pine(-4.3, -2.9, 0.95, ['#3f5a44', '#4a6a4c', '#334a3a']);

    // enemy: iron foundry with smokestacks + glowing furnace
    const foundry = new THREE.Group();
    foundry.position.set(6.55, 0, -0.95);
    add(boxGeo(2.9, 2.1, 1.9), mat('#5a4a44', { rough: 0.88 }), { y: 1.06, parent: foundry });
    add(boxGeo(3.2, 0.3, 2.1), mat('#3a3430', { rough: 0.82 }), { y: 2.2, parent: foundry });
    for (const x of [-0.95, 0.85]) {
      add(cylGeo(0.28, 0.36, 3.0, 12), mat('#4a403c', { rough: 0.85 }), { x, y: 3.55, z: -0.4, parent: foundry });
      add(cylGeo(0.38, 0.4, 0.22, 12), mat('#2f2a28', { rough: 0.8 }), { x, y: 5.12, z: -0.4, parent: foundry });
      add(sphereGeo(0.2, 10, 8), mat('#ff6a2a', { rough: 0.3, emissive: '#ff4a1a', emissiveIntensity: 2.6 }), { x, y: 5.2, z: -0.4, parent: foundry });
    }
    // furnace arch
    add(new THREE.CircleGeometry(0.68, 18), mat('#2a1a14', { rough: 0.95 }), { y: 0.92, z: 0.97, parent: foundry, cast: false });
    add(new THREE.RingGeometry(0.68, 0.86, 20), mat('#c9973f', { rough: 0.45, metal: 0.6 }), { y: 0.92, z: 1.0, parent: foundry, cast: false });
    add(sphereGeo(0.4, 12, 10), mat('#ff8a3a', { rough: 0.35, emissive: '#ff5a1a', emissiveIntensity: 2.4, transparent: true, opacity: 0.9 }), { y: 0.72, z: 0.9, parent: foundry });
    // pipes + tanks
    for (const [x, y, len] of [[-1.3, 1.4, 1.0], [1.2, 2.0, 0.8]]) {
      add(cylGeo(0.1, 0.1, len, 10), mat('#b9853f', { rough: 0.45, metal: 0.6 }), { x, y, z: 1.02, rz: Math.PI / 2, parent: foundry });
    }
    for (const [x, z] of [[1.55, 0.3], [1.9, -0.5]]) {
      add(cylGeo(0.42, 0.46, 1.5, 14), mat('#6a5a50', { rough: 0.7, metal: 0.35 }), { x, y: 0.75, z, parent: foundry });
      add(sphereGeo(0.42, 14, 10), mat('#7a6a5e', { rough: 0.7, metal: 0.35 }), { x, y: 1.5, z, sy: 0.5, parent: foundry });
    }
    group.add(foundry);
    const gear2 = new THREE.Group();
    gear2.position.set(5.2, 1.9, 0.45);
    add(new THREE.TorusGeometry(0.36, 0.09, 8, 16), mat('#c9973f', { rough: 0.42, metal: 0.65 }), { parent: gear2 });
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      add(boxGeo(0.14, 0.14, 0.12), mat('#c9973f', { rough: 0.42, metal: 0.65 }), { x: Math.cos(a) * 0.44, y: Math.sin(a) * 0.44, parent: gear2 });
    }
    group.add(gear2);
    anim.gears.push({ mesh: gear2, speed: -1.2 });
    banner(5.1, -1.7, '#c94a3a', { h: 2.8, w: 0.72, face: -1 });
    banner(7.35, -1.6, '#3a3a3a', { h: 2.5, w: 0.64, face: -1 });
    for (const [x, z] of [[4.9, 1.4], [5.5, 1.65], [6.3, 1.4], [7.1, 1.2]]) {
      add(cylGeo(0.1, 0.14, 0.7, 8), mat('#4a443c', { rough: 0.8 }), { x, y: 0.35, z });
      add(sphereGeo(0.16, 10, 8), mat('#ffcf7a', { rough: 0.35, emissive: '#ffb347', emissiveIntensity: 2.0 }), { x, y: 0.78, z });
    }
    const glow = new THREE.PointLight('#ff7a3a', 12, 8, 2);
    glow.position.set(6.5, 1.5, 0.8);
    group.add(glow);
    anim.pulses.push({ mesh: glow, phase: 1.2, speed: 2.6, base: 12, light: true });
    // smoke + embers
    addMotes({ count: 26, color: '#d8d0c0', size: 0.42, area: { x: [-7.8, -5.6], y: [4.0, 6.0], z: [-1.4, -0.4] }, vel: { x: 0.35, y: 0.7, z: 0.05 }, opacity: 0.34, additive: false, jitter: 0.4 });
    addMotes({ count: 22, color: '#cfc8b8', size: 0.5, area: { x: [5.4, 7.6], y: [5.2, 7.2], z: [-1.6, -0.6] }, vel: { x: 0.4, y: 0.8, z: 0.05 }, opacity: 0.3, additive: false, jitter: 0.4 });
    addMotes({ ...cfg.motes, count: 14, color: '#ffb07a', area: { x: [-6.4, -4.4], y: [0.8, 2.6], z: [0.2, 1.8] }, vel: { x: 0.1, y: 0.5, z: 0 } });
  }

  function spaceBase() {
    // ally: space outpost with landing pad, dome, antenna
    const pad = new THREE.Group();
    pad.position.set(-6.35, 0, -0.75);
    add(cylGeo(1.5, 1.6, 0.16, 28), mat('#3f5a6a', { rough: 0.55, metal: 0.4 }), { y: 0.09, receive: true, parent: pad });
    add(new THREE.TorusGeometry(1.28, 0.06, 8, 36), mat('#7fe3e0', { rough: 0.3, emissive: '#7fe3e0', emissiveIntensity: 1.8 }), { y: 0.2, rx: Math.PI / 2, parent: pad });
    add(cylGeo(0.85, 0.95, 0.9, 16), mat('#dfe8ec', { rough: 0.38, metal: 0.25 }), { x: -0.4, y: 0.62, z: -0.55, parent: pad });
    add(sphereGeo(0.85, 22, 14), mat('#e8eef2', { rough: 0.32, metal: 0.2 }), { x: -0.4, y: 1.1, z: -0.55, sy: 0.72, parent: pad });
    add(new THREE.TorusGeometry(0.62, 0.07, 8, 28), mat('#3f9e9a', { rough: 0.35, metal: 0.5 }), { x: -0.4, y: 1.08, z: -0.55, rx: Math.PI / 2, parent: pad });
    add(cylGeo(0.12, 0.16, 1.5, 12), mat('#cfd8dc', { rough: 0.35, metal: 0.4 }), { x: 0.7, y: 1.0, z: -0.9, parent: pad });
    add(sphereGeo(0.18, 12, 10), mat('#7fe3e0', { rough: 0.25, emissive: '#7fe3e0', emissiveIntensity: 2.8 }), { x: 0.7, y: 1.82, z: -0.9, parent: pad });
    add(cylGeo(0.05, 0.05, 1.0, 8), mat('#b9c2c8', { rough: 0.3, metal: 0.7 }), { x: 0.7, y: 2.3, z: -0.9, parent: pad });
    add(sphereGeo(0.09, 8, 6), mat('#ff9a5a', { rough: 0.25, emissive: '#ff8a3a', emissiveIntensity: 3.0 }), { x: 0.7, y: 2.84, z: -0.9, parent: pad });
    // solar panel
    add(boxGeo(1.1, 0.06, 0.7), mat('#2f4a8a', { rough: 0.25, metal: 0.5 }), { x: -1.15, y: 0.9, z: 0.35, rx: 0.5, rz: 0.2, parent: pad });
    add(cylGeo(0.05, 0.06, 0.9, 8), mat('#b9c2c8', { rough: 0.35, metal: 0.6 }), { x: -1.15, y: 0.45, z: 0.35, parent: pad });
    // crate + beacon
    add(boxGeo(0.5, 0.4, 0.5), mat('#5a6a7a', { rough: 0.5, metal: 0.3 }), { x: -1.9, y: 0.2, z: 0.8, ry: 0.4, parent: pad });
    group.add(pad);
    for (const [x, z, c, s] of [[-7.8, 0.9, '#7fe3e0', 0.9], [-7.4, -1.7, '#b98cf0', 1.0], [-4.6, -1.8, '#7fe3e0', 0.7]]) crystal(x, z, c, s);
    const beacon = new THREE.PointLight('#7fe3e0', 12, 9, 2);
    beacon.position.set(-6.3, 1.8, 0.4);
    group.add(beacon);
    anim.pulses.push({ mesh: beacon, phase: 0.4, speed: 1.8, base: 12, light: true });

    // enemy: purple hive with pods and crystals
    const hive = new THREE.Group();
    hive.position.set(6.6, 0, -1.0);
    const hiveMats = [mat('#4a2a72', { rough: 0.55 }), mat('#5f3a8a', { rough: 0.5 }), mat('#3a225a', { rough: 0.6 })];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = 0.6 + rng() * 0.7;
      add(sphereGeo(r, 16, 12), hiveMats[i % 3], {
        x: Math.cos(a) * (0.7 + rng() * 0.8),
        y: 0.55 + rng() * 1.5,
        z: Math.sin(a) * 0.6 - 0.2,
        sx: 1.0,
        sy: 1.15,
        sz: 0.95,
        parent: hive,
      });
    }
    add(sphereGeo(1.15, 20, 14), mat('#3a225a', { rough: 0.55 }), { y: 1.25, x: 0.1, z: -0.3, sy: 1.15, parent: hive });
    // glowing pods
    for (const [x, y, z, c] of [[0.45, 1.6, 0.7, '#d070ff'], [-0.6, 1.0, 0.8, '#b6ff6a'], [0.9, 0.8, 0.55, '#ff8ad8'], [-0.15, 2.25, 0.35, '#d070ff']]) {
      add(sphereGeo(0.22, 12, 10), mat(c, { rough: 0.25, emissive: c, emissiveIntensity: 2.2 }), { x, y, z, sy: 1.25, parent: hive });
      add(new THREE.TorusGeometry(0.26, 0.045, 8, 16), mat('#7a4bb0', { rough: 0.5 }), { x, y, z, rx: Math.PI / 2, parent: hive });
    }
    // tendrils
    for (const [x, z, h, ang] of [[-0.9, 0.4, 2.0, 0.5], [1.1, -0.2, 1.7, -0.4], [0.2, 0.9, 1.4, 0.15]]) {
      add(coneGeo(0.22, h, 10), mat('#4a2a72', { rough: 0.6 }), { x, y: h / 2, z, rx: 0.25 * Math.cos(ang), rz: ang, parent: hive });
    }
    group.add(hive);
    const hglow = new THREE.PointLight('#b06aff', 18, 10, 2);
    hglow.position.set(6.3, 1.8, 0.2);
    group.add(hglow);
    anim.pulses.push({ mesh: hglow, phase: 1.1, speed: 2.2, base: 18, light: true });
    // alien rocks + crystals around enemy
    for (const [x, z, s, c] of [[4.9, 1.4, 0.5, '#4a3f68'], [5.5, 1.7, 0.45, '#3a3052'], [6.5, 1.5, 0.55, '#4a3f68'], [7.2, 1.2, 0.5, '#3a3052']]) rock(x, z, s, c);
    for (const [x, z] of [[4.7, -1.9], [7.7, -1.8], [8.2, 0.9], [-8.2, -1.8], [4.3, 1.8]]) crystal(x, z, '#b98cf0', 0.8 + rng() * 0.5);
    addMotes({ ...cfg.motes, count: 26, color: '#c8a8ff', area: { x: [-7.6, 7.6], y: [0.5, 5.0], z: [-2.8, 2.6] }, vel: { x: 0.06, y: 0.18, z: 0 } });
  }


  // ---------- 场景点缀（基地建筑改为 Blender GLB；这里保留树/石/旗/粒子/灯光） ----------

  function buildEraScenery() {
    const allyLight = (color, x, z, intensity, phase = 0.4) => {
      const l = new THREE.PointLight(color, intensity, 9, 2);
      l.position.set(x, 1.35, z);
      group.add(l);
      anim.pulses.push({ mesh: l, phase, speed: 2.3, base: intensity, light: true });
    };
    if (eraId === 1) {
      tree(-8.4, -2.2, 1.5);
      tree(-7.6, 1.8, 1.2);
      tree(7.8, -2.4, 1.5);
      tree(8.2, 1.6, 1.25);
      tree(4.9, -2.9, 1.05);
      tree(-4.6, -2.9, 1.0);
      for (const [x, z] of [[-7.4, 0.6], [-4.4, 1.6], [7.2, 0.6], [4.6, 1.8], [-8.0, -0.6]]) {
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2;
          add(coneGeo(0.16, 0.8, 6), mat('#4f7a34', { rough: 0.92 }), { x: x + Math.cos(a) * 0.25, y: 0.34, z: z + Math.sin(a) * 0.25, rx: Math.cos(a) * 0.9, rz: Math.sin(a) * 0.9, sx: 0.7, sy: 1, sz: 0.28, cast: false });
        }
      }
      for (const [x, z] of [[5.35, 1.5], [6.0, 1.7], [6.6, 1.45], [4.8, 1.1]]) {
        add(coneGeo(0.12, 0.7, 7), mat('#e8d8b0', { rough: 0.8 }), { x, y: 0.3, z, rx: 0.15, rz: (rng() - 0.5) * 0.4 });
      }
      banner(-4.7, -1.75, '#c94a3a', { h: 2.5, w: 0.66, face: 1 });
      banner(-6.9, 0.9, '#b9853f', { h: 2.2, w: 0.56, face: 1 });
      banner(5.35, -1.7, '#a83226', { h: 2.8, w: 0.72, face: -1 });
      banner(7.0, -1.65, '#8f2e24', { h: 2.5, w: 0.66, face: -1 });
      allyLight('#ffb060', -5.0, 0.6, 13, 0.3);
      allyLight('#ff5a3a', 5.45, 0.2, 10, 1.4);
      addMotes({ ...cfg.motes, count: 16, color: '#ffd27a', area: { x: [-6.4, -4.4], y: [0.5, 2.2], z: [0.4, 2.0] }, vel: { x: 0.05, y: 0.42, z: 0 } });
    } else if (eraId === 2) {
      tree(-8.5, -2.1, 1.35);
      tree(-8.2, 1.6, 1.15);
      tree(7.9, -2.3, 1.4);
      tree(8.3, 1.7, 1.2);
      tree(4.8, -2.8, 1.0);
      tree(-4.4, -2.9, 0.95);
      for (const [x, z, c] of [[-4.8, -1.8, '#c94a3a'], [-7.2, 0.8, '#3f6ea8'], [-4.3, 0.2, '#c94a3a'], [5.45, -1.6, '#8f2e24'], [7.25, -1.5, '#3f6ea8']]) banner(x, z, c, { h: 2.5, w: 0.64, face: x > 0 ? -1 : 1 });
      for (const [x, z] of [[5.2, 1.4], [5.9, 1.6], [6.6, 1.35], [7.2, 1.1]]) rock(x, z, 0.42, '#8a7a5a');
      allyLight('#ffb060', -5.0, 0.75, 13, 0.8);
      allyLight('#ff8a4a', 5.45, 0.3, 10, 1.7);
      addMotes({ ...cfg.motes, count: 16, color: '#ffe6a8', area: { x: [-6.4, -4.4], y: [0.6, 2.6], z: [0.2, 2.0] }, vel: { x: 0.08, y: 0.36, z: 0 } });
    } else if (eraId === 3) {
      tree(-8.6, -2.0, 1.35, ['#c9583a', '#e07a4a', '#a8422a'], '#5a3a28');
      tree(-8.3, 1.7, 1.15, ['#d96a4a', '#e88a5a', '#b84a30'], '#5a3a28');
      tree(8.0, -2.4, 1.4, ['#c9583a', '#e07a4a', '#a8422a'], '#5a3a28');
      tree(8.4, 1.6, 1.2, ['#d96a4a', '#e88a5a', '#b84a30'], '#5a3a28');
      tree(4.6, -2.9, 0.95, ['#d96a4a', '#e88a5a', '#b84a30'], '#5a3a28');
      banner(-4.55, -1.85, '#b2362a', { h: 2.6, w: 0.68, face: 1 });
      banner(-7.55, -0.4, '#e8b34f', { h: 2.4, w: 0.58, face: 1 });
      banner(5.25, -1.65, '#b2362a', { h: 2.8, w: 0.72, face: -1 });
      banner(7.35, -1.55, '#3a4a52', { h: 2.5, w: 0.64, face: -1 });
      for (const [x, z] of [[4.9, 1.4], [5.5, 1.6], [6.4, 1.45], [7.0, 1.2]]) rock(x, z, 0.38, '#8a8478');
      allyLight('#ffb060', -5.0, 0.75, 13, 1.1);
      allyLight('#ff8a4a', 5.45, 0.35, 10, 2.0);
      addMotes({ ...cfg.motes, count: 20, color: '#ffc2b0', area: { x: [-7.6, 7.6], y: [1.0, 5.0], z: [-2.6, 2.8] }, vel: { x: 0.32, y: -0.2, z: 0.06 }, additive: false });
    } else if (eraId === 4) {
      pine(-8.5, -2.3, 1.25, ['#3f5a44', '#4a6a4c', '#334a3a']);
      pine(8.1, -2.5, 1.35, ['#3f5a44', '#4a6a4c', '#334a3a']);
      pine(4.7, -2.9, 1.0, ['#3f5a44', '#4a6a4c', '#334a3a']);
      pine(-4.3, -2.9, 0.95, ['#3f5a44', '#4a6a4c', '#334a3a']);
      banner(-4.6, -1.9, '#c94a3a', { h: 2.6, w: 0.66, face: 1 });
      banner(-7.6, -1.9, '#3f8a8a', { h: 2.3, w: 0.58, face: 1 });
      banner(5.1, -1.7, '#c94a3a', { h: 2.8, w: 0.72, face: -1 });
      banner(7.35, -1.6, '#3a3a3a', { h: 2.5, w: 0.64, face: -1 });
      for (const [x, z] of [[4.9, 1.4], [5.5, 1.65], [6.3, 1.4], [7.1, 1.2]]) {
        add(cylGeo(0.1, 0.14, 0.7, 8), mat('#4a443c', { rough: 0.8 }), { x, y: 0.35, z });
        add(sphereGeo(0.16, 10, 8), mat('#ffcf7a', { rough: 0.35, emissive: '#ffb347', emissiveIntensity: 2.0 }), { x, y: 0.78, z });
      }
      allyLight('#ffb060', -5.0, 0.7, 13, 1.4);
      allyLight('#ff7a3a', 5.45, 0.4, 11, 0.5);
      addMotes({ count: 26, color: '#d8d0c0', size: 0.42, area: { x: [-7.8, -5.6], y: [4.0, 6.0], z: [-1.4, -0.4] }, vel: { x: 0.35, y: 0.7, z: 0.05 }, opacity: 0.34, additive: false, jitter: 0.4 });
      addMotes({ count: 22, color: '#cfc8b8', size: 0.5, area: { x: [5.4, 7.6], y: [5.2, 7.2], z: [-1.6, -0.6] }, vel: { x: 0.4, y: 0.8, z: 0.05 }, opacity: 0.3, additive: false, jitter: 0.4 });
      addMotes({ ...cfg.motes, count: 14, color: '#ffb07a', area: { x: [-6.4, -4.4], y: [0.8, 2.6], z: [0.2, 1.8] }, vel: { x: 0.1, y: 0.5, z: 0 } });
    } else {
      for (const [x, z, c, sc] of [[-7.8, 0.9, '#7fe3e0', 0.9], [-7.4, -1.7, '#b98cf0', 1.0], [-4.6, -1.8, '#7fe3e0', 0.7], [4.7, -1.9, '#b98cf0', 0.8], [7.7, -1.8, '#b98cf0', 0.8], [8.2, 0.9, '#7fe3e0', 0.9], [4.3, 1.8, '#7fe3e0', 0.7]]) crystal(x, z, c, sc);
      for (const [x, z, sc, c] of [[4.9, 1.4, 0.5, '#4a3f68'], [5.5, 1.7, 0.45, '#3a3052'], [6.5, 1.5, 0.55, '#4a3f68'], [7.2, 1.2, 0.5, '#3a3052']]) rock(x, z, sc, c);
      allyLight('#7fe3e0', -5.0, 0.7, 13, 0.4);
      allyLight('#b06aff', 5.45, 0.4, 16, 1.1);
      addMotes({ ...cfg.motes, count: 26, color: '#c8a8ff', area: { x: [-7.6, 7.6], y: [0.5, 5.0], z: [-2.8, 2.6] }, vel: { x: 0.06, y: 0.18, z: 0 } });
    }
  }

  // ---------- 组装 ----------

  buildSky();
  buildGround();
  buildEraScenery();
  const fallbackBase = () => {
    if (eraId === 1) stoneBase();
    else if (eraId === 2) bronzeBase();
    else if (eraId === 3) feudalBase();
    else if (eraId === 4) steamBase();
    else spaceBase();
  };

  // 通用前景点缀：把画面下沿收住
  for (let i = 0; i < 7; i += 1) {
    const x = -8 + i * 2.6 + (rng() - 0.5) * 0.8;
    const z = 2.85 + rng() * 0.5;
    if (eraId === 5) {
      if (i % 2 === 0) crystal(x, z, '#7fe3e0', 0.55 + rng() * 0.3);
      else rock(x, z, 0.45, '#3a3052');
    } else if (eraId === 3) {
      rock(x, z, 0.4, '#8a8272');
    } else if (eraId === 4) {
      rock(x, z, 0.35, '#4f4a42');
    } else {
      grass(x, z, eraId === 2 ? '#8a8a3c' : '#5f7a38', 1.1);
    }
  }

  // ---------- 灯光 ----------

  const hemi = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, 0.72);
  group.add(hemi);
  const key = new THREE.DirectionalLight(cfg.key, cfg.keyInt);
  key.position.set(...cfg.sunDir);
  key.target.position.set(0, 0.6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -6;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 34;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  group.add(key);
  group.add(key.target);
  const rim = new THREE.DirectionalLight(cfg.rim, cfg.rimInt);
  rim.position.set(eraId === 5 ? 7 : -7, 5, -8);
  group.add(rim);
  const fill = new THREE.DirectionalLight('#ffffff', 0.22);
  fill.position.set(2, 4, 9);
  group.add(fill);

  // ---------- 更新 ----------

  const tmpObj = new THREE.Object3D();
  function update(dt, t) {
    for (const b of anim.banners) {
      b.cloth.rotation.y = Math.sin(t * 2.2 + b.phase) * 0.22;
      b.cloth.rotation.z = Math.sin(t * 1.7 + b.phase * 1.3) * 0.06;
    }
    for (const l of anim.lanterns) {
      l.mesh.rotation.z = Math.sin(t * 1.4 + l.phase) * l.amp;
      l.mesh.rotation.x = Math.cos(t * 1.1 + l.phase) * l.amp * 0.5;
    }
    for (const g of anim.gears) g.mesh.rotation.z = t * g.speed;
    for (const f of anim.flames) {
      const k = 1 + Math.sin(t * 11 + f.phase) * 0.12 + Math.sin(t * 17 + f.phase * 2) * 0.07;
      if (f.group.isLight) {
        f.light.intensity = f.base * (0.82 + Math.sin(t * 9 + f.phase) * 0.12 + Math.sin(t * 23 + f.phase) * 0.06);
      } else {
        f.group.scale.set(0.9 + Math.sin(t * 9 + f.phase) * 0.1, k, 0.9 + Math.cos(t * 8 + f.phase) * 0.1);
        f.light.intensity = f.base * (0.82 + Math.sin(t * 9 + f.phase) * 0.12 + Math.sin(t * 23 + f.phase) * 0.06);
      }
    }
    for (const p of anim.pulses) {
      const v = 0.78 + Math.sin(t * p.speed + p.phase) * 0.22;
      if (p.light) p.mesh.intensity = p.base * v;
      else {
        p.mesh.scale.setScalar(0.9 + v * 0.16);
      }
    }
    for (const m of anim.motes) {
      const pos = m.positions;
      for (let i = 0; i < m.speeds.length; i += 1) {
        const i3 = i * 3;
        pos[i3] += (m.vel.x + Math.sin(t * 0.7 + m.phases[i]) * m.jitter * 0.25) * dt * m.speeds[i];
        pos[i3 + 1] += (m.vel.y + Math.cos(t * 0.6 + m.phases[i]) * m.jitter * 0.18) * dt * m.speeds[i];
        pos[i3 + 2] += (m.vel.z + Math.sin(t * 0.5 + m.phases[i] * 2) * m.jitter * 0.2) * dt * m.speeds[i];
        if (pos[i3] < m.area.x[0]) pos[i3] = m.area.x[1];
        if (pos[i3] > m.area.x[1]) pos[i3] = m.area.x[0];
        if (pos[i3 + 1] < m.area.y[0]) pos[i3 + 1] = m.area.y[1];
        if (pos[i3 + 1] > m.area.y[1]) pos[i3 + 1] = m.area.y[0];
        if (pos[i3 + 2] < m.area.z[0]) pos[i3 + 2] = m.area.z[1];
        if (pos[i3 + 2] > m.area.z[1]) pos[i3 + 2] = m.area.z[0];
      }
      m.geo.attributes.position.needsUpdate = true;
    }
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    for (const m of matCache.values()) m.dispose();
    for (const m of anim.motes) m.points.material.dispose();
    if (skyTexture) skyTexture.dispose();
  }

  return { group, update, dispose, cfg, camera, anim, key, rim, hemi, skyTexture, fallback: fallbackBase };
}

// ============================================================================
// 实时舞台：Three.js 场景 / Blender GLB 角色 / 程序化动画
// ============================================================================

const CAM = { fov: 32, baseDist: 11.2, lookY: 1.22, lookZ: -0.55 };

const ERA_ALLIES = {
  1: ['caveman', 'slinger'],
  2: ['spearman', 'archer'],
  3: ['axeman', 'dragonknight'],
  4: ['rifleman', 'cannoneer'],
  5: ['cyborg', 'spacemarine'],
};
const ERA_ENEMY = { 1: 'sabertooth', 2: 'dragon', 3: 'brute', 4: 'mech', 5: 'alien' };

const PROJ_STYLES = {
  club: { color: '#b98a5a', r: 0.15, len: 0.34 },
  stone: { color: '#c2bba8', r: 0.16, len: 0.22 },
  arrow: { color: '#f2e6c8', r: 0.08, len: 0.48 },
  bullet: { color: '#ffe08a', r: 0.1, len: 0.34 },
  shell: { color: '#6f7777', r: 0.2, len: 0.24 },
  fire: { color: '#ff8a3a', r: 0.24, len: 0.26 },
  laser: { color: '#7fe3e0', r: 0.07, len: 0.72 },
  pulse: { color: '#d070ff', r: 0.24, len: 0.26 },
};

function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export async function createPrimalStage3D({ container, reducedMotion = false, onError = null, onAllyTap = null } = {}) {
  const THREE = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');

  const canvas = document.createElement('canvas');
  canvas.className = 'pr-3d-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const shade = container.querySelector('.pr-battle__shade');
  container.insertBefore(canvas, shade || container.firstChild);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
  } catch (error) {
    canvas.remove();
    throw error;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAM.fov, 2, 0.1, 90);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTexture = null;
  try {
    envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.35;
  } catch (error) {
    console.warn('[primal-3d] environment map unavailable', error);
  }
  pmrem.dispose();

  const loader = new GLTFLoader();
  const modelCache = new Map();
  function loadModel(name) {
    if (!name) return Promise.reject(new Error('missing model name'));
    if (!modelCache.has(name)) {
      modelCache.set(
        name,
        new Promise((resolve, reject) => {
          loader.load(
            `${UNIT_BASE}${name}.glb`,
            (gltf) => {
              const root = gltf.scene;
              root.traverse((obj) => {
                if (obj.isMesh) {
                  obj.castShadow = true;
                  obj.receiveShadow = false;
                  if (obj.material) {
                    obj.material.envMapIntensity = 0.55;
                    obj.material.needsUpdate = true;
                  }
                }
              });
              resolve(root);
            },
            undefined,
            (error) => {
              modelCache.delete(name);
              reject(error);
            },
          );
        }),
      );
    }
    return modelCache.get(name);
  }

  const baseCache = new Map();
  function loadBase(name) {
    if (!baseCache.has(name)) {
      baseCache.set(
        name,
        new Promise((resolve, reject) => {
          loader.load(
            `${BASE_BASE}${name}.glb`,
            (gltf) => {
              const root = gltf.scene;
              root.traverse((obj) => {
                if (obj.isMesh) {
                  obj.castShadow = true;
                  obj.receiveShadow = false;
                  if (obj.material) {
                    obj.material.envMapIntensity = 0.5;
                    obj.material.needsUpdate = true;
                  }
                }
              });
              resolve(root);
            },
            undefined,
            (error) => {
              baseCache.delete(name);
              reject(error);
            },
          );
        }),
      );
    }
    return baseCache.get(name);
  }

  const state = {
    eraId: 0,
    battleId: 0,
    env: null,
    units: new Map(),
    projectiles: new Map(),
    sparks: [],
    boss: null,
    meteor: null,
    bossShockT: -1,
    warcryT: 0,
    victoryT: -1,
    defeatT: -1,
    paused: false,
    destroyed: false,
    mobile: false,
    unitScale: 1,
    fps: 60,
    frames: 0,
    fpsAt: 0,
    time: 0,
    shake: 0,
    parallax: { x: 0, y: 0, tx: 0, ty: 0 },
    camBase: { x: 0, y: 3.35, z: CAM.baseDist },
    last: 0,
    raf: 0,
  };

  // ---------- 公共几何 / 材质 ----------

  const unitBarBgGeo = new THREE.PlaneGeometry(0.6, 0.075);
  const unitBarFillGeo = new THREE.PlaneGeometry(0.54, 0.042);
  const barBgMat = new THREE.MeshBasicMaterial({ color: '#1c120a', transparent: true, opacity: 0.55, depthTest: false, depthWrite: false });
  const barAllyMat = new THREE.MeshBasicMaterial({ color: '#8cf07a', depthTest: false, depthWrite: false });
  const barEnemyMat = new THREE.MeshBasicMaterial({ color: '#ff7a5a', depthTest: false, depthWrite: false });
  const projGeo = new THREE.SphereGeometry(1, 10, 8);
  const projMats = new Map();
  function projMat(color) {
    if (!projMats.has(color)) projMats.set(color, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    return projMats.get(color);
  }
  const sparkGeo = new THREE.IcosahedronGeometry(0.075, 0);
  const sparkMats = new Map();
  function sparkMat(color) {
    if (!sparkMats.has(color)) sparkMats.set(color, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
    return sparkMats.get(color);
  }

  // 刀光/能量环等一次性特效
  const ringGeo = new THREE.RingGeometry(0.55, 0.72, 28);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const aura = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.07, 8, 44), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  aura.rotation.x = Math.PI / 2;
  aura.position.set(-4.3, 0.08, 0.15);
  aura.visible = false;
  scene.add(aura);
  const warcryLight = new THREE.PointLight('#ffd27a', 0, 13, 2);
  warcryLight.position.set(-4.1, 1.7, 0.7);
  scene.add(warcryLight);

  // Boss 技能：蓄力预警圈 / 震击冲击波 / 狂暴光环 / 点光
  const bossTelegraph = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 2.0, 48),
    new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  bossTelegraph.rotation.x = -Math.PI / 2;
  bossTelegraph.position.set(WORLD.bossX, 0.06, -0.25);
  bossTelegraph.visible = false;
  scene.add(bossTelegraph);
  const bossShock = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 1.04, 48),
    new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  bossShock.rotation.x = -Math.PI / 2;
  bossShock.position.set(WORLD.bossX, 0.08, -0.25);
  bossShock.visible = false;
  scene.add(bossShock);
  const bossAura = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.075, 8, 40),
    new THREE.MeshBasicMaterial({ color: '#d070ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  bossAura.rotation.x = Math.PI / 2;
  bossAura.position.set(WORLD.bossX, 0.1, -0.25);
  bossAura.visible = false;
  scene.add(bossAura);
  const bossLight = new THREE.PointLight('#ff6a4a', 0, 16, 2);
  bossLight.position.set(WORLD.bossX - 0.2, 2.1, 0.3);
  scene.add(bossLight);
  const bossBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.7, 5.2, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ff7a3a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  bossBeam.position.set(WORLD.bossX, 3.0, -0.25);
  bossBeam.visible = false;
  scene.add(bossBeam);
  const bossWave = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.18, 64),
    new THREE.MeshBasicMaterial({ color: '#ffb070', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  bossWave.rotation.x = -Math.PI / 2;
  bossWave.position.set(0, 0.09, 0.1);
  bossWave.visible = false;
  scene.add(bossWave);

  // ---------- 环境 ----------

  function preloadEra(id, boss) {
    for (const name of ERA_ALLIES[id] || []) loadModel(name).catch(() => {});
    const enemy = ERA_ENEMY[id];
    if (enemy) loadModel(enemy).catch(() => {});
    if (boss) loadModel('tyrant').catch(() => {});
    loadBase(`base-ally-${id}`).catch(() => {});
    loadBase(`base-enemy-${id}`).catch(() => {});
  }

  function ensureBases(id, env) {
    if (!env || env.basePromise) return;
    const allyName = `base-ally-${id}`;
    const enemyName = `base-enemy-${id}`;
    env.basePromise = Promise.all([loadBase(allyName), loadBase(enemyName)])
      .then(([ally, enemy]) => {
        if (state.destroyed || state.env !== env) return;
        const allyNode = ally.clone(true);
        allyNode.position.set(-5.0, 0, -1.15);
        allyNode.rotation.y = Math.PI + 0.34;
        allyNode.scale.setScalar(0.82);
        env.group.add(allyNode);
        const enemyNode = enemy.clone(true);
        enemyNode.position.set(5.0, 0, -1.15);
        enemyNode.rotation.y = Math.PI - 0.34;
        enemyNode.scale.setScalar(0.82);
        env.group.add(enemyNode);
      })
      .catch((error) => {
        console.warn('[primal-3d] base GLB failed, using procedural fallback', error);
        if (!state.destroyed && state.env === env && env.fallback) env.fallback();
      });
  }

  function setEra(nextEra, opts = {}) {
    if (nextEra === state.eraId && state.env) {
      ensureBoss(Boolean(opts.boss));
      return;
    }
    state.eraId = nextEra;
    bossTelegraph.visible = false;
    bossShock.visible = false;
    bossAura.visible = false;
    bossBeam.visible = false;
    bossWave.visible = false;
    bossLight.intensity = 0;
    state.bossShockT = -1;
    if (state.env) {
      scene.remove(state.env.group);
      state.env.dispose();
      state.env = null;
    }
    const env = buildEnvironment(THREE, nextEra, camera);
    state.env = env;
    scene.add(env.group);
    scene.fog = new THREE.Fog(env.cfg.fog, env.cfg.fogNear, env.cfg.fogFar);
    scene.background = env.skyTexture;
    env.key.shadow.mapSize.set(state.mobile ? 512 : 1024, state.mobile ? 512 : 1024);
    if (env.key.shadow.map) {
      env.key.shadow.map.dispose();
      env.key.shadow.map = null;
    }
    preloadEra(nextEra, Boolean(opts.boss));
    ensureBases(nextEra, env);
    ensureBoss(Boolean(opts.boss));
  }

  // ---------- 单位 ----------

  function yawFor(unit) {
    if (unit.side === 'ally') return ALLY_YAW;
    return BEASTS.has(unit.unitId) ? Math.PI + 0.5 : ENEMY_YAW;
  }

  function makeBar(side) {
    const bar = new THREE.Group();
    bar.position.set(0, 2.08, 0);
    const bg = new THREE.Mesh(unitBarBgGeo, barBgMat);
    bg.renderOrder = 40;
    const fill = new THREE.Mesh(unitBarFillGeo, side === 'ally' ? barAllyMat : barEnemyMat);
    fill.position.z = 0.002;
    fill.renderOrder = 41;
    bar.add(bg);
    bar.add(fill);
    bar.visible = false;
    bar.userData.fill = fill;
    return bar;
  }

  function spawnUnit(unit) {
    const group = new THREE.Group();
    const inner = new THREE.Group();
    group.add(inner);
    const entry = {
      id: unit.id,
      unitId: unit.unitId,
      side: unit.side,
      ranged: unit.role === 'ranged',
      x: worldX(unit.x),
      targetX: worldX(unit.x),
      lane: unit.lane,
      z: laneZ(unit.lane),
      targetZ: laneZ(unit.lane),
      yaw: yawFor(unit),
      baseScale: BEASTS.has(unit.unitId) ? WORLD.beastScale : WORLD.humanoidScale,
      attackT: 0,
      hitT: 0,
      spawnT: 0,
      bobPhase: Math.random() * 6.28,
      hpRatio: 1,
      dying: false,
      deathT: 0,
      removed: false,
      weapon: null,
      rest: null,
      loaded: false,
      group,
      inner,
      bar: makeBar(unit.side),
    };
    inner.rotation.y = entry.yaw;
    group.position.set(entry.x, 0, entry.z);
    group.userData.unitId = entry.id;
    group.add(entry.bar);
    scene.add(group);
    state.units.set(entry.id, entry);
    loadModel(entry.unitId)
      .then((base) => {
        if (entry.removed || state.destroyed) return;
        const model = base.clone(true);
        entry.inner.add(model);
        entry.weapon = model.getObjectByName('Weapon') || null;
        if (entry.weapon) entry.rest = { x: entry.weapon.rotation.x, y: entry.weapon.rotation.y, z: entry.weapon.rotation.z };
        entry.loaded = true;
      })
      .catch((error) => {
        console.warn('[primal-3d] unit model failed', entry.unitId, error);
      });
    return entry;
  }

  function removeUnit(entry) {
    entry.removed = true;
    scene.remove(entry.group);
    state.units.delete(entry.id);
  }

  function triggerDeath(unit) {
    const entry = state.units.get(unit.id);
    if (!entry || entry.dying) return;
    entry.dying = true;
    entry.deathT = 0;
    entry.dyingSide = unit.side;
    spawnDust(worldX(unit.x), laneZ(unit.lane), unit.side === 'enemy' ? '#e8d0a0' : '#d8c0a0', 5);
    if (unit.side === 'enemy') spawnSparks(worldX(unit.x), 0.9, laneZ(unit.lane), '#ffe08a', 4, 0.8);
  }

  // ---------- Boss ----------

  function ensureBoss(show) {
    if (!show) {
      if (state.boss) state.boss.group.visible = false;
      return;
    }
    if (state.boss) {
      state.boss.group.visible = true;
      return;
    }
    const group = new THREE.Group();
    const inner = new THREE.Group();
    group.add(inner);
    group.position.set(WORLD.bossX, 0, -0.25);
    inner.rotation.y = -0.85;
    scene.add(group);
    const boss = {
      group,
      inner,
      baseScale: WORLD.bossScale,
      bobPhase: 1.2,
      hitT: 0,
      attackT: 0,
      dead: false,
      deathT: 0,
      loaded: false,
      weapon: null,
      rest: null,
      windupT: 0,
      slamT: 0,
      enraged: false,
    };
    state.boss = boss;
    loadModel('tyrant')
      .then((base) => {
        if (state.destroyed || state.boss !== boss) return;
        const model = base.clone(true);
        inner.add(model);
        boss.weapon = model.getObjectByName('Weapon') || null;
        if (boss.weapon) boss.rest = { x: boss.weapon.rotation.x, y: boss.weapon.rotation.y, z: boss.weapon.rotation.z };
        boss.loaded = true;
      })
      .catch((error) => {
        console.warn('[primal-3d] boss model failed', error);
      });
  }

  function resetBattleScene() {
    for (const entry of [...state.units.values()]) removeUnit(entry);
    for (const mesh of state.projectiles.values()) scene.remove(mesh);
    state.projectiles.clear();
    for (const spark of state.sparks) scene.remove(spark.mesh);
    state.sparks = [];
    if (state.boss) {
      scene.remove(state.boss.group);
      state.boss = null;
    }
    if (state.meteor) {
      if (state.meteor.mesh) scene.remove(state.meteor.mesh);
      if (state.meteor.flash) scene.remove(state.meteor.flash);
      state.meteor = null;
    }
    state.victoryT = -1;
    state.defeatT = -1;
    state.warcryT = 0;
    aura.visible = false;
    warcryLight.intensity = 0;
    bossTelegraph.visible = false;
    bossShock.visible = false;
    bossAura.visible = false;
    bossBeam.visible = false;
    bossWave.visible = false;
    bossLight.intensity = 0;
    state.bossShockT = -1;
    state.shake = 0;
  }

  function clearActors() {
    resetBattleScene();
    state.battleId = 0;
  }

  // ---------- 同步战斗状态 ----------

  function sync(battle) {
    if (!battle || state.destroyed) return;
    const era = battle.eraId || 1;
    const wantBoss = Boolean(battle.config?.boss);
    if (era !== state.eraId || !state.env) setEra(era, { boss: wantBoss });
    else ensureBoss(wantBoss);
    if (state.battleId !== battle.battle) {
      if (state.battleId !== 0) resetBattleScene();
      state.battleId = battle.battle;
      ensureBoss(wantBoss);
    }
    if (battle.phase === 'victory') {
      if (state.victoryT < 0) {
        state.victoryT = 0;
        if (state.boss) {
          state.boss.dead = true;
          state.boss.deathT = 0;
        }
      }
    } else if (battle.phase === 'defeat') {
      if (state.defeatT < 0) state.defeatT = 0;
    }
    const alive = new Set();
    for (const unit of battle.units) {
      if (unit.dead) continue;
      alive.add(unit.id);
      let entry = state.units.get(unit.id);
      if (!entry) entry = spawnUnit(unit);
      const seed = [...String(unit.id)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
      entry.spreadZ = ((seed % 7) - 3) * 0.12;
      entry.spreadX = ((seed % 5) - 2) * 0.07;
      entry.targetX = worldX(unit.x) + entry.spreadX;
      entry.targetZ = laneZ(unit.lane) + entry.spreadZ;
      entry.hpRatio = Math.max(0, Math.min(1, unit.hp / Math.max(1, unit.maxHp)));
    }
    for (const [id, entry] of state.units) {
      if (!alive.has(id) && !entry.dying) triggerDeath({ id, side: entry.side, x: (entry.x - WORLD.xMin) / WORLD.xSpan, lane: entry.lane });
    }
    // projectiles
    const live = new Set();
    for (const p of battle.projectiles || []) {
      live.add(p.id);
      let mesh = state.projectiles.get(p.id);
      const style = PROJ_STYLES[p.kind] || PROJ_STYLES.stone;
      if (!mesh) {
        mesh = new THREE.Mesh(projGeo, projMat(style.color));
        mesh.scale.set(style.len, style.r, style.r);
        mesh.position.set(worldX(p.x), 1.1 + (p.lane || 0) * 0.03, laneZ(p.lane));
        mesh.renderOrder = 8;
        scene.add(mesh);
        state.projectiles.set(p.id, mesh);
      }
      mesh.position.x = worldX(p.x);
      mesh.position.z = laneZ(p.lane);
    }
    for (const [id, mesh] of state.projectiles) {
      if (live.has(id)) continue;
      scene.remove(mesh);
      state.projectiles.delete(id);
    }
  }

  // ---------- 一次性特效 ----------

  function spawnSparks(x, y, z, color = '#ffe0a0', count = 5, power = 1) {
    if (state.sparks.length > 90) return;
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(sparkGeo, sparkMat(color));
      mesh.position.set(x + (Math.random() - 0.5) * 0.25, y + (Math.random() - 0.5) * 0.25, z + (Math.random() - 0.5) * 0.25);
      const s = 0.7 + Math.random() * 0.8;
      mesh.scale.setScalar(s);
      scene.add(mesh);
      state.sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 2.4 * power,
        vy: (0.7 + Math.random() * 1.8) * power,
        vz: (Math.random() - 0.5) * 1.4 * power,
        life: 0.34 + Math.random() * 0.22,
        max: 0.56,
        base: s,
        gravity: 7.5,
      });
    }
  }

  function spawnDust(x, z, color = '#d8c8a8', count = 4) {
    if (state.sparks.length > 90) return;
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(sparkGeo, sparkMat(color));
      mesh.position.set(x + (Math.random() - 0.5) * 0.5, 0.15 + Math.random() * 0.15, z + (Math.random() - 0.5) * 0.4);
      const s = 1.2 + Math.random() * 1.4;
      mesh.scale.set(s, s * 0.7, s);
      scene.add(mesh);
      state.sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 1.0,
        vy: 0.5 + Math.random() * 0.8,
        vz: (Math.random() - 0.5) * 0.8,
        life: 0.45 + Math.random() * 0.25,
        max: 0.7,
        base: s,
        gravity: -0.8,
      });
    }
  }

  function startMeteor() {
    if (state.meteor) return;
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.56, 1),
      new THREE.MeshStandardMaterial({ color: '#5a4638', roughness: 0.82, emissive: '#ff7a2a', emissiveIntensity: 1.0, flatShading: true }),
    );
    mesh.castShadow = true;
    mesh.position.set(WORLD.enemyBaseX + 0.2, 9.5, 0.3);
    scene.add(mesh);
    state.meteor = { mesh, flash: null, t: 0, phase: 'fall' };
    shake(0.22);
  }

  function triggerWarcry() {
    state.warcryT = 5;
    aura.visible = true;
    warcryLight.intensity = 10;
    shake(0.07);
  }

  function shake(amount) {
    state.shake = Math.min(0.8, Math.max(state.shake, amount));
  }

  function event(evt) {
    if (!evt || state.destroyed) return;
    const find = (id) => state.units.get(id);
    switch (evt.type) {
      case 'attack': {
        const entry = find(evt.id);
        if (entry) entry.attackT = 0.28;
        break;
      }
      case 'shoot': {
        const entry = find(evt.id);
        if (entry) entry.attackT = 0.28;
        spawnSparks(worldX(evt.x) + (evt.side === 'ally' ? 0.35 : -0.35), 1.15, laneZ(evt.lane), evt.kind === 'laser' ? '#7fe3e0' : '#ffe0a0', 2, 0.5);
        break;
      }
      case 'hit': {
        if (evt.targetId === 'enemy-base' || evt.targetId === 'ally-base') break;
        const entry = find(evt.targetId);
        if (entry) entry.hitT = 0.22;
        const side = evt.targetSide;
        spawnSparks(worldX(evt.x), 1.05, laneZ(evt.lane), side === 'enemy' ? '#fff0b0' : '#ffb090', evt.damage >= 20 ? 5 : 2, evt.damage >= 20 ? 1.2 : 0.7);
        break;
      }
      case 'death': {
        const entry = find(evt.id);
        if (entry && !entry.dying) {
          entry.dying = true;
          entry.deathT = 0;
          entry.dyingSide = evt.side;
        }
        spawnDust(worldX(evt.x), laneZ(evt.lane), evt.side === 'enemy' ? '#e8d0a0' : '#d8c0a0', 5);
        if (evt.side === 'enemy') spawnSparks(worldX(evt.x), 0.9, laneZ(evt.lane), '#ffe08a', 4, 0.8);
        break;
      }
      case 'base-hit': {
        if (evt.side === 'enemy') {
          spawnSparks(WORLD.enemyBaseX + 0.1, 1.25, -0.25, '#ffe0a0', evt.damage >= 30 ? 7 : 3, 1.0);
          if (state.boss) state.boss.hitT = 0.22;
          shake(evt.damage >= 30 ? 0.16 : 0.07);
        } else {
          spawnSparks(WORLD.allyBaseX + 0.2, 1.1, -0.25, '#ffb090', 5, 1.0);
          shake(0.18);
        }
        break;
      }
      case 'tap': {
        const entry = find(evt.id);
        if (entry) {
          entry.attackT = 0.22;
          spawnSparks(entry.x, 1.35, entry.z, '#ffe08a', 4, 0.8);
        }
        break;
      }
      case 'boss-windup': {
        if (state.boss) {
          state.boss.windupT = 1.1;
          bossTelegraph.visible = true;
          bossTelegraph.material.opacity = 0.55;
          bossTelegraph.scale.setScalar(0.85);
          bossBeam.visible = true;
          bossBeam.material.opacity = 0.3;
          bossLight.color.set('#ff6a4a');
          bossLight.intensity = 9;
        }
        shake(0.06);
        break;
      }
      case 'boss-slam': {
        if (state.boss) {
          state.boss.windupT = 0;
          state.boss.slamT = 0.42;
          bossTelegraph.visible = false;
          bossBeam.visible = false;
          state.bossShockT = 0;
          bossShock.visible = true;
          bossShock.scale.setScalar(0.6);
          bossShock.material.opacity = 0.9;
          bossWave.visible = true;
          bossWave.scale.setScalar(0.6);
          bossWave.material.opacity = 0.6;
          bossLight.color.set('#ff8a4a');
          bossLight.intensity = 24;
          spawnSparks(WORLD.bossX, 1.15, -0.2, '#ffb347', 16, 1.8);
          spawnSparks(WORLD.bossX - 0.5, 0.5, 0.2, '#ffe0a0', 8, 1.2);
          spawnDust(WORLD.bossX - 0.4, 0.2, '#d8c0a0', 8);
        }
        shake(0.55);
        break;
      }
      case 'boss-enrage': {
        if (state.boss) {
          state.boss.enraged = true;
          bossAura.visible = true;
          bossAura.material.opacity = 0.55;
          bossLight.color.set('#d070ff');
          bossLight.intensity = 14;
          spawnSparks(WORLD.bossX, 1.6, -0.2, '#d070ff', 12, 1.5);
          spawnSparks(WORLD.bossX, 1.0, -0.2, '#ffb0ff', 8, 1.2);
        }
        shake(0.14);
        break;
      }
      case 'warcry':
        triggerWarcry();
        break;
      case 'meteor':
        startMeteor();
        break;
      case 'victory': {
        state.victoryT = 0;
        if (state.boss) {
          state.boss.dead = true;
          state.boss.deathT = 0;
        }
        shake(0.14);
        break;
      }
      case 'defeat': {
        state.defeatT = 0;
        shake(0.2);
        break;
      }
      default:
        break;
    }
  }

  // ---------- 相机 / 尺寸 ----------

  function frameCamera() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const aspect = w / h;
    state.mobile = w < 560;
    state.unitScale = aspect < 1.75 ? 1.35 : 1.0;
    const dist = CAM.baseDist * Math.max(1, 2.15 / Math.max(0.9, aspect));
    state.camBase = { x: 0, y: 3.0 + (dist - CAM.baseDist) * 0.26, z: dist };
    camera.aspect = aspect;
    camera.fov = CAM.fov;
    camera.updateProjectionMatrix();
  }

  function resize() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const maxDpr = state.mobile ? 1.6 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(w, h, false);
    frameCamera();
  }

  // 3D 战士点击：对己方单位做射线检测，摸金币（与 2.5D 的「点战士」一致）
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function onStageClick(e) {
    if (!onAllyTap || state.destroyed) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('button, [data-pickup], .pr-warcry, .pr-battle__top, .pr-battle__bottom')) return;
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const groups = [];
    for (const entry of state.units.values()) {
      if (entry.side === 'ally' && !entry.dying && entry.loaded) groups.push(entry.group);
    }
    if (!groups.length) return;
    const hits = raycaster.intersectObjects(groups, true);
    if (!hits.length) return;
    let node = hits[0].object;
    while (node && !node.userData.unitId) node = node.parent;
    if (node && node.userData.unitId) {
      e.preventDefault();
      onAllyTap(node.userData.unitId);
    }
  }
  container.addEventListener('click', onStageClick);

  const resizeObserver = new ResizeObserver(() => {
    if (state.destroyed) return;
    resize();
  });
  resizeObserver.observe(container);

  function onPointerMove(e) {
    if (reducedMotion || state.destroyed) return;
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.parallax.tx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    state.parallax.ty = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  function onVisibility() {
    state.last = 0;
  }
  document.addEventListener('visibilitychange', onVisibility);

  // ---------- 主循环 ----------

  const tempVec = new THREE.Vector3();

  function update(dt, t) {
    if (state.env) state.env.update(dt, t);
    // camera
    const p = state.parallax;
    p.x += (p.tx - p.x) * (1 - Math.exp(-dt * 3.2));
    p.y += (p.ty - p.y) * (1 - Math.exp(-dt * 3.2));
    const parX = reducedMotion ? 0 : p.x * 0.38;
    const parY = reducedMotion ? 0 : -p.y * 0.14;
    state.shake *= Math.exp(-dt * 6.5);
    const sh = state.shake;
    const sx = (Math.random() - 0.5) * 2 * sh;
    const sy = (Math.random() - 0.5) * 2 * sh;
    camera.position.set(state.camBase.x + parX + sx, state.camBase.y + parY + sy, state.camBase.z);
    camera.lookAt(parX * -0.35, CAM.lookY, CAM.lookZ);

    // units
    const q = new THREE.Quaternion();
    for (const entry of [...state.units.values()]) {
      const g = entry.group;
      const inner = entry.inner;
      if (entry.dying) {
        entry.deathT += dt;
        const p2 = Math.min(1, entry.deathT / 0.55);
        const dir = entry.side === 'ally' ? 1 : -1;
        inner.rotation.z = dir * p2 * 1.25;
        inner.position.y = -p2 * 0.34;
        inner.scale.setScalar(entry.baseScale * state.unitScale * (1 - p2 * 0.15));
        entry.bar.visible = false;
        if (entry.deathT > 0.72) removeUnit(entry);
        continue;
      }
      entry.spawnT = Math.min(1, entry.spawnT + dt * 3.4);
      const spawnEase = entry.spawnT >= 1 ? 1 : Math.max(0.05, easeOutBack(entry.spawnT));
      entry.x += (entry.targetX - entry.x) * (1 - Math.exp(-dt * 15));
      entry.z += (entry.targetZ - entry.z) * (1 - Math.exp(-dt * 10));
      const dir = entry.side === 'ally' ? 1 : -1;
      let lunge = 0;
      let recoil = 0;
      let bob = Math.sin(t * 2.7 + entry.bobPhase) * 0.035;
      let tilt = Math.sin(t * 1.9 + entry.bobPhase * 1.3) * 0.035;
      if (entry.attackT > 0) {
        entry.attackT = Math.max(0, entry.attackT - dt);
        const ap = 1 - entry.attackT / 0.28;
        const wave = Math.sin(ap * Math.PI);
        if (entry.ranged) recoil = -wave * 0.16 * dir;
        else lunge = wave * 0.36 * dir;
        if (entry.weapon && entry.rest) {
          entry.weapon.rotation.z = entry.rest.z - dir * wave * 1.0;
          entry.weapon.rotation.x = entry.rest.x + dir * wave * 0.25;
        } else {
          tilt += dir * wave * 0.16;
        }
      } else if (entry.weapon && entry.rest) {
        entry.weapon.rotation.z += (entry.rest.z - entry.weapon.rotation.z) * Math.min(1, dt * 12);
        entry.weapon.rotation.x += (entry.rest.x - entry.weapon.rotation.x) * Math.min(1, dt * 12);
      }
      if (entry.hitT > 0) {
        entry.hitT = Math.max(0, entry.hitT - dt);
        const hp = 1 - entry.hitT / 0.22;
        const wave = Math.sin(hp * Math.PI);
        recoil += -dir * wave * 0.13;
        tilt += dir * wave * 0.14;
        bob += wave * 0.05;
      }
      // victory cheer / defeat slump
      if (state.victoryT >= 0 && entry.side === 'ally') {
        bob += Math.abs(Math.sin(t * 7 + entry.bobPhase)) * 0.2;
        tilt += Math.sin(t * 7 + entry.bobPhase) * 0.08;
      }
      if (state.defeatT >= 0 && entry.side === 'ally') {
        tilt -= 0.16;
        bob -= 0.05;
      }
      g.position.set(entry.x + lunge + recoil, 0, entry.z);
      inner.rotation.y = entry.yaw;
      inner.rotation.z = tilt;
      inner.rotation.x = 0;
      inner.position.y = bob;
      const sc = entry.baseScale * state.unitScale * spawnEase;
      inner.scale.setScalar(sc);
      // health bar
      const bar = entry.bar;
      bar.position.y = 2.04 * entry.baseScale * state.unitScale;
      if (entry.hpRatio < 0.96 || entry.hitT > 0) {
        bar.visible = true;
        bar.quaternion.copy(camera.quaternion);
        const fill = bar.userData.fill;
        const r = Math.max(0.001, entry.hpRatio);
        fill.scale.x = Math.max(0.04, r);
        fill.position.x = -0.27 + 0.27 * Math.max(0.04, r);
      } else {
        bar.visible = false;
      }
    }

    // boss
    const boss = state.boss;
    if (boss && boss.group.visible) {
      const dir = -1;
      const bobSpeed = boss.enraged ? 3.4 : 1.8;
      let bob = Math.sin(t * bobSpeed + boss.bobPhase) * 0.06;
      let tilt = Math.sin(t * (boss.enraged ? 2.2 : 1.3)) * 0.03;
      let lunge = 0;
      if (boss.hitT > 0) {
        boss.hitT = Math.max(0, boss.hitT - dt);
        const hp = 1 - boss.hitT / 0.22;
        const wave = Math.sin(hp * Math.PI);
        tilt += dir * wave * 0.1;
        lunge += -dir * wave * 0.18;
      }
      let wRotZ = boss.rest ? boss.rest.z : 0;
      let wRotX = boss.rest ? boss.rest.x : 0;
      if (boss.windupT > 0) {
        boss.windupT = Math.max(0, boss.windupT - dt);
        const k = 1 - boss.windupT / 1.1;
        bossTelegraph.material.opacity = 0.4 + 0.35 * Math.abs(Math.sin(t * 14));
        bossTelegraph.scale.setScalar(0.82 + 0.34 * k);
        bossBeam.material.opacity = 0.22 + 0.2 * Math.abs(Math.sin(t * 12));
        bossBeam.scale.set(1 + 0.25 * k, 1, 1 + 0.25 * k);
        wRotZ -= 0.95 * k;
        wRotX -= 0.45 * k;
        if (boss.windupT === 0) {
          bossTelegraph.visible = false;
          bossBeam.visible = false;
        }
      } else if (boss.slamT > 0) {
        boss.slamT = Math.max(0, boss.slamT - dt);
        const k = 1 - boss.slamT / 0.42;
        const swing = Math.sin(k * Math.PI);
        wRotZ += 1.15 * swing;
        wRotX += 0.35 * swing;
        bob -= swing * 0.12;
      }
      if (boss.weapon && boss.rest) {
        boss.weapon.rotation.z += (wRotZ - boss.weapon.rotation.z) * Math.min(1, dt * 16);
        boss.weapon.rotation.x += (wRotX - boss.weapon.rotation.x) * Math.min(1, dt * 16);
      }
      if (boss.dead) {
        boss.deathT += dt;
        const p3 = Math.min(1, boss.deathT / 1.0);
        boss.inner.rotation.z = p3 * 1.15;
        boss.inner.position.y = -p3 * 0.8;
        boss.inner.rotation.y = -0.85 + p3 * 0.5;
        bossTelegraph.visible = false;
        bossShock.visible = false;
        bossAura.visible = false;
        bossBeam.visible = false;
        bossWave.visible = false;
        bossLight.intensity = 0;
      } else {
        boss.inner.rotation.y = -0.85;
        boss.inner.rotation.z = tilt;
        boss.inner.position.y = bob;
        if (boss.enraged) {
          bossAura.visible = true;
          bossAura.material.opacity = 0.42 + Math.sin(t * 7) * 0.14;
          const as = 1 + Math.sin(t * 4) * 0.06;
          bossAura.scale.set(as, as, as);
          bossAura.rotation.z += dt * 1.6;
          if (state.bossShockT < 0) bossLight.intensity = 11 + Math.sin(t * 8) * 3;
        } else {
          bossAura.visible = false;
        }
        if (state.bossShockT < 0 && boss.windupT <= 0 && !boss.enraged) {
          bossLight.intensity += (0 - bossLight.intensity) * Math.min(1, dt * 8);
        }
      }
      boss.group.position.x = WORLD.bossX + lunge;
      boss.inner.scale.setScalar(boss.baseScale * state.unitScale);
    }
    // boss shockwave
    if (state.bossShockT >= 0) {
      state.bossShockT += dt;
      const p6 = Math.min(1, state.bossShockT / 0.55);
      bossShock.scale.setScalar(0.6 + p6 * 4.4);
      bossShock.material.opacity = (1 - p6) * 0.92;
      bossWave.scale.setScalar(0.6 + p6 * 7.2);
      bossWave.material.opacity = (1 - p6) * 0.62;
      bossLight.intensity = Math.max(0, 24 * (1 - p6));
      if (p6 >= 1) {
        bossShock.visible = false;
        bossWave.visible = false;
        state.bossShockT = -1;
      }
    }

    // projectiles: face camera & pulse
    for (const mesh of state.projectiles.values()) {
      mesh.rotation.y += dt * 9;
      mesh.position.y = 1.12 + Math.sin(t * 14 + mesh.position.x) * 0.03;
    }

    // sparks
    for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
      const s = state.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        state.sparks.splice(i, 1);
        continue;
      }
      s.vy -= s.gravity * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      const k = Math.max(0, s.life / s.max);
      s.mesh.scale.setScalar(s.base * (0.3 + k * 0.9));
      s.mesh.material.opacity = Math.min(1, k * 1.8);
    }

    // meteor
    if (state.meteor) {
      const m = state.meteor;
      m.t += dt;
      if (m.phase === 'fall') {
        const p4 = Math.min(1, m.t / 0.42);
        const ease = p4 * p4;
        m.mesh.position.set(WORLD.enemyBaseX + 0.2 - 0.1 * ease, 9.5 - ease * 8.9, 0.3 - ease * 0.3);
        m.mesh.rotation.x += dt * 7;
        m.mesh.rotation.z += dt * 5;
        if (p4 >= 1) {
          scene.remove(m.mesh);
          m.mesh = null;
          m.phase = 'flash';
          m.t = 0;
          spawnSparks(WORLD.enemyBaseX + 0.1, 0.9, -0.2, '#ffb347', 18, 2.0);
          spawnSparks(WORLD.enemyBaseX + 0.1, 1.0, -0.2, '#fff0c0', 10, 1.6);
          const flash = new THREE.Mesh(
            new THREE.SphereGeometry(1, 18, 12),
            new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
          );
          flash.position.set(WORLD.enemyBaseX + 0.1, 0.9, -0.2);
          scene.add(flash);
          m.flash = flash;
          shake(0.62);
        }
      } else {
        const p5 = Math.min(1, m.t / 0.45);
        if (m.flash) {
          m.flash.scale.setScalar(0.6 + p5 * 4.2);
          m.flash.material.opacity = (1 - p5) * 0.85;
        }
        if (p5 >= 1) {
          if (m.flash) scene.remove(m.flash);
          state.meteor = null;
        }
      }
    }

    // warcry aura
    if (state.warcryT > 0) {
      state.warcryT = Math.max(0, state.warcryT - dt);
      const k = Math.min(1, state.warcryT / 5);
      aura.visible = true;
      aura.material.opacity = 0.35 + Math.sin(t * 10) * 0.12 + k * 0.2;
      const sc = 1 + Math.sin(t * 5) * 0.06;
      aura.scale.set(sc, sc, sc);
      warcryLight.intensity = 9 + Math.sin(t * 9) * 2.5;
    } else {
      aura.visible = false;
      warcryLight.intensity = 0;
    }

    if (state.victoryT >= 0) state.victoryT += dt;
    if (state.defeatT >= 0) state.defeatT += dt;
  }

  function frame(now) {
    if (state.destroyed) return;
    state.raf = requestAnimationFrame(frame);
    const raw = state.last ? (now - state.last) / 1000 : 0.016;
    state.last = now;
    const dt = Math.max(0, Math.min(0.05, raw));
    if (!state.paused && !document.hidden) {
      state.time += dt;
      update(dt, state.time);
    }
    renderer.render(scene, camera);
    // fps meter
    state.frames += 1;
    if (now - state.fpsAt > 1000) {
      state.fps = Math.round((state.frames * 1000) / Math.max(1, now - state.fpsAt));
      state.frames = 0;
      state.fpsAt = now;
    }
  }

  // 初始化（不等待 rAF：后台标签页里 rAF 会暂停，不能把舞台初始化卡住）
  resize();
  state.fpsAt = performance.now();
  state.raf = requestAnimationFrame(frame);
  // 后台标签页 rAF 不跑时，用低频定时器兜底渲染，保证切回前台前也有画面/不卡初始化
  const fallbackTimer = window.setInterval(() => {
    if (state.destroyed) return;
    if (document.hidden && !state.paused) {
      state.time += 0.1;
      update(0.1, state.time);
      renderer.render(scene, camera);
    }
  }, 200);

  return {
    is3D: true,
    setEra(nextEra, opts = {}) {
      setEra(nextEra, opts);
    },
    sync,
    event,
    clearActors,
    shake,
    setPaused(value) {
      state.paused = Boolean(value);
      state.last = 0;
    },
    resize,
    debug() {
      const rect = container.getBoundingClientRect();
      const screen = [];
      for (const entry of state.units.values()) {
        if (!entry.loaded || entry.dying) continue;
        const v = new THREE.Vector3(entry.x, 1.0, entry.z).project(camera);
        screen.push({ id: entry.id, side: entry.side, x: Math.round(rect.left + (v.x * 0.5 + 0.5) * rect.width), y: Math.round(rect.top + (-v.y * 0.5 + 0.5) * rect.height) });
      }
      return {
        ready: true,
        screen: screen.slice(0, 8),
        era: state.eraId,
        units: state.units.size,
        projectiles: state.projectiles.size,
        boss: Boolean(state.boss && state.boss.group.visible),
        bossLoaded: Boolean(state.boss && state.boss.loaded),
        bossEnraged: Boolean(state.boss && state.boss.enraged),
        bossWindup: Boolean(state.boss && state.boss.windupT > 0),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        fps: state.fps,
        paused: state.paused,
        mobile: state.mobile,
        unitScale: state.unitScale,
        dpr: renderer.getPixelRatio(),
        modelCache: [...modelCache.keys()],
        loadedModels: [...state.units.values()].filter((u) => u.loaded).length,
      };
    },
    dispose() {
      state.destroyed = true;
      cancelAnimationFrame(state.raf);
      window.clearInterval(fallbackTimer);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      container.removeEventListener('click', onStageClick);
      resetBattleScene();
      if (state.env) {
        scene.remove(state.env.group);
        state.env.dispose();
        state.env = null;
      }
      scene.remove(aura);
      scene.remove(warcryLight);
      scene.remove(bossTelegraph);
      scene.remove(bossShock);
      scene.remove(bossAura);
      scene.remove(bossBeam);
      scene.remove(bossWave);
      scene.remove(bossLight);
      aura.geometry.dispose();
      aura.material.dispose();
      bossTelegraph.geometry.dispose();
      bossTelegraph.material.dispose();
      bossShock.geometry.dispose();
      bossShock.material.dispose();
      bossAura.geometry.dispose();
      bossAura.material.dispose();
      bossBeam.geometry.dispose();
      bossBeam.material.dispose();
      bossWave.geometry.dispose();
      bossWave.material.dispose();
      unitBarBgGeo.dispose();
      unitBarFillGeo.dispose();
      barBgMat.dispose();
      barAllyMat.dispose();
      barEnemyMat.dispose();
      projGeo.dispose();
      for (const m of projMats.values()) m.dispose();
      sparkGeo.dispose();
      for (const m of sparkMats.values()) m.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      for (const base of [...modelCache.values(), ...baseCache.values()]) {
        base.then((root) => {
          root.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) m.dispose();
            }
          });
        }).catch(() => {});
      }
      modelCache.clear();
      baseCache.clear();
      if (envTexture) envTexture.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
