"""Blender 5.3 generator for 原始超进化 3D base structures (5 ally + 5 enemy).

Exports GLB into public/assets/primal3d/bases/ (vertex-colour merged, 2–6 meshes each)
and preview renders into .artifacts/v2210-primal-3d/base-preview/.

Run:
  /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/primal_bases.py -- [names...] [--preview] [--all]
"""
import bpy
import math
import os
import sys
from math import radians, sin, cos, pi
from mathutils import Vector, Euler

ROOT = '/Volumes/APFS_2/abel/ov-go/mini-arcade'
OUT = os.path.join(ROOT, 'public', 'assets', 'primal3d', 'bases')
PREVIEW = os.path.join(ROOT, '.artifacts', 'v2210-primal-3d', 'base-preview')
os.makedirs(OUT, exist_ok=True)
os.makedirs(PREVIEW, exist_ok=True)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import primal_units as U  # noqa: E402

M = U.mat
_AUTO = {'n': 0}


def _auto(prefix):
    _AUTO['n'] += 1
    return f'{prefix}_{_AUTO["n"]}'


def _norm(material, opts):
    if isinstance(material, dict):
        o = dict(material)
        if opts:
            o.update(opts)
        return o.get('material'), o
    return material, (opts or {})


def _resolve_mat(material, o):
    if material is None:
        material = o.get('material')
    if isinstance(material, str):
        rough = o.get('rough', 0.82)
        metal = o.get('metal', 0.0)
        emit = o.get('emit')
        es = o.get('emit_strength', 0.0)
        name = f'm_{material.strip("#")}_{rough}_{metal}_{emit}_{es}'
        return M(name, material, rough=rough, metal=metal, emit=emit, emit_strength=es)
    if material is None:
        return M('default', '#cccccc')
    return material


def _rot(o):
    if 'rot' in o:
        return o['rot']
    return (o.get('rx', 0), o.get('ry', 0), o.get('rz', 0))


def _deg(rot):
    return tuple(math.degrees(v) for v in rot)


def E(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.empty_display_size = 0.1
    e.location = Vector(loc)
    e.rotation_euler = Euler((rot[0], rot[1], rot[2]), 'XYZ')
    if parent is not None:
        e.parent = parent
    return e


def S(radius, material=None, opts=None):
    material, o = _norm(material, opts)
    m = _resolve_mat(material, o)
    return U.sphere(o.get('name') or _auto('S'), m, o.get('loc', (0, 0, 0)), radius=radius, scale=o.get('scale', (1, 1, 1)), rot=_deg(_rot(o)), parent=o.get('parent'), segments=o.get('segments', 16), rings=o.get('rings', 10))


def B(w, h, d, material=None, opts=None):
    material, o = _norm(material, opts)
    m = _resolve_mat(material, o)
    return U.box(o.get('name') or _auto('B'), m, o.get('loc', (0, 0, 0)), size=(w, h, d), rot=_deg(_rot(o)), parent=o.get('parent'), bevel=o.get('bevel', 0.04))


def C(rt, rb, h, material=None, opts=None):
    material, o = _norm(material, opts)
    m = _resolve_mat(material, o)
    bpy.ops.mesh.primitive_cone_add(vertices=o.get('seg', 14), radius1=rb, radius2=rt, depth=h, location=(0, 0, 0))
    obj = bpy.context.active_object
    return U._finish(obj, m, o.get('name') or _auto('C'), o.get('parent'), o.get('loc', (0, 0, 0)), _deg(_rot(o)), o.get('scale', (1, 1, 1)), smooth=True, bevel=o.get('bevel', 0.02))


def K(radius, height, material=None, opts=None):
    material, o = _norm(material, opts)
    m = _resolve_mat(material, o)
    return U.cone(o.get('name') or _auto('K'), m, o.get('loc', (0, 0, 0)), radius1=radius, radius2=0.0, depth=height, rot=_deg(_rot(o)), scale=o.get('scale', (1, 1, 1)), parent=o.get('parent'), vertices=o.get('seg', 12))


def T(major, minor, material=None, opts=None):
    material, o = _norm(material, opts)
    m = _resolve_mat(material, o)
    return U.torus(o.get('name') or _auto('T'), m, o.get('loc', (0, 0, 0)), major=major, minor=minor, rot=_deg(_rot(o)), scale=o.get('scale', (1, 1, 1)), parent=o.get('parent'), seg=o.get('seg', 20), rings=o.get('rings', 8))


SKIN = U.SKIN
INK = U.INK
WHITE = U.WHITE
BONE = U.BONE
STONE = U.STONE
STONE_DARK = U.STONE_DARK
GOLD = U.GOLD
GOLD_DARK = U.GOLD_DARK
ORANGE = U.ORANGE
ORANGE_DARK = U.ORANGE_DARK
RED = U.RED
RED_DARK = U.RED_DARK
GREEN = U.GREEN
GREEN_DARK = U.GREEN_DARK
TEAL = U.TEAL
CYAN = U.CYAN
BLUE = U.BLUE
PURPLE = U.PURPLE
PURPLE_DARK = U.PURPLE_DARK
PURPLE_LIGHT = U.PURPLE_LIGHT
IRON = U.IRON
IRON_DARK = U.IRON_DARK
BRASS = U.BRASS
BRASS_DARK = U.BRASS_DARK
WOOD = U.WOOD
WOOD_DARK = U.WOOD_DARK
LEATHER = U.LEATHER
LEATHER_DARK = U.LEATHER_DARK


def new_root(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    U._MATS.clear()
    return E('Root')


def flame(parent, loc, scale=1.0, color='#ffb347'):
    g = E('Flame', parent=parent, loc=loc)
    K(0.2 * scale, 0.62 * scale, '#ffb347', {'loc': (0, 0, 0.3 * scale), 'parent': g, 'emit': '#ff9a2a', 'emit_strength': 2.8, 'rough': 0.4, 'opacity': 0.95})
    K(0.13 * scale, 0.46 * scale, '#ffe08a', {'loc': (0.08 * scale, 0, 0.22 * scale), 'parent': g, 'emit': '#ffd35a', 'emit_strength': 3.0, 'rough': 0.4})
    K(0.1 * scale, 0.36 * scale, '#ff8a3a', {'loc': (-0.09 * scale, 0, 0.18 * scale), 'parent': g, 'emit': '#ff6a2a', 'emit_strength': 2.6, 'rough': 0.4})
    return g


def firepit(root, loc, scale=1.0):
    g = E('Firepit', parent=root, loc=loc)
    for i in range(8):
        a = i / 8 * pi * 2
        U.ico(f'FireStone{i}', M('firestone', '#6f6a5e', rough=0.95), (cos(a) * 0.46 * scale, sin(a) * 0.46 * scale, 0.1 * scale), radius=0.15 * scale, scale=(1.1, 1.1, 0.8), parent=g)
    for i in range(4):
        a = i / 4 * pi * 2 + 0.4
        C(0.07 * scale, 0.08 * scale, 0.86 * scale, '#5a3a22', {'loc': (cos(a) * 0.2 * scale, sin(a) * 0.2 * scale, 0.22 * scale), 'rx': 0.75, 'rz': a + 0.3, 'parent': g, 'rough': 0.95})
    flame(g, (0, 0, 0.26 * scale), scale * 1.15)
    return g


def banner(root, loc, color='#c94a3a', h=2.6, w=0.68, face=1, rot=0.0):
    g = E('Banner', parent=root, loc=loc, rot=(0, rot, 0))
    C(0.035, 0.05, h, '#5e432a', {'loc': (0, 0, h / 2), 'parent': g, 'rough': 0.9})
    S(0.09, '#e8b34f', {'loc': (0, 0, h + 0.04), 'parent': g, 'rough': 0.35, 'metal': 0.6})
    B(w, 0.035, 1.0, color, {'loc': (face * w * 0.5, 0, h - 0.55), 'parent': g, 'rough': 0.9, 'bevel': 0.01})
    B(w * 0.42, 0.04, 0.4, '#ffe2a0', {'loc': (face * w * 0.5, 0.02, h - 0.55), 'parent': g, 'rough': 0.85, 'bevel': 0.01})
    return g


def lantern(parent, loc, color='#ff7a4a', scale=1.0):
    g = E('Lantern', parent=parent, loc=loc)
    S(0.22 * scale, {'loc': (0, 0, 0), 'parent': g, 'material': M('lantern', color, rough=0.35, emit=color, emit_strength=2.0)})
    C(0.11 * scale, 0.13 * scale, 0.09 * scale, '#3a2a20', {'loc': (0, 0, 0.26 * scale), 'parent': g, 'rough': 0.6})
    C(0.08 * scale, 0.1 * scale, 0.09 * scale, '#3a2a20', {'loc': (0, 0, -0.26 * scale), 'parent': g, 'rough': 0.6})
    K(0.06 * scale, 0.26 * scale, '#e8b34f', {'loc': (0, 0, -0.42 * scale), 'parent': g, 'rough': 0.6})
    return g


# ============================== ALLY BASES ==============================

def build_ally_stone():
    root = new_root('base-ally-1')
    # cave arch at back-left (smaller rocks so the hut stays readable)
    for i, (x, z, r, c) in enumerate([(-2.05, -0.55, 0.72, '#7a6a52'), (-1.45, -0.8, 0.82, '#6a5c46'), (-0.85, -0.72, 0.7, '#8a7a60'), (-2.35, -0.95, 0.62, '#5a4c3a'), (-1.55, -1.0, 0.74, '#6a5c46')]):
        U.ico(f'CaveRock{i}', M('cave', c, rough=0.95), (x, z, 0.48 + r * 0.45), radius=r, scale=(1.1, 1.0, 0.9), parent=root)
    S(0.82, M('cave', '#3a3026', rough=0.95), {'loc': (-1.45, -1.0, 0.82), 'scale': (1.15, 0.55, 0.95), 'parent': root})
    # thatched hut
    hut = E('Hut', parent=root, loc=(0.72, 0.05, 0))
    C(0.86, 0.98, 1.2, '#c9a36a', {'loc': (0, 0, 0.6), 'parent': hut, 'rough': 0.92})
    C(1.28, 1.02, 0.26, '#b98d4a', {'loc': (0, 0, 1.22), 'parent': hut, 'rough': 0.95})
    K(1.38, 1.25, '#a8783f', {'loc': (0, 0, 1.9), 'parent': hut, 'rough': 0.95, 'seg': 14})
    C(0.34, 0.44, 0.2, '#8a5a35', {'loc': (0, 0, 2.52), 'parent': hut, 'rough': 0.9})
    # door + warm window
    C(0.36, 0.38, 0.08, '#3a2a1c', {'loc': (0.42, 0.86, 0.55), 'rx': 1.57, 'parent': hut, 'rough': 0.95})
    S(0.13, {'loc': (0.42, 0.9, 0.72), 'parent': hut, 'material': M('warm', '#ffcf7a', rough=0.4, emit='#ffb347', emit_strength=2.2)})
    B(0.46, 0.08, 0.44, '#ffcf7a', {'loc': (-0.32, 0.9, 0.86), 'parent': hut, 'rough': 0.4, 'emit': '#ffb347', 'emit_strength': 1.8, 'bevel': 0.04})
    for zz in (-0.2, 0.2):
        B(0.06, 0.1, 0.46, '#5a3a22', {'loc': (-0.32 + zz, 0.94, 0.86), 'parent': hut, 'rough': 0.85, 'bevel': 0.02})
    # hanging meat on hut side
    for i in range(3):
        S(0.14, M('meat', '#c9704a', rough=0.85), {'loc': (1.05, 0.35, 1.55 - i * 0.02), 'scale': (0.75, 1.2, 0.75), 'parent': root})
        C(0.012, 0.012, 0.24, '#e8d8b0', {'loc': (1.05, 0.35, 1.76), 'parent': root, 'rough': 0.8})
    # totem
    totem = E('Totem', parent=root, loc=(-0.55, 0.5, 0))
    C(0.17, 0.22, 2.3, '#8a5a35', {'loc': (0, 0, 1.15), 'parent': totem, 'rough': 0.92})
    for i in range(3):
        z = 0.72 + i * 0.56
        S(0.27, M('totem', '#c94a3a' if i == 1 else '#b9853f', rough=0.8), {'loc': (0, 0.02, z), 'scale': (1.0, 0.82, 1.0), 'parent': totem})
        for s in (-1, 1):
            S(0.055, M('totemeye', '#2a211a', rough=0.4), {'loc': (s * 0.14, 0.2, z + 0.05), 'parent': totem})
        B(0.2, 0.08, 0.07, '#2a211a', {'loc': (0, 0.22, z - 0.13), 'parent': totem, 'bevel': 0.02})
    for s in (-1, 1):
        K(0.11, 0.5, '#c94a3a', {'loc': (s * 0.38, 0, 2.1), 'rot': (0, s * 70, 0), 'parent': totem, 'rough': 0.9})
        K(0.09, 0.42, '#e8b34f', {'loc': (s * 0.3, 0, 2.36), 'rot': (0, s * 55, 0), 'parent': totem, 'rough': 0.85})
    K(0.28, 0.46, '#c94a3a', {'loc': (0, 0, 2.55), 'parent': totem, 'rough': 0.9})
    # meat rack
    rack = E('Rack', parent=root, loc=(1.1, 0.95, 0))
    for s in (-1, 1):
        C(0.045, 0.055, 1.45, '#6b4526', {'loc': (s * 0.5, 0, 0.72), 'parent': rack, 'rough': 0.92})
    C(0.045, 0.045, 1.18, '#6b4526', {'loc': (0, 0, 1.42), 'rz': pi / 2, 'parent': rack, 'rough': 0.92})
    for i in range(3):
        S(0.14, M('meat', '#c9704a', rough=0.85), {'loc': (-0.32 + i * 0.32, 0.02, 1.08), 'scale': (0.75, 1.2, 0.75), 'parent': rack})
        C(0.012, 0.012, 0.26, '#e8d8b0', {'loc': (-0.32 + i * 0.32, 0.02, 1.3), 'parent': rack, 'rough': 0.8})
    # campfire in front
    firepit(root, (0.35, 1.55, 0), 1.15)
    # little fence + rocks
    for i in range(4):
        C(0.06, 0.07, 0.75, '#6b4526', {'loc': (-1.8 + i * 0.32, 1.35, 0.37), 'parent': root, 'rough': 0.92})
    C(0.04, 0.04, 1.15, '#6b4526', {'loc': (-1.32, 1.35, 0.6), 'rz': pi / 2, 'parent': root, 'rough': 0.92})
    for x, z, s in [(-1.9, 0.9, 0.42), (1.75, 0.75, 0.5), (1.6, 1.5, 0.35)]:
        U.ico('Rock', M('cave', '#6f6a58', rough=0.95), (x, z, 0.25 * s + 0.15), radius=0.55 * s, parent=root)
    banner(root, (-2.05, 0.4, 0), '#c94a3a', 2.8, 0.72, 1, 0.25)
    banner(root, (1.8, 0.35, 0), '#b9853f', 2.4, 0.6, 1, -0.2)
    return root


def build_enemy_stone():
    root = new_root('base-enemy-1')
    for i, (x, z, r, c) in enumerate([(-1.45, -0.25, 1.25, '#4a3a30'), (-0.55, -0.5, 1.35, '#3a2e26'), (0.4, -0.45, 1.2, '#5a4638'), (1.3, -0.3, 1.05, '#3a2e26'), (-2.0, -0.5, 0.9, '#2f2620'), (1.95, -0.55, 0.85, '#4a3a30')]):
        U.ico(f'CaveRock{i}', M('darkrock', c, rough=0.95), (x, z, 0.55 + r * 0.55), radius=r, scale=(1.1, 1.0, 0.95), parent=root)
    # dark opening + glowing eyes
    S(1.35, M('darkrock', '#1e1814', rough=0.98), {'loc': (0, -0.72, 0.95), 'scale': (1.35, 0.55, 1.1), 'parent': root})
    for s in (-1, 1):
        S(0.12, M('evil', '#ff7a3a', rough=0.2, emit='#ff5a1a', emit_strength=3.2), {'loc': (s * 0.42, -0.95, 1.1), 'parent': root})
    # giant skull above the cave
    skull = E('Skull', parent=root, loc=(0.05, -0.55, 2.95))
    S(0.62, M('bone', '#efe3c6', rough=0.7), {'scale': (1.0, 0.9, 0.95), 'parent': skull})
    S(0.38, M('bone', '#e8dcc0', rough=0.7), {'loc': (0, -0.36, -0.36), 'scale': (1.05, 0.9, 0.85), 'parent': skull})
    for s in (-1, 1):
        S(0.16, M('dark', '#2a1a12', rough=0.5), {'loc': (s * 0.22, -0.5, 0.1), 'scale': (1.0, 0.8, 1.1), 'parent': skull})
        K(0.13, 0.62, '#efe3c6', {'loc': (s * 0.48, 0.05, 0.5), 'rot': (0, s * 38, 0), 'parent': skull, 'rough': 0.7})
        K(0.07, 0.3, '#fff4d8', {'loc': (s * 0.16, -0.6, -0.68), 'rot': (pi, 0, 0), 'parent': skull, 'rough': 0.55})
    # red banners + spikes + bones
    banner(root, (-1.55, 0.35, 0), '#a83226', 3.0, 0.8, -1, -0.2)
    banner(root, (1.6, 0.3, 0), '#8f2e24', 2.7, 0.72, 1, 0.2)
    for i, (x, z, s) in enumerate([(-1.35, 1.35, 1.0), (-0.8, 1.55, 0.8), (0.85, 1.5, 0.9), (1.4, 1.3, 1.1), (-1.85, 0.9, 0.8)]):
        K(0.13 * s, 0.78 * s, '#e8d8b0', {'loc': (x, z, 0.38 * s), 'rot': (0.15, 0, (i - 2) * 0.18), 'parent': root, 'rough': 0.8})
    for i in range(7):
        C(0.05, 0.06, 0.7 + i * 0.06, '#efe3c6', {'loc': (0.35 + (i % 3) * 0.35, 1.05 + (i % 2) * 0.25, 0.14 + (i % 2) * 0.12), 'rx': 1.15 + (i % 3) * 0.2, 'rz': i * 0.6, 'parent': root, 'rough': 0.75})
    # small totem of skulls
    C(0.14, 0.18, 1.8, '#3a2e26', {'loc': (-0.55, 1.15, 0.9), 'parent': root, 'rough': 0.95})
    for i in range(2):
        S(0.22, M('bone', '#efe3c6', rough=0.75), {'loc': (-0.55, 1.2, 1.55 - i * 0.42), 'scale': (1.0, 0.9, 0.9), 'parent': root})
        for s in (-1, 1):
            S(0.05, M('dark', '#2a1a12', rough=0.5), {'loc': (-0.55 + s * 0.08, 1.4, 1.58 - i * 0.42), 'parent': root})
    return root


def build_ally_bronze():
    root = new_root('base-ally-2')
    # stepped platform
    B(3.4, 0.26, 2.5, '#a88f5c', {'loc': (0, 0, 0.13), 'parent': root, 'rough': 0.88, 'bevel': 0.06})
    B(2.9, 0.24, 2.05, '#b9a06a', {'loc': (0, 0, 0.38), 'parent': root, 'rough': 0.85, 'bevel': 0.06})
    B(2.3, 0.22, 1.55, '#c9b07a', {'loc': (0, 0, 0.61), 'parent': root, 'rough': 0.82, 'bevel': 0.05})
    # hall body
    C(1.05, 1.15, 1.5, '#b9853f', {'loc': (0, 0, 1.42), 'parent': root, 'rough': 0.62})
    C(1.16, 1.02, 0.26, '#c9973f', {'loc': (0, 0, 2.28), 'parent': root, 'rough': 0.42, 'metal': 0.55})
    S(1.08, M('dome', '#c9973f', rough=0.42, metal=0.55), {'loc': (0, 0, 2.42), 'scale': (1.0, 1.0, 0.72), 'parent': root})
    K(1.28, 0.95, '#a8783a', {'loc': (0, 0, 3.16), 'parent': root, 'rough': 0.5, 'metal': 0.4, 'seg': 16})
    C(0.34, 0.6, 0.2, '#c9973f', {'loc': (0, 0, 3.68), 'parent': root, 'rough': 0.42, 'metal': 0.55})
    K(0.42, 0.55, '#8f6a2f', {'loc': (0, 0, 3.98), 'parent': root, 'rough': 0.55, 'metal': 0.35, 'seg': 16})
    S(0.18, {'loc': (0, 0, 4.36), 'parent': root, 'material': M('gold', GOLD, rough=0.32, metal=0.65, emit='#ffcf7a', emit_strength=1.6)})
    # columns around
    for i in range(8):
        a = i / 8 * pi * 2 + pi / 8
        x, y = cos(a) * 1.42, sin(a) * 1.42
        C(0.11, 0.13, 1.75, '#d0a850', {'loc': (x, y, 1.38), 'parent': root, 'rough': 0.42, 'metal': 0.55})
        C(0.17, 0.17, 0.12, '#8f6a2f', {'loc': (x, y, 2.24), 'parent': root, 'rough': 0.5, 'metal': 0.4})
        C(0.18, 0.18, 0.14, '#8f6a2f', {'loc': (x, y, 0.58), 'parent': root, 'rough': 0.5, 'metal': 0.4})
    # door + warm glow + steps
    C(0.48, 0.52, 0.12, '#3a2a1c', {'loc': (0, 1.02, 1.3), 'rx': 1.57, 'parent': root, 'rough': 0.95})
    T(0.52, 0.07, '#e8b34f', {'loc': (0, 1.08, 1.3), 'rx': 1.57, 'parent': root, 'rough': 0.35, 'metal': 0.6})
    S(0.15, {'loc': (0.45, 1.02, 1.55), 'parent': root, 'material': M('warm', '#ffcf7a', rough=0.35, emit='#ffb347', emit_strength=2.2)})
    for i in range(3):
        B(1.1 - i * 0.2, 0.18, 0.34, '#b9a06a', {'loc': (0, 1.22 + i * 0.22, 0.5 - i * 0.18), 'parent': root, 'rough': 0.85, 'bevel': 0.05})
    # braziers
    for s in (-1, 1):
        g = E('Brazier', parent=root, loc=(s * 1.45, 1.15, 0))
        C(0.09, 0.14, 0.85, '#8f6a2f', {'loc': (0, 0, 0.43), 'parent': g, 'rough': 0.5, 'metal': 0.45})
        C(0.38, 0.22, 0.28, '#c9973f', {'loc': (0, 0, 0.95), 'parent': g, 'rough': 0.4, 'metal': 0.6})
        flame(g, (0, 0, 1.1), 0.95)
    # cauldron
    caul = E('Cauldron', parent=root, loc=(1.45, 1.55, 0))
    S(0.42, M('iron', '#4a4a44', rough=0.55, metal=0.5), {'loc': (0, 0, 0.55), 'scale': (1.0, 1.0, 0.85), 'parent': caul})
    T(0.4, 0.06, '#c9973f', {'loc': (0, 0, 0.85), 'parent': caul, 'rough': 0.4, 'metal': 0.6})
    for s in (-1, 1):
        C(0.05, 0.05, 0.7, '#4a4a44', {'loc': (s * 0.38, 0, 0.36), 'parent': caul, 'rough': 0.6, 'metal': 0.4})
    flame(caul, (0, 0, 0.42), 0.5)
    # banners
    banner(root, (-1.85, 0.55, 0), '#c94a3a', 2.9, 0.74, 1, 0.25)
    banner(root, (1.85, 0.45, 0), '#3f6ea8', 2.6, 0.66, 1, -0.25)
    # decorative bronze shields on the hall
    for i in range(3):
        S(0.18, M('gold', GOLD, rough=0.35, metal=0.65), {'loc': (-0.7 + i * 0.7, 0.98, 1.5), 'scale': (1, 0.35, 1), 'parent': root})
    return root


def build_enemy_bronze():
    root = new_root('base-enemy-2')
    # gate wall
    B(3.5, 2.2, 1.2, '#8a6a3f', {'loc': (0, 0, 1.1), 'parent': root, 'rough': 0.72, 'bevel': 0.08})
    B(3.8, 0.34, 1.5, '#b9853f', {'loc': (0, 0, 2.28), 'parent': root, 'rough': 0.48, 'metal': 0.45, 'bevel': 0.06})
    for i in range(9):
        B(0.3, 0.26, 0.32, '#c9973f', {'loc': (-1.6 + i * 0.4, 0, 2.58), 'parent': root, 'rough': 0.42, 'metal': 0.55, 'bevel': 0.04})
    # gate arch + glow
    C(0.78, 0.86, 0.28, '#2a1c12', {'loc': (0, 0.66, 0.92), 'rx': 1.57, 'parent': root, 'rough': 0.95})
    T(0.82, 0.1, '#c9973f', {'loc': (0, 0.8, 0.92), 'rx': 1.57, 'parent': root, 'rough': 0.38, 'metal': 0.65})
    S(0.55, {'loc': (0, 0.62, 0.8), 'parent': root, 'material': M('furnace', '#ff8a3a', rough=0.3, emit='#ff5a1a', emit_strength=2.2)})
    # towers
    for s in (-1, 1):
        C(0.5, 0.6, 3.0, '#a87a38', {'loc': (s * 1.42, 0, 1.5), 'parent': root, 'rough': 0.62})
        C(0.66, 0.56, 0.26, '#c9973f', {'loc': (s * 1.42, 0, 3.08), 'parent': root, 'rough': 0.42, 'metal': 0.55})
        K(0.72, 1.0, '#7a5a2a', {'loc': (s * 1.42, 0, 3.65), 'parent': root, 'rough': 0.58, 'metal': 0.35, 'seg': 14})
        S(0.16, {'loc': (s * 1.42, 0, 4.2), 'parent': root, 'material': M('gold', GOLD, rough=0.3, metal=0.65, emit='#ffb347', emit_strength=1.5)})
        S(0.15, {'loc': (s * 1.42, 0.55, 2.3), 'parent': root, 'material': M('warm', '#ffb347', rough=0.3, emit='#ff9a2a', emit_strength=2.4)})
        for j in range(3):
            B(0.5, 0.24, 0.6, '#8a6a3f', {'loc': (s * 1.42, 0.15 + j * 0.02, 0.35 + j * 0.02), 'parent': root, 'rough': 0.75, 'bevel': 0.04})
    # dragon head crest
    head = E('DragonHead', parent=root, loc=(0, 0.3, 3.05))
    S(0.62, M('dragon', '#a83226', rough=0.55), {'scale': (1.08, 0.9, 0.95), 'parent': head})
    S(0.38, M('dragon', '#c94a3a', rough=0.55), {'loc': (0.05, 0.48, -0.12), 'scale': (1.1, 0.85, 0.9), 'parent': head})
    for s in (-1, 1):
        K(0.13, 0.7, '#e8b34f', {'loc': (s * 0.36, -0.05, 0.55), 'rot': (-0.2, s * 0.45, 0), 'parent': head, 'rough': 0.35, 'metal': 0.6})
        S(0.09, {'loc': (s * 0.22 + 0.1, 0.55, 0.14), 'parent': head, 'material': M('glow', '#ffe08a', rough=0.2, emit='#ffb347', emit_strength=2.8)})
        K(0.07, 0.3, '#fff4d8', {'loc': (0.35 + s * 0.12, 0.34, -0.42), 'rot': (pi, 0, 0), 'parent': head, 'rough': 0.5})
    for i in range(3):
        K(0.1, 0.36, '#e8b34f', {'loc': (-0.3 + i * 0.3, 0.12, 0.62), 'rot': (-0.35, 0, 0), 'parent': head, 'rough': 0.35, 'metal': 0.6})
    # banners + braziers + rocks
    banner(root, (-1.95, 0.55, 0), '#8f2e24', 3.0, 0.78, -1, -0.2)
    banner(root, (1.95, 0.5, 0), '#3f6ea8', 2.8, 0.7, 1, 0.2)
    for s in (-1, 1):
        g = E('Brazier', parent=root, loc=(s * 1.65, 1.35, 0))
        C(0.09, 0.14, 0.85, '#8f6a2f', {'loc': (0, 0, 0.43), 'parent': g, 'rough': 0.5, 'metal': 0.45})
        C(0.36, 0.22, 0.28, '#c9973f', {'loc': (0, 0, 0.95), 'parent': g, 'rough': 0.4, 'metal': 0.6})
        flame(g, (0, 0, 1.1), 0.9)
    for x, z, s in [(-2.15, 1.05, 0.42), (2.1, 0.95, 0.45), (1.95, 1.55, 0.34), (-1.9, 1.6, 0.32)]:
        U.ico('Rock', M('rock', '#8a7a5a', rough=0.95), (x, z, 0.28 * s + 0.1), radius=0.55 * s, parent=root)
    return root


def build_ally_feudal():
    root = new_root('base-ally-3')
    # stone platform + steps
    B(3.6, 0.28, 2.6, '#b8a888', {'loc': (0, 0, 0.14), 'parent': root, 'rough': 0.9, 'bevel': 0.06})
    B(3.1, 0.26, 2.15, '#cbb994', {'loc': (0, 0, 0.4), 'parent': root, 'rough': 0.88, 'bevel': 0.06})
    for i in range(3):
        B(1.3 - i * 0.22, 0.18, 0.36, '#cbb994', {'loc': (0, 1.42 + i * 0.24, 0.55 - i * 0.2), 'parent': root, 'rough': 0.88, 'bevel': 0.05})
    # red columns
    for x, z in [(-1.1, 0.78), (1.1, 0.78), (-1.1, -0.78), (1.1, -0.78)]:
        C(0.14, 0.16, 2.0, '#b2362a', {'loc': (x, z, 1.5), 'parent': root, 'rough': 0.6})
        C(0.22, 0.24, 0.16, '#e8d8b0', {'loc': (x, z, 0.58), 'parent': root, 'rough': 0.8})
        C(0.2, 0.18, 0.18, '#e8b34f', {'loc': (x, z, 2.54), 'parent': root, 'rough': 0.4, 'metal': 0.5})
    # walls, door, lattice windows
    B(1.85, 1.5, 1.3, '#e8d8b0', {'loc': (0, 0, 1.4), 'parent': root, 'rough': 0.9, 'bevel': 0.05})
    B(0.92, 1.2, 0.14, '#6a2a20', {'loc': (0, 0.68, 1.28), 'parent': root, 'rough': 0.85, 'bevel': 0.04})
    for s in (-1, 1):
        B(0.46, 0.62, 0.12, {'loc': (s * 0.98, 0.66, 1.64), 'parent': root, 'material': M('warm', '#ffcf7a', rough=0.4, emit='#ffb347', emit_strength=1.9)})
        for k in range(3):
            B(0.06, 0.62, 0.14, '#b2362a', {'loc': (s * 0.98 - 0.14 + k * 0.14, 0.68, 1.64), 'parent': root, 'rough': 0.8})
    # golden hip roof: lower eave, upper tier, top pyramid, upturned corners
    B(3.3, 0.2, 2.45, '#e8b34f', {'loc': (0, 0, 2.62), 'parent': root, 'rough': 0.4, 'metal': 0.55, 'bevel': 0.06})
    B(2.8, 0.22, 2.0, '#d9a03c', {'loc': (0, 0, 2.9), 'parent': root, 'rough': 0.4, 'metal': 0.55, 'bevel': 0.06})
    K(1.55, 1.05, '#c98f32', {'loc': (0, 0, 3.5), 'rz': pi / 4, 'parent': root, 'rough': 0.42, 'metal': 0.5, 'seg': 4, 'scale': (1.35, 1, 0.92)})
    for x, z in [(-1.72, 1.3), (1.72, 1.3), (-1.72, -1.3), (1.72, -1.3)]:
        K(0.28, 0.56, '#e8b34f', {'loc': (x, z, 2.72), 'rot': (0.35, 0, -0.5 if x > 0 else 0.5), 'parent': root, 'rough': 0.42, 'metal': 0.55})
    for x, z in [(-1.3, 1.0), (1.3, 1.0), (-1.3, -1.0), (1.3, -1.0)]:
        S(0.1, M('gold', '#ffe08a', rough=0.3, metal=0.55, emit='#ffb347', emit_strength=1.4), {'loc': (x, z, 2.78), 'parent': root})
    S(0.18, {'loc': (0, 0, 4.12), 'parent': root, 'material': M('gold', '#ffe08a', rough=0.3, metal=0.55, emit='#ffb347', emit_strength=1.8)})
    K(0.12, 0.4, '#e8b34f', {'loc': (0, 0, 4.36), 'parent': root, 'rough': 0.4, 'metal': 0.55})
    # lanterns under eaves
    lantern(root, (-1.55, 1.15, 2.32), '#ff6a4a', 1.05)
    lantern(root, (1.55, 1.15, 2.32), '#ff6a4a', 1.05)
    lantern(root, (-1.55, -1.15, 2.32), '#ff6a4a', 1.0)
    lantern(root, (1.55, -1.15, 2.32), '#ff6a4a', 1.0)
    # stone lanterns + banners
    for x, z in [(-2.05, 1.3), (2.05, 1.2)]:
        g = E('StoneLantern', parent=root, loc=(x, z, 0))
        C(0.14, 0.2, 0.8, '#9a9488', {'loc': (0, 0, 0.4), 'parent': g, 'rough': 0.9})
        B(0.44, 0.42, 0.44, '#b8b0a0', {'loc': (0, 0, 1.0), 'parent': g, 'rough': 0.85, 'bevel': 0.05})
        S(0.16, {'loc': (0, 0, 1.02), 'parent': g, 'material': M('warm', '#ffcf7a', rough=0.35, emit='#ffb347', emit_strength=2.2)})
        K(0.44, 0.36, '#8a8478', {'loc': (0, 0, 1.4), 'rz': pi / 4, 'parent': g, 'rough': 0.9, 'seg': 4})
    banner(root, (-2.15, 0.35, 0), '#b2362a', 2.9, 0.74, 1, 0.25)
    banner(root, (2.15, 0.3, 0), '#e8b34f', 2.6, 0.64, 1, -0.25)
    return root


def build_enemy_feudal():
    root = new_root('base-enemy-3')
    # wall + crenellations
    B(3.5, 2.3, 1.2, '#8a8478', {'loc': (0, 0, 1.15), 'parent': root, 'rough': 0.92, 'bevel': 0.06})
    for i in range(8):
        B(0.34, 0.42, 1.28, '#9a9488', {'loc': (-1.55 + i * 0.44, 0, 2.5), 'parent': root, 'rough': 0.9, 'bevel': 0.04})
    # arch gate
    C(0.82, 0.9, 0.3, '#2a2018', {'loc': (0, 0.62, 0.92), 'rx': 1.57, 'parent': root, 'rough': 0.95})
    T(0.86, 0.1, '#b2362a', {'loc': (0, 0.78, 0.92), 'rx': 1.57, 'parent': root, 'rough': 0.7})
    for i in range(3):
        B(0.14, 0.14, 0.14, '#e8b34f', {'loc': (-0.5 + i * 0.5, 0.75, 0.94), 'parent': root, 'rough': 0.4, 'metal': 0.5})
    # towers
    for s in (-1, 1):
        B(1.0, 3.3, 1.35, '#7a7468', {'loc': (s * 1.5, 0, 1.65), 'parent': root, 'rough': 0.92, 'bevel': 0.08})
        for j in range(3):
            B(0.28, 0.32, 1.4, '#8a8478', {'loc': (s * 1.5 - 0.32 + j * 0.32, 0, 3.44), 'parent': root, 'rough': 0.9, 'bevel': 0.04})
        K(0.86, 0.8, '#3a4a52', {'loc': (s * 1.5, 0, 4.0), 'rz': pi / 4, 'parent': root, 'rough': 0.7, 'seg': 4, 'scale': (1.15, 1, 0.9)})
        S(0.16, {'loc': (s * 1.5, 0, 4.5), 'parent': root, 'material': M('gold', GOLD, rough=0.3, metal=0.6, emit='#ffb347', emit_strength=1.4)})
        S(0.16, {'loc': (s * 1.5, 0.7, 2.35), 'parent': root, 'material': M('warm', '#ffb347', rough=0.3, emit='#ff9a2a', emit_strength=2.4)})
        for j in range(2):
            B(0.24, 0.36, 0.12, '#2a2018', {'loc': (s * 1.5, 0.7, 0.74 + j * 0.02), 'parent': root, 'rough': 0.9})
    # stone lions at gate
    for s in (-1, 1):
        lion = E('Lion', parent=root, loc=(s * 0.7, 1.25, 0))
        B(0.56, 0.36, 0.78, '#b0a898', {'loc': (0, 0, 0.3), 'parent': lion, 'rough': 0.9, 'bevel': 0.08})
        S(0.33, M('lion', '#c2baa8', rough=0.88), {'loc': (0, 0, 0.78), 'scale': (1.0, 0.95, 1.05), 'parent': lion})
        S(0.26, M('lion', '#d0c8b4', rough=0.85), {'loc': (0, 0, 1.1), 'scale': (1.05, 0.95, 1.0), 'parent': lion})
        for t in (-1, 1):
            S(0.075, M('dark', '#3a342c', rough=0.5), {'loc': (t * 0.11, 0, 1.16), 'scale': (1, 0.9, 0.9), 'parent': lion})
            S(0.11, M('lion', '#b0a898', rough=0.9), {'loc': (t * 0.18, 0, 1.32), 'scale': (1, 1.1, 0.8), 'parent': lion})
        S(0.11, M('lion', '#8a8272', rough=0.8), {'loc': (0, 0, 1.05), 'scale': (1, 0.8, 0.8), 'parent': lion})
        # mane
        for k in range(5):
            a = -1.2 + k * 0.6
            S(0.14, M('lion', '#b0a898', rough=0.9), {'loc': (sin(a) * 0.26, 0.16, 1.04 + cos(a) * 0.08), 'scale': (1, 0.9, 1), 'parent': lion})
    # banners + braziers + rocks
    banner(root, (-2.0, 0.5, 0), '#b2362a', 3.1, 0.8, -1, -0.2)
    banner(root, (2.0, 0.45, 0), '#3a4a52', 2.8, 0.7, 1, 0.2)
    for s in (-1, 1):
        g = E('Brazier', parent=root, loc=(s * 1.7, 1.4, 0))
        C(0.09, 0.14, 0.85, '#5a5448', {'loc': (0, 0, 0.43), 'parent': g, 'rough': 0.8, 'metal': 0.3})
        C(0.36, 0.22, 0.28, '#8a8478', {'loc': (0, 0, 0.95), 'parent': g, 'rough': 0.7, 'metal': 0.3})
        flame(g, (0, 0, 1.1), 0.9)
    for x, z, s in [(-2.1, 1.1, 0.42), (2.05, 1.0, 0.45), (1.95, 1.6, 0.32), (-1.9, 1.65, 0.3)]:
        U.ico('Rock', M('rock', '#8a8478', rough=0.95), (x, z, 0.28 * s + 0.1), radius=0.55 * s, parent=root)
    return root


def build_ally_steam():
    root = new_root('base-ally-4')
    # brick workshop
    B(2.9, 1.8, 2.0, '#9a5a3a', {'loc': (0, 0, 0.9), 'parent': root, 'rough': 0.9, 'bevel': 0.07})
    # brick rows
    for i in range(3):
        for j in range(5):
            B(0.5, 0.12, 0.08, '#7a4630', {'loc': (-1.05 + j * 0.52 + (i % 2) * 0.18, 0.42 + i * 0.42, 1.02), 'parent': root, 'rough': 0.92, 'bevel': 0.02})
    # pitched roof
    B(3.2, 0.24, 2.3, '#4f4a42', {'loc': (0, 0, 1.92), 'parent': root, 'rough': 0.85, 'bevel': 0.06})
    B(2.9, 0.22, 0.9, '#3f3a34', {'loc': (0, 0.55, 2.2), 'rx': -0.42, 'parent': root, 'rough': 0.85, 'bevel': 0.05})
    B(2.9, 0.22, 0.9, '#3f3a34', {'loc': (0, -0.55, 2.2), 'rx': 0.42, 'parent': root, 'rough': 0.85, 'bevel': 0.05})
    # door + warm windows
    B(0.86, 1.15, 0.14, '#3a2e24', {'loc': (0.25, 0.62, 1.02), 'parent': root, 'rough': 0.9, 'bevel': 0.04})
    for x, y in [(-0.75, 1.12), (0.95, 1.12), (-0.75, 0.66), (0.95, 0.66)]:
        B(0.44, 0.36, 0.1, {'loc': (x, y, 1.02), 'parent': root, 'material': M('warm', '#ffcf7a', rough=0.35, emit='#ffb347', emit_strength=2.0)})
        B(0.48, 0.06, 0.12, '#3a2e24', {'loc': (x, y + 0.2, 1.03), 'parent': root, 'rough': 0.85})
    # chimney
    C(0.3, 0.38, 2.7, '#7a4630', {'loc': (-1.0, -0.45, 2.85), 'parent': root, 'rough': 0.9})
    C(0.4, 0.42, 0.22, '#4f4a42', {'loc': (-1.0, -0.45, 4.26), 'parent': root, 'rough': 0.8})
    T(0.36, 0.06, '#c9973f', {'loc': (-1.0, -0.45, 4.0), 'parent': root, 'rough': 0.42, 'metal': 0.65})
    # big gear on facade
    gear = E('Gear', parent=root, loc=(1.05, 0.98, 1.08))
    T(0.44, 0.11, '#c9973f', {'parent': gear, 'rough': 0.42, 'metal': 0.65})
    for i in range(8):
        a = i / 8 * pi * 2
        B(0.16, 0.16, 0.14, '#c9973f', {'loc': (cos(a) * 0.52, sin(a) * 0.52, 0), 'parent': gear, 'rough': 0.42, 'metal': 0.65, 'bevel': 0.03})
    C(0.14, 0.14, 0.2, '#8a6527', {'rx': pi / 2, 'parent': gear, 'rough': 0.45, 'metal': 0.55})
    # crane
    crane = E('Crane', parent=root, loc=(-1.75, -1.0, 0))
    C(0.1, 0.14, 3.1, '#5a4a3a', {'loc': (0, 0, 1.55), 'parent': crane, 'rough': 0.7, 'metal': 0.3})
    B(2.4, 0.15, 0.17, '#5a4a3a', {'loc': (1.0, 0, 3.05), 'parent': crane, 'rough': 0.7, 'metal': 0.3, 'bevel': 0.04})
    C(0.02, 0.02, 1.25, '#3a3028', {'loc': (2.0, 0, 2.42), 'parent': crane, 'rough': 0.7})
    S(0.15, M('brass', BRASS, rough=0.45, metal=0.6), {'loc': (2.0, 0, 1.76), 'parent': crane})
    B(0.9, 0.16, 0.16, '#5a4a3a', {'loc': (0.55, 0, 2.9), 'rz': 0.3, 'parent': crane, 'rough': 0.7, 'metal': 0.3})
    # pipes + crates + barrels
    C(0.1, 0.1, 1.3, '#b9853f', {'loc': (1.55, 0.3, 1.3), 'rx': pi / 2, 'parent': root, 'rough': 0.45, 'metal': 0.6})
    C(0.1, 0.1, 0.9, '#b9853f', {'loc': (1.55, 0.9, 1.55), 'parent': root, 'rough': 0.45, 'metal': 0.6})
    for x, z, s, ry in [(-1.75, 1.35, 0.72, 0.2), (-1.15, 1.55, 0.56, -0.3), (1.75, 1.35, 0.62, 0.4)]:
        B(0.8 * s, 0.8 * s, 0.8 * s, '#a8783f', {'loc': (x, 0.4 * s, z), 'ry': ry, 'parent': root, 'rough': 0.9, 'bevel': 0.06})
        B(0.86 * s, 0.1 * s, 0.86 * s, '#7a5230', {'loc': (x, 0.72 * s, z), 'ry': ry, 'parent': root, 'rough': 0.88})
    for x, z in [(1.95, 0.75), (-2.0, 0.75)]:
        C(0.32, 0.32, 0.78, '#7a5a3a', {'loc': (x, 0.39, z), 'parent': root, 'rough': 0.85})
        C(0.34, 0.34, 0.08, '#c9973f', {'loc': (x, 0.6, z), 'parent': root, 'rough': 0.45, 'metal': 0.6})
    # sign + banners
    B(0.9, 0.4, 0.12, '#3a2e24', {'loc': (0.25, 1.86, 1.12), 'parent': root, 'rough': 0.85, 'bevel': 0.04})
    B(0.7, 0.14, 0.14, '#e8b34f', {'loc': (0.25, 1.86, 1.2), 'parent': root, 'rough': 0.4, 'metal': 0.55})
    banner(root, (-2.1, 0.45, 0), '#c94a3a', 2.9, 0.72, 1, 0.25)
    banner(root, (2.15, 0.4, 0), '#3f8a8a', 2.6, 0.64, 1, -0.25)
    return root


def build_enemy_steam():
    root = new_root('base-enemy-4')
    # iron foundry hall
    B(3.1, 2.2, 2.0, '#5a4a44', {'loc': (0, 0, 1.1), 'parent': root, 'rough': 0.88, 'bevel': 0.08})
    B(3.4, 0.3, 2.2, '#3a3430', {'loc': (0, 0, 2.3), 'parent': root, 'rough': 0.82, 'bevel': 0.06})
    for i in range(5):
        B(0.42, 0.16, 0.08, '#8a6a3a', {'loc': (-1.2 + i * 0.6, 1.55, 1.02), 'parent': root, 'rough': 0.8})
    # furnace arch + glow
    C(0.82, 0.9, 0.3, '#2a1a14', {'loc': (0, 0.6, 0.98), 'rx': 1.57, 'parent': root, 'rough': 0.95})
    T(0.86, 0.1, '#c9973f', {'loc': (0, 0.78, 0.98), 'rx': 1.57, 'parent': root, 'rough': 0.45, 'metal': 0.6})
    S(0.5, {'loc': (0, 0.55, 0.86), 'parent': root, 'material': M('furnace', '#ff8a3a', rough=0.3, emit='#ff5a1a', emit_strength=2.6)})
    for i in range(3):
        B(0.16, 0.16, 0.16, '#ff6a2a', {'loc': (-0.5 + i * 0.5, 1.1, 1.04), 'parent': root, 'rough': 0.4, 'emit': '#ff4a1a', 'emit_strength': 1.6})
    # smokestacks
    for x, z, h in [(-1.1, -0.45, 3.4), (0.85, -0.5, 4.0)]:
        C(0.28, 0.4, h, '#4a403c', {'loc': (x, z, 1.1 + h / 2), 'parent': root, 'rough': 0.85})
        C(0.4, 0.44, 0.24, '#2f2a28', {'loc': (x, z, 1.1 + h + 0.1), 'parent': root, 'rough': 0.8})
        T(0.36, 0.06, '#c9973f', {'loc': (x, z, 1.1 + h * 0.55), 'parent': root, 'rough': 0.45, 'metal': 0.65})
        S(0.2, {'loc': (x, z, 1.1 + h + 0.2), 'parent': root, 'material': M('furnace', '#ff6a2a', rough=0.3, emit='#ff4a1a', emit_strength=2.8)})
    # tanks + pipes
    for x, z in [(1.7, 0.2), (2.1, -0.65)]:
        C(0.46, 0.5, 1.6, '#6a5a50', {'loc': (x, z, 0.8), 'parent': root, 'rough': 0.7, 'metal': 0.35})
        S(0.46, M('tank', '#7a6a5e', rough=0.7, metal=0.35), {'loc': (x, z, 1.6), 'scale': (1, 0.5, 1), 'parent': root})
        T(0.46, 0.06, '#c9973f', {'loc': (x, z, 1.1), 'parent': root, 'rough': 0.45, 'metal': 0.65})
    C(0.1, 0.1, 1.6, '#b9853f', {'loc': (1.2, 0.85, 1.7), 'rz': 1.57, 'parent': root, 'rough': 0.45, 'metal': 0.6})
    C(0.1, 0.1, 1.1, '#b9853f', {'loc': (1.75, 0.85, 1.35), 'rx': 1.57, 'parent': root, 'rough': 0.45, 'metal': 0.6})
    # big gear
    gear = E('Gear', parent=root, loc=(-1.4, 1.2, 0.95))
    T(0.48, 0.12, '#c9973f', {'parent': gear, 'rough': 0.42, 'metal': 0.65})
    for i in range(8):
        a = i / 8 * pi * 2
        B(0.18, 0.18, 0.15, '#c9973f', {'loc': (cos(a) * 0.56, sin(a) * 0.56, 0), 'parent': gear, 'rough': 0.42, 'metal': 0.65, 'bevel': 0.03})
    C(0.15, 0.15, 0.22, '#8a6527', {'rx': pi / 2, 'parent': gear, 'rough': 0.45, 'metal': 0.55})
    # banners + lamps
    banner(root, (-2.05, 0.5, 0), '#c94a3a', 3.1, 0.8, -1, -0.2)
    banner(root, (2.3, 0.4, 0), '#3a3a3a', 2.8, 0.7, 1, 0.2)
    for x, z in [(-2.05, 1.35), (2.3, 1.25)]:
        C(0.09, 0.13, 0.9, '#4a443c', {'loc': (x, z, 0.45), 'parent': root, 'rough': 0.8})
        S(0.17, {'loc': (x, z, 0.98), 'parent': root, 'material': M('warm', '#ffcf7a', rough=0.35, emit='#ffb347', emit_strength=2.1)})
    return root


def build_ally_space():
    root = new_root('base-ally-5')
    # landing pad
    C(1.65, 1.75, 0.18, '#3f5a6a', {'loc': (0, 0, 0.09), 'parent': root, 'rough': 0.55, 'metal': 0.4})
    T(1.42, 0.07, {'loc': (0, 0, 0.2), 'rx': pi / 2, 'parent': root, 'material': M('cyan', CYAN, rough=0.28, emit=CYAN, emit_strength=2.0)})
    T(1.1, 0.04, '#7fe3e0', {'loc': (0, 0, 0.21), 'rx': pi / 2, 'parent': root, 'rough': 0.3, 'metal': 0.4})
    # dome
    C(0.95, 1.05, 1.0, '#dfe8ec', {'loc': (-0.35, -0.35, 0.68), 'parent': root, 'rough': 0.38, 'metal': 0.25})
    S(0.95, M('white', '#e8eef2', rough=0.32, metal=0.2), {'loc': (-0.35, -0.35, 1.18), 'scale': (1, 0.74, 1), 'parent': root})
    T(0.7, 0.07, '#3f9e9a', {'loc': (-0.35, -0.35, 1.16), 'rx': pi / 2, 'parent': root, 'rough': 0.35, 'metal': 0.5})
    S(0.16, {'loc': (-0.35, -0.35, 1.9), 'parent': root, 'material': M('cyan', CYAN, rough=0.25, emit=CYAN, emit_strength=2.6)})
    # tower + antenna + beacon
    C(0.16, 0.22, 1.8, '#cfd8dc', {'loc': (0.85, -0.75, 1.0), 'parent': root, 'rough': 0.35, 'metal': 0.4})
    C(0.28, 0.32, 0.16, '#7fe3e0', {'loc': (0.85, -0.75, 1.92), 'parent': root, 'rough': 0.3, 'metal': 0.4})
    S(0.2, {'loc': (0.85, -0.75, 2.12), 'parent': root, 'material': M('cyan', CYAN, rough=0.25, emit=CYAN, emit_strength=2.8)})
    C(0.05, 0.05, 1.2, '#b9c2c8', {'loc': (0.85, -0.75, 2.75), 'parent': root, 'rough': 0.3, 'metal': 0.7})
    S(0.1, {'loc': (0.85, -0.75, 3.38), 'parent': root, 'material': M('orange', '#ff9a5a', rough=0.25, emit='#ff8a3a', emit_strength=3.0)})
    # solar panels
    for s in (-1, 1):
        B(1.15, 0.07, 0.72, '#2f4a8a', {'loc': (s * 1.25, 0.35, 0.72), 'rx': 0.5, 'rz': s * 0.2, 'parent': root, 'rough': 0.25, 'metal': 0.5})
        C(0.05, 0.06, 0.9, '#b9c2c8', {'loc': (s * 1.25, 0.35, 0.45), 'parent': root, 'rough': 0.35, 'metal': 0.6})
    # crates + pipes
    for x, z, s, ry in [(-1.75, 1.1, 0.6, 0.3), (-1.2, 1.35, 0.48, -0.2), (1.8, 1.2, 0.55, 0.5)]:
        B(0.8 * s, 0.7 * s, 0.8 * s, '#5a6a7a', {'loc': (x, 0.35 * s, z), 'ry': ry, 'parent': root, 'rough': 0.5, 'metal': 0.3, 'bevel': 0.06})
        B(0.84 * s, 0.1 * s, 0.84 * s, '#7fe3e0', {'loc': (x, 0.66 * s, z), 'ry': ry, 'parent': root, 'rough': 0.35, 'emit': '#7fe3e0', 'emit_strength': 0.8})
    C(0.12, 0.12, 1.6, '#b9c2c8', {'loc': (1.45, -0.25, 0.45), 'rz': 1.57, 'parent': root, 'rough': 0.35, 'metal': 0.6})
    C(0.12, 0.12, 0.9, '#b9c2c8', {'loc': (2.2, -0.25, 0.85), 'parent': root, 'rough': 0.35, 'metal': 0.6})
    # crystals
    for x, z, c, s in [(-2.1, 0.65, '#7fe3e0', 0.9), (-1.95, 1.5, '#b98cf0', 0.7), (2.2, 0.6, '#7fe3e0', 0.8)]:
        for i in range(3):
            K(0.14 * s, (0.7 + i * 0.25) * s, c, {'loc': (x + (i - 1) * 0.16 * s, z + (i % 2) * 0.1, 0.32 * s), 'rot': ((i - 1) * 0.2, 0, (i - 1) * 0.35), 'parent': root, 'rough': 0.25, 'emit': c, 'emit_strength': 1.2})
    return root


def build_enemy_space():
    root = new_root('base-enemy-5')
    # hive cluster
    hive_mats = [M('hive', '#4a2a72', rough=0.55), M('hive', '#5f3a8a', rough=0.5), M('hive', '#3a225a', rough=0.6)]
    for i in range(11):
        a = i / 11 * pi * 2
        r = 0.62 + (i % 3) * 0.2
        S(r, hive_mats[i % 3], {'loc': (cos(a) * (0.85 + (i % 2) * 0.55), sin(a) * 0.75 - 0.15, 0.55 + (i % 4) * 0.45), 'scale': (1.0, 1.15, 0.95), 'parent': root})
    S(1.25, M('hive', '#3a225a', rough=0.55), {'loc': (0.05, -0.2, 1.35), 'scale': (1.0, 1.12, 0.95), 'parent': root})
    # glowing pods
    for x, y, z, c in [(0.55, 1.7, 0.8, '#d070ff'), (-0.7, 1.1, 0.95, '#b6ff6a'), (1.0, 0.85, 0.7, '#ff8ad8'), (-0.15, 2.5, 0.5, '#d070ff'), (0.2, 0.65, 1.25, '#b6ff6a')]:
        S(0.24, {'loc': (x, z, y), 'scale': (1, 1.25, 1), 'parent': root, 'material': M('pod', c, rough=0.25, emit=c, emit_strength=2.4)})
        T(0.28, 0.05, '#7a4bb0', {'loc': (x, z, y), 'rx': pi / 2, 'parent': root, 'rough': 0.5})
    # tendrils
    for x, z, h, ang in [(-1.15, 0.55, 2.3, 0.5), (1.35, -0.25, 2.0, -0.4), (0.25, 1.1, 1.6, 0.15), (-0.4, 1.35, 1.3, -0.1)]:
        K(0.24, h, '#4a2a72', {'loc': (x, z, h / 2), 'rx': 0.25 * cos(ang), 'rz': ang, 'parent': root, 'rough': 0.6})
    # crystals + spikes
    for x, z, c, s in [(1.95, 0.8, '#b98cf0', 1.15), (2.15, -0.75, '#d070ff', 0.95), (0.7, 1.55, '#b6ff6a', 0.8), (-1.5, 1.2, '#d070ff', 0.9), (-2.0, 0.3, '#b98cf0', 0.75)]:
        for i in range(3):
            K(0.17 * s, (0.8 + i * 0.3) * s, c, {'loc': (x + (i - 1) * 0.2 * s, z + (i % 2) * 0.12, 0.42 * s), 'rot': ((i - 1) * 0.22, 0, (i - 1) * 0.4), 'parent': root, 'rough': 0.25, 'emit': c, 'emit_strength': 1.3})
    # dark rocks
    for x, z, s in [(-2.1, 1.3, 0.5), (2.35, 1.35, 0.45), (1.9, -1.4, 0.55), (-1.9, -1.3, 0.5)]:
        U.ico('Rock', M('rock', '#3a3052', rough=0.95), (x, z, 0.28 * s + 0.1), radius=0.6 * s, parent=root)
    # spikes / ribs
    for i in range(5):
        K(0.1, 0.7, '#6a4a8a', {'loc': (-1.0 + i * 0.5, 0.45, 2.65 + (i % 2) * 0.25), 'rot': (-0.3, 0, (i - 2) * 0.2), 'parent': root, 'rough': 0.55})
    return root


BUILDERS = {
    'base-ally-1': build_ally_stone,
    'base-enemy-1': build_enemy_stone,
    'base-ally-2': build_ally_bronze,
    'base-enemy-2': build_enemy_bronze,
    'base-ally-3': build_ally_feudal,
    'base-enemy-3': build_enemy_feudal,
    'base-ally-4': build_ally_steam,
    'base-enemy-4': build_enemy_steam,
    'base-ally-5': build_ally_space,
    'base-enemy-5': build_enemy_space,
}


# ---------- merge (vertex colours, 2–6 meshes) ----------

def _vcol_material(name, rough, metal, coat=0.14):
    return U._vcol_material(name, rough, metal, coat)


def merge_base(root):
    clay = _vcol_material('clay', 0.78, 0.0, 0.16)
    gloss = _vcol_material('gloss', 0.2, 0.0, 0.42)
    metal = _vcol_material('metal', 0.4, 0.58, 0.2)
    glow_cache = {}
    groups = {}
    for obj in list(root.children_recursive):
        if obj.type != 'MESH' or not obj.data.materials:
            continue
        src = obj.data.materials[0]
        bsdf = src.node_tree.nodes.get('Principled BSDF') if src.use_nodes else None
        if bsdf is None:
            continue
        base = U._lin_to_tuple(bsdf.inputs['Base Color'].default_value)
        rough = float(bsdf.inputs['Roughness'].default_value)
        metalness = float(bsdf.inputs['Metallic'].default_value)
        st = bsdf.inputs.get('Emission Strength')
        emit_strength = float(st.default_value) if st is not None else 0.0
        ec = bsdf.inputs.get('Emission Color') or bsdf.inputs.get('Emission')
        emit = U._lin_to_tuple(ec.default_value) if ec is not None else base
        if emit_strength > 0.6:
            key_color = tuple(round(c, 3) for c in emit)
            if key_color not in glow_cache:
                glow_cache[key_color] = U._glow_material(key_color, min(3.0, 1.2 + emit_strength * 0.6))
            target_mat = glow_cache[key_color]
            group_key = ('glow', key_color)
        else:
            if metalness > 0.35:
                cls, target_mat = 'metal', metal
            elif rough < 0.34:
                cls, target_mat = 'gloss', gloss
            else:
                cls, target_mat = 'clay', clay
            group_key = (cls, None)
            mesh = obj.data
            attr = mesh.color_attributes.get('Col')
            if attr is None:
                attr = mesh.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
            for item in attr.data:
                item.color = (base[0], base[1], base[2], 1.0)
            try:
                mesh.color_attributes.active_color = attr
                mesh.color_attributes.render_color_index = list(mesh.color_attributes).index(attr)
            except Exception:
                pass
        obj.data.materials.clear()
        obj.data.materials.append(target_mat)
        groups.setdefault(group_key, []).append(obj)
    for (cls, _color), objs in groups.items():
        if not objs:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        target = objs[0]
        bpy.context.view_layer.objects.active = target
        if len(objs) > 1:
            bpy.ops.object.join()
        target.name = 'Base_' + cls
        target.parent = root
    return root


def setup_preview():
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 720
    scene.render.resolution_y = 540
    scene.render.image_settings.file_format = 'PNG'
    try:
        scene.eevee.taa_render_samples = 32
    except Exception:
        pass
    world = bpy.data.worlds.new('World')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.12, 0.14, 0.13, 1)
        bg.inputs['Strength'].default_value = 0.65
    bpy.ops.object.camera_add(location=(-5.8, 11.8, 6.0))
    cam = bpy.context.active_object
    cam.location = Vector((-5.8, 11.8, 6.0))
    d = Vector((0, 0, 1.5)) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 42
    scene.camera = cam

    def area(name, loc, energy, color, size=6.0):
        bpy.ops.object.light_add(type='AREA', location=loc)
        l = bpy.context.active_object
        l.name = name
        l.data.energy = energy
        l.data.color = color
        l.data.size = size
        d = Vector((0, 0, 1.6)) - Vector(loc)
        l.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return l
    area('Key', (4.6, -6.0, 7.0), 1500, (1.0, 0.94, 0.82), 7)
    area('Fill', (-6.0, -4.6, 3.6), 650, (0.72, 0.86, 1.0), 7)
    area('Rim', (-2.0, 6.0, 5.0), 1100, (1.0, 0.76, 0.5), 6)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -0.02))
    p = bpy.context.active_object
    p.data.materials.append(U.mat('floor', '#3a4036', rough=0.95))


def export_glb(root, name):
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for child in root.children_recursive:
        child.select_set(True)
    bpy.context.view_layer.objects.active = root
    path = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials='EXPORT',
        export_normals=True,
        export_texcoords=False,
        export_vertex_color='ACTIVE',
        export_all_vertex_colors=False,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    return path


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    preview = '--preview' in argv
    names = [a for a in argv if not a.startswith('--')]
    if not names or '--all' in argv:
        names = list(BUILDERS.keys())
    for name in names:
        root = BUILDERS[name]()
        merge_base(root)
        path = export_glb(root, name)
        print(f'[primal-bases] exported {name}.glb {os.path.getsize(path)/1024:.1f} KB', flush=True)
        if preview:
            setup_preview()
            bpy.context.scene.render.filepath = os.path.join(PREVIEW, f'{name}.png')
            bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
