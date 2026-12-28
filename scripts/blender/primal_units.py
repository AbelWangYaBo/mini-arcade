"""Blender 5.3 generator for the 原始超进化 3D battlefield characters.

Builds low-poly clay/vinyl-toy style characters as real 3D meshes (not renders),
exports one GLB per character into public/assets/primal3d/units/, and optionally
renders a preview PNG into .artifacts/v2210-primal-3d/preview/.

Run:
  /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/primal_units.py -- [names...] [--preview] [--all]
"""
import bpy
import math
import os
import sys
from math import radians, sin, cos, pi
from mathutils import Vector, Euler

ROOT = '/Volumes/APFS_2/abel/ov-go/mini-arcade'
OUT = os.path.join(ROOT, 'public', 'assets', 'primal3d', 'units')
PREVIEW = os.path.join(ROOT, '.artifacts', 'v2210-primal-3d', 'preview')
os.makedirs(OUT, exist_ok=True)
os.makedirs(PREVIEW, exist_ok=True)

# ---------- materials ----------

_MATS = {}


def lin(hex_color):
    value = hex_color.lstrip('#')
    rgb = [int(value[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]


def mat(name, color, rough=0.72, metal=0.0, emit=None, emit_strength=0.0, coat=0.18):
    key = (name, color, rough, metal, emit, emit_strength, coat)
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*lin(color), 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    coat_input = bsdf.inputs.get('Coat Weight')
    if coat_input is not None:
        coat_input.default_value = coat
    if emit:
        e = lin(emit)
        color_input = bsdf.inputs.get('Emission Color') or bsdf.inputs.get('Emission')
        if color_input is not None:
            color_input.default_value = (*e, 1)
        strength_input = bsdf.inputs.get('Emission Strength')
        if strength_input is not None:
            strength_input.default_value = emit_strength
    _MATS[key] = m
    return m


# ---------- primitive helpers ----------

def _finish(obj, material, name, parent, loc, rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, bevel=0.0):
    obj.name = name
    obj.location = Vector(loc)
    obj.rotation_euler = Euler((radians(rot[0]), radians(rot[1]), radians(rot[2])), 'XYZ')
    obj.scale = Vector(scale)
    if material is not None:
        obj.data.materials.append(material)
    if bevel > 0:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if parent is not None:
        obj.parent = parent
    return obj


def sphere(name, material, loc, radius=0.3, scale=(1, 1, 1), rot=(0, 0, 0), parent=None, segments=24, rings=16, bevel=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=(0, 0, 0))
    obj = bpy.context.active_object
    return _finish(obj, material, name, parent, loc, rot, scale, smooth=True, bevel=bevel)


def ico(name, material, loc, radius=0.3, scale=(1, 1, 1), rot=(0, 0, 0), parent=None, subdiv=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=(0, 0, 0))
    obj = bpy.context.active_object
    return _finish(obj, material, name, parent, loc, rot, scale, smooth=True)


def box(name, material, loc, size=(0.4, 0.3, 0.4), rot=(0, 0, 0), parent=None, bevel=0.06, smooth=True):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
    obj = bpy.context.active_object
    return _finish(obj, material, name, parent, loc, rot, size, smooth=smooth, bevel=bevel)


def cyl(name, material, loc, radius=0.12, depth=0.5, rot=(0, 0, 0), scale=(1, 1, 1), parent=None, vertices=20, bevel=0.02):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=(0, 0, 0))
    obj = bpy.context.active_object
    return _finish(obj, material, name, parent, loc, rot, scale, smooth=True, bevel=bevel)


def cone(name, material, loc, radius1=0.2, radius2=0.0, depth=0.5, rot=(0, 0, 0), scale=(1, 1, 1), parent=None, vertices=20, bevel=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=(0, 0, 0))
    obj = bpy.context.active_object
    return _finish(obj, material, name, parent, loc, rot, scale, smooth=True, bevel=bevel)


def torus(name, material, loc, major=0.2, minor=0.05, rot=(0, 0, 0), scale=(1, 1, 1), parent=None, seg=24, rings=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=seg, minor_segments=rings, location=(0, 0, 0))
    obj = bpy.context.active_object
    return _finish(obj, material, name, parent, loc, rot, scale, smooth=True)


def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.empty_display_size = 0.1
    e.location = Vector(loc)
    if parent is not None:
        e.parent = parent
    return e


# ---------- palette ----------

SKIN = '#f0b98a'
SKIN_DARK = '#d99a6c'
INK = '#2a211a'
WHITE = '#fff8ec'
BROWN = '#8a5a35'
BROWN_DARK = '#5e3c22'
BONE = '#f2e6c8'
STONE = '#9aa0a0'
STONE_DARK = '#6f7777'
GOLD = '#e8b34f'
GOLD_DARK = '#b9822b'
ORANGE = '#e07a3e'
ORANGE_DARK = '#b45527'
RED = '#c94a3a'
RED_DARK = '#8f2e24'
GREEN = '#6fa04a'
GREEN_DARK = '#486b32'
TEAL = '#3f9e9a'
CYAN = '#7fe3e0'
BLUE = '#3f6ea8'
PURPLE = '#7a4bb0'
PURPLE_DARK = '#4a2a72'
PURPLE_LIGHT = '#b98cf0'
PINK = '#e88aa8'
IRON = '#8a9299'
IRON_DARK = '#4d555c'
BRASS = '#c9973f'
BRASS_DARK = '#8d6527'
COPPER = '#b96f3e'
WOOD = '#9a6a3c'
WOOD_DARK = '#6b4526'
LEATHER = '#7a5230'
LEATHER_DARK = '#4f3520'


# ---------- face / shared body ----------

def add_face(root, skin, eye_color=INK, brow_color=None, smile=True, y_front=-0.38, z=1.52, spacing=0.155, eye_r=0.1, mouth=True):
    """Big friendly chibi face on the -Y (front) side."""
    for side in (-1, 1):
        # soft cheek
        sphere(f'Cheek{side}', mat('cheek', '#f29a86', rough=0.85), (side * 0.27, y_front + 0.02, z - 0.16), radius=0.085, scale=(1.0, 0.45, 0.7), parent=root)
        sphere(f'Eye{side}', mat('eye', eye_color, rough=0.16, coat=0.55), (side * spacing, y_front - 0.03, z), radius=eye_r, scale=(0.86, 0.52, 1.05), parent=root)
        sphere(f'EyeShine{side}', mat('shine', WHITE, rough=0.08), (side * spacing - 0.03, y_front - 0.085, z + 0.038), radius=eye_r * 0.36, scale=(1, 0.45, 1), parent=root)
        sphere(f'EyeShine2{side}', mat('shine', WHITE, rough=0.08), (side * spacing + 0.032, y_front - 0.082, z - 0.035), radius=eye_r * 0.17, scale=(1, 0.45, 1), parent=root)
        if brow_color:
            box(f'Brow{side}', mat('brow', brow_color, rough=0.85), (side * spacing, y_front - 0.035, z + 0.15), size=(0.18, 0.055, 0.05), rot=(0, 0, -side * 10), parent=root, bevel=0.022)
    sphere('Nose', mat('skin', skin, rough=0.75), (0, y_front - 0.08, z - 0.09), radius=0.055, scale=(1, 0.8, 0.8), parent=root)
    if mouth:
        if smile:
            # small open smile with a hint of tongue
            sphere('Mouth', mat('mouth', '#6a2f26', rough=0.7), (0, y_front - 0.065, z - 0.22), radius=0.105, scale=(1.15, 0.36, 0.62), parent=root)
            sphere('Tongue', mat('tongue', '#e27a6a', rough=0.75), (0, y_front - 0.09, z - 0.255), radius=0.06, scale=(1.0, 0.3, 0.5), parent=root)
        else:
            box('Mouth', mat('mouth', '#6a2f26', rough=0.7), (0, y_front - 0.07, z - 0.22), size=(0.18, 0.05, 0.055), parent=root, bevel=0.022)


def add_limbs(root, skin, top='#f0b98a', leg_color=None, boot_color=LEATHER_DARK, arm_color=None, hand_color=None, scale=1.0, pose='idle'):
    arm_color = arm_color or skin
    hand_color = hand_color or skin
    leg_color = leg_color or '#6b4a2f'
    # legs + boots
    for side in (-1, 1):
        cyl(f'Leg{side}', mat('leg', leg_color, rough=0.8), (side * 0.2 * scale, 0.02, 0.34 * scale), radius=0.12 * scale, depth=0.36 * scale, parent=root)
        sphere(f'Boot{side}', mat('boot', boot_color, rough=0.65), (side * 0.2 * scale, -0.06 * scale, 0.13 * scale), radius=0.15 * scale, scale=(1.0, 1.35, 0.72), parent=root)
    # arms: angled out from shoulders
    for side in (-1, 1):
        ang = 26 if side == 1 else -26
        cyl(f'Arm{side}', mat('arm', arm_color, rough=0.75), (side * 0.48 * scale, -0.02, 1.02 * scale), radius=0.105 * scale, depth=0.46 * scale, rot=(0, ang, 0), parent=root)
        sphere(f'Hand{side}', mat('hand', hand_color, rough=0.72), (side * 0.64 * scale, -0.04, 0.82 * scale), radius=0.13 * scale, parent=root)


def torso(root, color, loc=(0, 0, 0.82), scale=(0.52, 0.4, 0.46), material=None, name='Body'):
    return sphere(name, material or mat('torso', color, rough=0.78), loc, radius=1.0, scale=scale, parent=root)


def head(root, skin, loc=(0, 0, 1.5), radius=0.42, scale=(1.0, 0.96, 0.98), name='Head'):
    return sphere(name, mat('skin', skin, rough=0.75), loc, radius=radius, scale=scale, parent=root)


# ---------- weapons ----------

def weapon_club(root, hand=(0.64, -0.12, 0.82), mat_wood=WOOD, mat_stone=STONE):
    g = empty('Weapon', parent=root, loc=hand)
    cyl('ClubHandle', mat('wood', mat_wood, rough=0.8), (0.05, -0.02, 0.34), radius=0.06, depth=0.85, rot=(0, 12, 0), parent=g)
    sphere('ClubHead', mat('stone', mat_stone, rough=0.85), (0.14, -0.02, 0.86), radius=0.25, scale=(1.0, 0.95, 1.12), parent=g)
    for i, (zz, ang) in enumerate(((0.72, 0), (0.86, 60), (0.98, -40))):
        sphere(f'ClubStud{i}', mat('stone', '#6f7777', rough=0.9), (0.14 + 0.16 * cos(radians(ang)), -0.02 + 0.15 * sin(radians(ang)), zz), radius=0.075, parent=g)
    for i, zz in enumerate((0.52, 0.64)):
        cyl(f'ClubBand{i}', mat('rope', '#d9b27a', rough=0.9), (0.075 + i * 0.012, -0.02, zz), radius=0.078, depth=0.055, rot=(0, 12, 0), parent=g)
    return g


def weapon_sling(root, hand=(0.64, -0.12, 0.82)):
    g = empty('Weapon', parent=root, loc=hand)
    cyl('SlingStick', mat('wood', WOOD, rough=0.8), (0.1, -0.05, 0.32), radius=0.045, depth=0.62, rot=(0, 24, 0), parent=g)
    torus('SlingLoop', mat('rope', '#d9b27a', rough=0.9), (0.22, -0.1, 0.58), major=0.16, minor=0.028, rot=(70, 20, 0), parent=g)
    sphere('SlingStone', mat('stone', STONE, rough=0.85), (0.3, -0.14, 0.62), radius=0.1, parent=g)
    return g


def weapon_spear(root, hand=(0.64, -0.12, 0.82)):
    g = empty('Weapon', parent=root, loc=hand)
    cyl('SpearShaft', mat('wood', WOOD_DARK, rough=0.8), (0.14, -0.06, 0.72), radius=0.045, depth=2.1, rot=(0, 8, 0), parent=g)
    cone('SpearTip', mat('bronze', BRASS, rough=0.45, metal=0.65), (0.28, -0.06, 1.78), radius1=0.12, radius2=0.0, depth=0.42, rot=(0, 8, 0), parent=g)
    sphere('SpearCollar', mat('bronze', BRASS, rough=0.45, metal=0.65), (0.255, -0.06, 1.55), radius=0.08, parent=g)
    # shield on the other arm
    cyl('Shield', mat('bronze', BRASS_DARK, rough=0.5, metal=0.55), (-0.68, -0.2, 0.86), radius=0.36, depth=0.09, rot=(90, 0, 0), scale=(1, 1, 0.85), parent=g)
    cyl('ShieldBoss', mat('bronze', BRASS, rough=0.4, metal=0.7), (-0.68, -0.27, 0.86), radius=0.14, depth=0.07, rot=(90, 0, 0), parent=g)
    return g


def weapon_bow(root, hand=(0.64, -0.12, 0.82)):
    g = empty('Weapon', parent=root, loc=hand)
    wood = mat('wood', '#a46a34', rough=0.75)
    cx, cz, r = 0.06, 0.5, 0.46
    pts = []
    for i in range(7):
        a = radians(-74 + i * (148 / 6))
        pts.append((cx + r * cos(a), -0.08, cz + r * sin(a)))
    for i in range(len(pts) - 1):
        (x1, y1, z1), (x2, y2, z2) = pts[i], pts[i + 1]
        mx, mz = (x1 + x2) / 2, (z1 + z2) / 2
        dx, dz = x2 - x1, z2 - z1
        length = math.sqrt(dx * dx + dz * dz)
        ang = math.degrees(math.atan2(dx, dz))
        cyl(f'BowSeg{i}', wood, (mx, -0.08, mz), radius=0.045, depth=length + 0.03, rot=(0, ang, 0), parent=g)
    top, bot = pts[-1], pts[0]
    cyl('BowString', mat('string', '#f2e6c8', rough=0.9), ((top[0] + bot[0]) / 2, -0.06, (top[2] + bot[2]) / 2), radius=0.012, depth=abs(top[2] - bot[2]), parent=g)
    cyl('BowGrip', mat('leather', LEATHER_DARK, rough=0.85), (cx + r, -0.08, cz), radius=0.062, depth=0.26, parent=g)
    cyl('Arrow', wood, (0.4, -0.16, cz), radius=0.025, depth=0.92, rot=(0, 90, 0), parent=g)
    cone('ArrowTip', mat('iron', IRON, rough=0.35, metal=0.7), (0.9, -0.16, cz), radius1=0.07, radius2=0.0, depth=0.18, rot=(0, 90, 0), parent=g)
    return g


def weapon_axe(root, hand=(0.64, -0.12, 0.82)):
    g = empty('Weapon', parent=root, loc=hand)
    cyl('AxeHandle', mat('wood', WOOD_DARK, rough=0.8), (0.12, -0.06, 0.58), radius=0.06, depth=1.5, rot=(0, 10, 0), parent=g)
    # big double blade
    box('AxeBlade', mat('iron', '#b9c2c8', rough=0.32, metal=0.8), (0.36, -0.06, 1.08), size=(0.56, 0.12, 0.62), rot=(0, 10, 0), parent=g, bevel=0.1)
    cone('AxeEdge', mat('iron', '#dfe6ea', rough=0.25, metal=0.85), (0.66, -0.06, 1.08), radius1=0.34, radius2=0.0, depth=0.34, rot=(0, 90, 0), parent=g)
    box('AxeBack', mat('iron', '#8a9299', rough=0.4, metal=0.7), (0.06, -0.06, 1.08), size=(0.24, 0.1, 0.4), rot=(0, 10, 0), parent=g, bevel=0.06)
    return g


def weapon_halberd(root, hand=(0.64, -0.12, 0.82)):
    g = empty('Weapon', parent=root, loc=hand)
    cyl('HalberdShaft', mat('wood', '#5a2f22', rough=0.8), (0.14, -0.06, 0.8), radius=0.055, depth=2.2, rot=(0, 8, 0), parent=g)
    cone('HalberdTip', mat('gold', GOLD, rough=0.35, metal=0.75), (0.3, -0.06, 2.0), radius1=0.15, radius2=0.0, depth=0.5, rot=(0, 8, 0), parent=g)
    box('HalberdBlade', mat('gold', GOLD, rough=0.35, metal=0.75), (0.5, -0.06, 1.62), size=(0.52, 0.1, 0.46), rot=(0, 8, 0), parent=g, bevel=0.09)
    cone('HalberdEdge', mat('gold', '#ffe2a0', rough=0.3, metal=0.8), (0.82, -0.06, 1.62), radius1=0.26, radius2=0.0, depth=0.26, rot=(0, 90, 0), parent=g)
    # dragon crest
    sphere('DragonHead', mat('dragon', RED_DARK, rough=0.55), (0.12, -0.1, 1.44), radius=0.17, scale=(1.2, 1, 1), parent=g)
    for s in (-1, 1):
        cone(f'DragonHorn{s}', mat('gold', GOLD, rough=0.35, metal=0.7), (0.12 + s * 0.1, -0.16, 1.62), radius1=0.05, radius2=0.0, depth=0.26, rot=(20 * s, 0, 0), parent=g)
    return g


def weapon_rifle(root, hand=(0.64, -0.12, 0.82), metal=IRON, wood=WOOD, glow=None):
    g = empty('Weapon', parent=root, loc=hand)
    box('RifleStock', mat('wood', wood, rough=0.75), (0.06, -0.18, 0.84), size=(0.34, 0.16, 0.2), rot=(0, 8, 0), parent=g, bevel=0.05)
    cyl('RifleBarrel', mat('iron', metal, rough=0.35, metal=0.75), (0.46, -0.2, 0.94), radius=0.06, depth=0.95, rot=(0, 78, 0), parent=g)
    cyl('RifleScope', mat('brass', BRASS_DARK, rough=0.4, metal=0.65), (0.28, -0.2, 1.06), radius=0.055, depth=0.34, rot=(0, 78, 0), parent=g)
    box('RifleGrip', mat('wood', wood, rough=0.75), (0.12, -0.2, 0.72), size=(0.16, 0.14, 0.28), rot=(0, 8, 0), parent=g, bevel=0.04)
    if glow:
        sphere('RifleGlow', mat('glow', glow, rough=0.2, emit=glow, emit_strength=3.0), (0.82, -0.2, 0.98), radius=0.075, parent=g)
    return g


def weapon_cannon(root, hand=(0.64, -0.12, 0.82)):
    g = empty('Weapon', parent=root, loc=hand)
    # barrel points right/forward
    cyl('CannonBarrel', mat('brass', BRASS, rough=0.42, metal=0.65), (0.44, -0.3, 0.72), radius=0.22, depth=1.15, rot=(0, 72, 0), parent=g)
    torus('CannonMuzzle', mat('brass', BRASS_DARK, rough=0.4, metal=0.7), (0.92, -0.3, 0.9), major=0.23, minor=0.06, rot=(0, 72, 0), parent=g)
    cyl('CannonBreech', mat('brass', BRASS_DARK, rough=0.42, metal=0.65), (0.02, -0.3, 0.5), radius=0.26, depth=0.36, rot=(0, 72, 0), parent=g)
    for s in (-1, 1):
        cyl(f'CannonWheel{s}', mat('wood', WOOD_DARK, rough=0.75), (0.14, -0.3 + s * 0.3, 0.4), radius=0.32, depth=0.12, rot=(90, 0, 0), parent=g)
        cyl(f'CannonHub{s}', mat('brass', BRASS, rough=0.4, metal=0.7), (0.14, -0.3 + s * 0.36, 0.4), radius=0.1, depth=0.08, rot=(90, 0, 0), parent=g)
    sphere('CannonMuzzleGlow', mat('glow', '#ffd27a', rough=0.2, emit='#ffb347', emit_strength=2.0), (0.98, -0.3, 0.92), radius=0.13, parent=g)
    return g


def weapon_blaster(root, hand=(0.64, -0.12, 0.82), glow=CYAN, metal=IRON_DARK):
    g = empty('Weapon', parent=root, loc=hand)
    box('BlasterBody', mat('metal', metal, rough=0.35, metal=0.7), (0.28, -0.18, 0.86), size=(0.62, 0.2, 0.24), rot=(0, 6, 0), parent=g, bevel=0.06)
    cyl('BlasterBarrel', mat('metal', '#b9c2c8', rough=0.3, metal=0.8), (0.64, -0.18, 0.92), radius=0.075, depth=0.52, rot=(0, 84, 0), parent=g)
    torus('BlasterCoil', mat('glow', glow, rough=0.25, emit=glow, emit_strength=2.4), (0.5, -0.18, 0.92), major=0.12, minor=0.035, rot=(0, 84, 0), parent=g)
    box('BlasterGrip', mat('metal', metal, rough=0.5, metal=0.4), (0.18, -0.18, 0.68), size=(0.16, 0.16, 0.3), rot=(0, 12, 0), parent=g, bevel=0.05)
    sphere('BlasterTip', mat('glow', glow, rough=0.2, emit=glow, emit_strength=3.2), (0.92, -0.18, 0.94), radius=0.085, parent=g)
    return g


def weapon_space_rifle(root, hand=(0.64, -0.12, 0.82)):
    g = empty('Weapon', parent=root, loc=hand)
    box('SpaceRifleBody', mat('white', '#e8eef2', rough=0.35, metal=0.25), (0.3, -0.18, 0.86), size=(0.74, 0.22, 0.28), rot=(0, 6, 0), parent=g, bevel=0.08)
    cyl('SpaceRifleBarrel', mat('metal', '#8a9299', rough=0.3, metal=0.8), (0.74, -0.18, 0.94), radius=0.07, depth=0.56, rot=(0, 84, 0), parent=g)
    box('SpaceRifleCell', mat('glow', CYAN, rough=0.25, emit=CYAN, emit_strength=2.6), (0.24, -0.3, 0.98), size=(0.28, 0.1, 0.12), parent=g, bevel=0.04)
    box('SpaceRifleGrip', mat('metal', IRON_DARK, rough=0.5, metal=0.4), (0.2, -0.18, 0.68), size=(0.16, 0.16, 0.3), rot=(0, 12, 0), parent=g, bevel=0.05)
    sphere('SpaceRifleTip', mat('glow', CYAN, rough=0.2, emit=CYAN, emit_strength=3.4), (1.02, -0.18, 0.95), radius=0.085, parent=g)
    return g


# ---------- character builders ----------

def new_root(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()
    root = empty('Root')
    return root


def build_caveman():
    root = new_root('caveman')
    skin = SKIN
    add_limbs(root, skin, leg_color='#7a5230')
    torso(root, '#c97a3a', scale=(0.52, 0.42, 0.48))
    # fur pelt
    sphere('Pelt', mat('pelt', '#8a5a35', rough=0.95), (0, -0.12, 0.86), radius=0.44, scale=(1.0, 0.72, 0.85), parent=root)
    box('Loincloth', mat('cloth', '#d9b27a', rough=0.9), (0, -0.2, 0.5), size=(0.5, 0.22, 0.34), parent=root, bevel=0.06)
    head(root, skin)
    # messy hair
    sphere('Hair', mat('hair', '#6b3f24', rough=0.9), (0, 0.1, 1.78), radius=0.43, scale=(1.04, 1.0, 0.68), parent=root)
    for i, (x, z, r, ang) in enumerate([(-0.34, 1.88, 0.17, -44), (-0.08, 1.98, 0.19, -16), (0.2, 1.96, 0.18, 22), (0.42, 1.82, 0.15, 48)]):
        cone(f'HairSpike{i}', mat('hair', '#6b3f24', rough=0.9), (x, 0.06, z), radius1=r, radius2=0.0, depth=0.34, rot=(0, ang, 0), parent=root)
    # headband
    torus('Headband', mat('cloth', '#d9b27a', rough=0.9), (0, 0.0, 1.72), major=0.4, minor=0.045, rot=(8, 0, 0), parent=root)
    add_face(root, skin, brow_color='#6b3f24', y_front=-0.37, z=1.5, mouth=True)
    # tooth necklace
    for i, x in enumerate((-0.18, 0.0, 0.18)):
        cone(f'Tooth{i}', mat('bone', BONE, rough=0.6), (x, -0.4, 1.06), radius1=0.04, radius2=0.0, depth=0.13, rot=(20, 0, 0), parent=root)
    weapon_club(root)
    return root


def build_slinger():
    root = new_root('slinger')
    skin = '#e8b07c'
    add_limbs(root, skin, leg_color='#6f5a3a', boot_color='#4f3520')
    torso(root, '#7fa055', scale=(0.48, 0.4, 0.45))
    box('Belt', mat('leather', LEATHER, rough=0.8), (0, -0.16, 0.62), size=(0.78, 0.28, 0.13), parent=root, bevel=0.04)
    sphere('Pouch', mat('leather', LEATHER_DARK, rough=0.85), (0.42, -0.24, 0.6), radius=0.15, scale=(0.9, 0.7, 1.0), parent=root)
    head(root, skin, loc=(0, 0, 1.46), radius=0.4)
    # messy black hair + green headband
    sphere('Hair', mat('hair', '#2f2a24', rough=0.9), (0, 0.06, 1.68), radius=0.42, scale=(1.04, 1.0, 0.74), parent=root)
    for i, (x, z, r, ang) in enumerate([(-0.34, 1.76, 0.15, -40), (-0.12, 1.86, 0.16, -20), (0.14, 1.86, 0.16, 18), (0.36, 1.76, 0.14, 40)]):
        cone(f'HairSpike{i}', mat('hair', '#2f2a24', rough=0.9), (x, 0.04, z), radius1=r, radius2=0.0, depth=0.28, rot=(0, ang, 0), parent=root)
    torus('Headband', mat('cloth', '#5f8a3e', rough=0.9), (0, 0.02, 1.63), major=0.39, minor=0.045, rot=(8, 0, 0), parent=root)
    add_face(root, skin, brow_color='#2f2a24', y_front=-0.34, z=1.47, mouth=True)
    weapon_sling(root)
    return root


def build_spearman():
    root = new_root('spearman')
    skin = '#e9b284'
    add_limbs(root, skin, leg_color='#5f5a48', boot_color='#4a3a26', arm_color='#b7a07a')
    torso(root, '#b9853f', scale=(0.5, 0.4, 0.47))
    # bronze chest plate
    sphere('ChestPlate', mat('bronze', BRASS, rough=0.45, metal=0.6), (0, -0.22, 0.9), radius=0.42, scale=(1.0, 0.6, 0.8), parent=root)
    box('Skirt', mat('cloth', '#7a3b2a', rough=0.85), (0, -0.1, 0.48), size=(0.62, 0.46, 0.34), parent=root, bevel=0.06)
    for i, x in enumerate((-0.22, 0.0, 0.22)):
        box(f'SkirtPlate{i}', mat('bronze', BRASS_DARK, rough=0.45, metal=0.6), (x, -0.34, 0.5), size=(0.18, 0.07, 0.3), parent=root, bevel=0.03)
    head(root, skin, loc=(0, 0, 1.48), radius=0.39)
    # bronze helmet with crest
    sphere('Helmet', mat('bronze', BRASS, rough=0.42, metal=0.65), (0, 0.08, 1.66), radius=0.42, scale=(1.02, 1.0, 0.8), parent=root)
    box('HelmetBrim', mat('bronze', BRASS_DARK, rough=0.42, metal=0.65), (0, -0.24, 1.68), size=(0.72, 0.3, 0.1), parent=root, bevel=0.04)
    for s in (-1, 1):
        sphere(f'Cheek{s}', mat('bronze', BRASS_DARK, rough=0.42, metal=0.65), (s * 0.34, -0.2, 1.46), radius=0.15, scale=(0.7, 0.9, 1.1), parent=root)
    cone('Crest', mat('cloth', '#c94a3a', rough=0.85), (0, 0.02, 2.02), radius1=0.14, radius2=0.02, depth=0.4, rot=(-12, 0, 0), parent=root)
    add_face(root, skin, brow_color='#5a3a22', y_front=-0.34, z=1.46, mouth=True)
    weapon_spear(root)
    return root


def build_archer():
    root = new_root('archer')
    skin = '#eeb98c'
    add_limbs(root, skin, leg_color='#5f6a45', boot_color='#4a3a26', arm_color='#6f8a4e')
    torso(root, '#5f7f45', scale=(0.46, 0.38, 0.44))
    # leather vest + quiver
    sphere('Vest', mat('leather', '#7a5230', rough=0.85), (0, -0.16, 0.86), radius=0.4, scale=(1.0, 0.68, 0.82), parent=root)
    cyl('Quiver', mat('leather', '#8a5a35', rough=0.85), (-0.34, 0.28, 0.98), radius=0.14, depth=0.56, rot=(0, -18, 0), parent=root)
    for i, x in enumerate((-0.42, -0.32, -0.24)):
        cyl(f'QuiverArrow{i}', mat('wood', WOOD, rough=0.8), (x, 0.34, 1.32), radius=0.022, depth=0.36, rot=(0, -18, 0), parent=root)
        cone(f'QuiverFletch{i}', mat('cloth', '#e8d8b0', rough=0.9), (x - 0.02, 0.34, 1.48), radius1=0.06, radius2=0.0, depth=0.14, parent=root)
    head(root, skin, loc=(0, 0, 1.46), radius=0.39)
    # green hood
    sphere('Hood', mat('cloth', '#5f7f45', rough=0.9), (0, 0.08, 1.64), radius=0.44, scale=(1.02, 1.0, 0.85), parent=root)
    sphere('HoodBack', mat('cloth', '#4f6b3a', rough=0.9), (0, 0.28, 1.52), radius=0.36, scale=(1.0, 0.9, 0.9), parent=root)
    cone('HoodTip', mat('cloth', '#5f7f45', rough=0.9), (0, 0.34, 1.88), radius1=0.2, radius2=0.02, depth=0.38, rot=(-40, 0, 0), parent=root)
    add_face(root, skin, brow_color='#3a2a1c', y_front=-0.34, z=1.45, mouth=True)
    # headband + feather
    torus('Headband', mat('leather', LEATHER_DARK, rough=0.85), (0, 0.0, 1.6), major=0.4, minor=0.04, rot=(8, 0, 0), parent=root)
    cone('Feather', mat('cloth', '#e8d8b0', rough=0.9), (0.36, 0.1, 1.9), radius1=0.09, radius2=0.0, depth=0.36, rot=(0, 28, 0), parent=root)
    weapon_bow(root)
    return root


def build_axeman():
    root = new_root('axeman')
    skin = '#e6a878'
    add_limbs(root, skin, leg_color='#5a3a2a', boot_color='#3f2c1e', arm_color='#8a5a35')
    torso(root, '#8a3b2a', scale=(0.56, 0.44, 0.5))
    # fur mantle + big beard
    sphere('Mantle', mat('pelt', '#6b4a2f', rough=0.95), (0, 0.08, 1.1), radius=0.5, scale=(1.05, 0.85, 0.5), parent=root)
    box('Belt', mat('leather', LEATHER_DARK, rough=0.85), (0, -0.2, 0.62), size=(0.9, 0.3, 0.16), parent=root, bevel=0.05)
    sphere('Buckle', mat('bronze', BRASS, rough=0.4, metal=0.7), (0, -0.38, 0.62), radius=0.13, parent=root)
    head(root, skin, loc=(0, 0, 1.5), radius=0.42)
    # horned iron helmet
    sphere('Helmet', mat('iron', IRON, rough=0.4, metal=0.7), (0, 0.08, 1.68), radius=0.44, scale=(1.04, 1.0, 0.82), parent=root)
    box('HelmetNose', mat('iron', IRON_DARK, rough=0.4, metal=0.7), (0, -0.4, 1.58), size=(0.12, 0.14, 0.34), parent=root, bevel=0.04)
    for s in (-1, 1):
        cone(f'Horn{s}', mat('bone', '#efe3c6', rough=0.55), (s * 0.42, 0.02, 1.86), radius1=0.13, radius2=0.02, depth=0.46, rot=(0, s * 42, 0), parent=root)
    # big red beard
    sphere('Beard', mat('hair', '#b44a2a', rough=0.92), (0, -0.34, 1.22), radius=0.34, scale=(1.1, 0.72, 0.95), parent=root)
    for i, x in enumerate((-0.18, 0.0, 0.18)):
        cone(f'BeardTip{i}', mat('hair', '#b44a2a', rough=0.92), (x, -0.42, 1.0), radius1=0.1, radius2=0.0, depth=0.26, parent=root)
    add_face(root, skin, brow_color='#8a3a20', y_front=-0.36, z=1.54, mouth=False)
    # moustache
    for s in (-1, 1):
        sphere(f'Stache{s}', mat('hair', '#b44a2a', rough=0.92), (s * 0.13, -0.42, 1.35), radius=0.1, scale=(1.3, 0.6, 0.5), rot=(0, 0, s * 18), parent=root)
    weapon_axe(root)
    return root


def build_dragonknight():
    root = new_root('dragonknight')
    skin = '#e8b284'
    add_limbs(root, skin, leg_color='#5a2a22', boot_color='#3a1c16', arm_color='#8f2e24')
    torso(root, '#a83226', scale=(0.52, 0.42, 0.48))
    # scale armor
    for i in range(3):
        for j in (-1, 0, 1):
            sphere(f'Scale{i}{j}', mat('scale', '#d9a03c', rough=0.4, metal=0.6), (j * 0.22, -0.3, 0.98 - i * 0.17), radius=0.13, scale=(1.05, 0.6, 0.9), parent=root)
    box('Fauld', mat('cloth', '#6f2018', rough=0.85), (0, -0.08, 0.48), size=(0.64, 0.44, 0.34), parent=root, bevel=0.06)
    sphere('ShoulderL', mat('gold', GOLD, rough=0.38, metal=0.7), (-0.5, -0.02, 1.12), radius=0.24, scale=(1.1, 0.95, 0.8), parent=root)
    sphere('ShoulderR', mat('gold', GOLD, rough=0.38, metal=0.7), (0.5, -0.02, 1.12), radius=0.24, scale=(1.1, 0.95, 0.8), parent=root)
    for s in (-1, 1):
        cone(f'Spike{s}', mat('gold', '#ffe2a0', rough=0.35, metal=0.75), (s * 0.58, 0.02, 1.32), radius1=0.09, radius2=0.0, depth=0.3, rot=(0, s * 35, 0), parent=root)
    head(root, skin, loc=(0, 0, 1.5), radius=0.4)
    # dragon helm
    sphere('DragonHelm', mat('dragon', '#8f2e24', rough=0.5, metal=0.25), (0, 0.08, 1.68), radius=0.43, scale=(1.02, 1.0, 0.84), parent=root)
    sphere('DragonSnout', mat('dragon', '#a83226', rough=0.5, metal=0.25), (0, -0.44, 1.62), radius=0.24, scale=(1.15, 1.0, 0.72), parent=root)
    for s in (-1, 1):
        sphere(f'DragonEye{s}', mat('glow', '#ffd27a', rough=0.2, emit='#ffb347', emit_strength=2.2), (s * 0.17, -0.6, 1.7), radius=0.06, parent=root)
        cone(f'DragonHorn{s}', mat('gold', GOLD, rough=0.35, metal=0.75), (s * 0.34, 0.02, 1.96), radius1=0.09, radius2=0.01, depth=0.44, rot=(-10, s * 26, 0), parent=root)
        cone(f'DragonFin{s}', mat('gold', GOLD, rough=0.35, metal=0.75), (s * 0.46, 0.16, 1.62), radius1=0.12, radius2=0.0, depth=0.34, rot=(0, s * 70, 0), parent=root)
    # crest
    for i, (x, z) in enumerate([(-0.12, 2.0), (0, 2.08), (0.12, 2.0)]):
        cone(f'Crest{i}', mat('gold', GOLD, rough=0.35, metal=0.75), (x, 0.1, z), radius1=0.07, radius2=0.0, depth=0.28, rot=(-14, 0, 0), parent=root)
    add_face(root, skin, brow_color='#5a2a1c', y_front=-0.36, z=1.44, mouth=False)
    # face is mostly covered by snout; add jaw/grin
    box('Jaw', mat('dragon', '#8f2e24', rough=0.5), (0, -0.36, 1.3), size=(0.36, 0.22, 0.14), parent=root, bevel=0.05)
    weapon_halberd(root)
    return root


def build_rifleman():
    root = new_root('rifleman')
    skin = '#eab68a'
    add_limbs(root, skin, leg_color='#4f4a3a', boot_color='#2f2a22', arm_color='#8a6a3a')
    torso(root, '#6b6a3f', scale=(0.5, 0.4, 0.47))
    # leather apron + belt + backpack
    box('Apron', mat('leather', '#7a5230', rough=0.85), (0, -0.3, 0.78), size=(0.62, 0.16, 0.62), parent=root, bevel=0.06)
    box('Belt', mat('leather', LEATHER_DARK, rough=0.85), (0, -0.18, 0.58), size=(0.84, 0.34, 0.14), parent=root, bevel=0.04)
    sphere('Buckle', mat('brass', BRASS, rough=0.4, metal=0.7), (0, -0.38, 0.58), radius=0.11, parent=root)
    box('Backpack', mat('leather', '#6b4a2f', rough=0.85), (0, 0.36, 0.94), size=(0.5, 0.3, 0.54), parent=root, bevel=0.08)
    cyl('BackpackRoll', mat('cloth', '#a8875a', rough=0.9), (0, 0.46, 1.24), radius=0.12, depth=0.56, rot=(0, 0, 90), parent=root)
    head(root, skin, loc=(0, 0, 1.48), radius=0.39)
    # brass goggles + cap + beard
    sphere('Cap', mat('cloth', '#5a5a35', rough=0.9), (0, 0.06, 1.68), radius=0.42, scale=(1.02, 1.0, 0.72), parent=root)
    box('CapBrim', mat('cloth', '#4a4a2c', rough=0.9), (0, -0.38, 1.66), size=(0.6, 0.24, 0.08), parent=root, bevel=0.03)
    torus('GoggleStrap', mat('leather', LEATHER_DARK, rough=0.85), (0, 0.02, 1.62), major=0.4, minor=0.045, rot=(6, 0, 0), parent=root)
    for s in (-1, 1):
        torus(f'Goggle{s}', mat('brass', BRASS, rough=0.38, metal=0.75), (s * 0.17, -0.39, 1.62), major=0.13, minor=0.035, rot=(90, 0, 0), parent=root)
        cyl(f'GoggleGlass{s}', mat('glass', '#9fd6d2', rough=0.15, metal=0.2, emit='#7fe3e0', emit_strength=0.35), (s * 0.17, -0.41, 1.62), radius=0.105, depth=0.03, rot=(90, 0, 0), parent=root)
    sphere('Beard', mat('hair', '#7a4a2a', rough=0.92), (0, -0.34, 1.24), radius=0.26, scale=(1.05, 0.7, 0.85), parent=root)
    add_face(root, skin, brow_color='#5a3a20', y_front=-0.34, z=1.48, mouth=False)
    weapon_rifle(root, metal=IRON_DARK, wood=WOOD)
    return root


def build_cannoneer():
    root = new_root('cannoneer')
    skin = '#e8b07c'
    add_limbs(root, skin, leg_color='#4a4234', boot_color='#2f2a22', arm_color='#7a5a3a')
    torso(root, '#7a5a3a', scale=(0.56, 0.44, 0.5))
    # heavy leather + brass shoulder
    box('Apron', mat('leather', '#6b4a2f', rough=0.85), (0, -0.32, 0.78), size=(0.66, 0.16, 0.64), parent=root, bevel=0.06)
    for s in (-1, 1):
        sphere(f'Pauldron{s}', mat('brass', BRASS_DARK, rough=0.42, metal=0.65), (s * 0.52, -0.02, 1.14), radius=0.24, scale=(1.05, 0.95, 0.82), parent=root)
    head(root, skin, loc=(0, 0, 1.5), radius=0.41)
    # brass helmet + goggles + big moustache
    sphere('Helmet', mat('brass', BRASS, rough=0.4, metal=0.65), (0, 0.08, 1.68), radius=0.44, scale=(1.03, 1.0, 0.82), parent=root)
    box('HelmetBrim', mat('brass', BRASS_DARK, rough=0.4, metal=0.65), (0, -0.3, 1.64), size=(0.66, 0.26, 0.09), parent=root, bevel=0.04)
    for s in (-1, 1):
        torus(f'Goggle{s}', mat('brass', '#e8b34f', rough=0.35, metal=0.75), (s * 0.17, -0.4, 1.58), major=0.13, minor=0.035, rot=(90, 0, 0), parent=root)
        cyl(f'GoggleGlass{s}', mat('glass', '#ffd27a', rough=0.15, emit='#ffb347', emit_strength=0.4), (s * 0.17, -0.42, 1.58), radius=0.1, depth=0.03, rot=(90, 0, 0), parent=root)
    for s in (-1, 1):
        sphere(f'Stache{s}', mat('hair', '#6b4526', rough=0.92), (s * 0.17, -0.42, 1.32), radius=0.13, scale=(1.35, 0.62, 0.52), rot=(0, 0, s * 20), parent=root)
    add_face(root, skin, brow_color='#4f3520', y_front=-0.36, z=1.5, mouth=False)
    weapon_cannon(root)
    return root


def build_cyborg():
    root = new_root('cyborg')
    skin = '#e6b48a'
    add_limbs(root, skin, leg_color='#3f5a66', boot_color='#2a3a42', arm_color='#e6b48a')
    torso(root, '#3f7f8f', scale=(0.5, 0.4, 0.48))
    # armor chest + glowing core
    sphere('ChestArmor', mat('metal', '#5a8a96', rough=0.38, metal=0.55), (0, -0.22, 0.9), radius=0.43, scale=(1.0, 0.62, 0.82), parent=root)
    sphere('Core', mat('glow', CYAN, rough=0.2, emit=CYAN, emit_strength=3.0), (0, -0.4, 0.96), radius=0.13, parent=root)
    torus('CoreRing', mat('metal', '#d7e2e4', rough=0.3, metal=0.7), (0, -0.42, 0.96), major=0.17, minor=0.035, rot=(90, 0, 0), parent=root)
    box('Belt', mat('metal', '#2f4a52', rough=0.45, metal=0.5), (0, -0.18, 0.58), size=(0.82, 0.32, 0.14), parent=root, bevel=0.04)
    head(root, skin, loc=(0, 0, 1.5), radius=0.4)
    # half-robot head: helmet + visor + antenna
    sphere('Helm', mat('metal', '#4f7f8a', rough=0.38, metal=0.6), (0, 0.08, 1.68), radius=0.43, scale=(1.02, 1.0, 0.82), parent=root)
    box('Visor', mat('glow', CYAN, rough=0.18, emit=CYAN, emit_strength=2.6), (0.05, -0.39, 1.62), size=(0.48, 0.1, 0.16), rot=(0, 0, -4), parent=root, bevel=0.04)
    sphere('EarPod', mat('metal', '#2f4a52', rough=0.4, metal=0.6), (-0.4, 0.02, 1.56), radius=0.16, scale=(0.6, 0.9, 1.0), parent=root)
    cyl('Antenna', mat('metal', '#b9c2c8', rough=0.3, metal=0.8), (-0.3, 0.12, 2.0), radius=0.03, depth=0.42, rot=(0, -12, 0), parent=root)
    sphere('AntennaTip', mat('glow', '#ff9a5a', rough=0.2, emit='#ff8a3a', emit_strength=3.0), (-0.35, 0.12, 2.22), radius=0.07, parent=root)
    add_face(root, skin, brow_color='#2f4a52', y_front=-0.36, z=1.46, mouth=True)
    # robot arm: replace right arm with metal segments + claw
    cyl('MechArm', mat('metal', '#6f8f96', rough=0.35, metal=0.7), (0.52, -0.08, 1.02), radius=0.13, depth=0.5, rot=(0, 30, 0), parent=root)
    sphere('MechElbow', mat('metal', '#d7e2e4', rough=0.3, metal=0.75), (0.66, -0.1, 0.82), radius=0.14, parent=root)
    box('MechClaw', mat('metal', '#4f7f8a', rough=0.35, metal=0.65), (0.76, -0.16, 0.68), size=(0.26, 0.22, 0.2), parent=root, bevel=0.05)
    weapon_blaster(root, glow=CYAN)
    return root


def build_spacemarine():
    root = new_root('spacemarine')
    add_limbs(root, '#dfe8ec', leg_color='#dfe8ec', boot_color='#2f4a52', arm_color='#e8eef2')
    torso(root, '#e8eef2', scale=(0.56, 0.44, 0.5))
    # white/teal power armor
    sphere('ChestArmor', mat('armor', '#e8eef2', rough=0.32, metal=0.35), (0, -0.22, 0.92), radius=0.46, scale=(1.02, 0.64, 0.84), parent=root)
    box('ChestStripe', mat('glow', CYAN, rough=0.25, emit=CYAN, emit_strength=2.2), (0, -0.44, 0.98), size=(0.3, 0.08, 0.12), parent=root, bevel=0.03)
    box('Belt', mat('metal', '#2f4a52', rough=0.42, metal=0.5), (0, -0.18, 0.58), size=(0.88, 0.34, 0.15), parent=root, bevel=0.04)
    for s in (-1, 1):
        sphere(f'Pauldron{s}', mat('armor', '#e8eef2', rough=0.32, metal=0.35), (s * 0.56, -0.02, 1.14), radius=0.26, scale=(1.05, 0.95, 0.85), parent=root)
        box(f'PauldronStripe{s}', mat('glow', CYAN, rough=0.25, emit=CYAN, emit_strength=2.0), (s * 0.62, -0.1, 1.22), size=(0.2, 0.26, 0.07), rot=(0, 0, s * 18), parent=root, bevel=0.03)
    head(root, '#e8b284', loc=(0, 0, 1.5), radius=0.39)
    # full helmet with cyan visor
    sphere('Helm', mat('armor', '#e8eef2', rough=0.32, metal=0.35), (0, 0.06, 1.68), radius=0.44, scale=(1.03, 1.0, 0.9), parent=root)
    box('Visor', mat('glow', CYAN, rough=0.16, emit=CYAN, emit_strength=2.8), (0, -0.39, 1.62), size=(0.5, 0.12, 0.2), parent=root, bevel=0.06)
    box('HelmCrest', mat('metal', '#2f4a52', rough=0.4, metal=0.6), (0, 0.0, 1.98), size=(0.16, 0.46, 0.16), parent=root, bevel=0.05)
    for s in (-1, 1):
        box(f'HelmVent{s}', mat('metal', '#4f7f8a', rough=0.4, metal=0.6), (s * 0.24, -0.38, 1.46), size=(0.12, 0.12, 0.16), parent=root, bevel=0.03)
    # jetpack
    for s in (-1, 1):
        cyl(f'Jet{s}', mat('metal', '#4f7f8a', rough=0.35, metal=0.65), (s * 0.2, 0.4, 1.0), radius=0.12, depth=0.54, parent=root)
        cone(f'JetFlame{s}', mat('glow', '#7fe3e0', rough=0.2, emit=CYAN, emit_strength=2.6), (s * 0.2, 0.42, 0.66), radius1=0.1, radius2=0.02, depth=0.24, rot=(180, 0, 0), parent=root)
    weapon_space_rifle(root)
    return root


# ---------- enemies ----------

def build_sabertooth():
    root = new_root('sabertooth')
    fur = '#d9a04a'
    fur_dark = '#a86a2a'
    belly = '#f2d8a8'
    # body: elongated, facing +X in the 3D scene; build front at -Y? For enemies we build them facing front (+Z) too and mirror in Three.js? Beasts look better in profile. Build beast facing +X (Blender +X) so it faces right; Three.js rotate enemy yaw? If enemy faces left, rotate Y by π. Let's build facing +X.
    sphere('Body', mat('fur', fur, rough=0.88), (0, 0, 0.82), radius=0.52, scale=(1.55, 0.82, 0.82), parent=root)
    sphere('Chest', mat('fur', fur, rough=0.88), (0.42, 0, 0.9), radius=0.44, scale=(1.0, 0.9, 1.0), parent=root)
    sphere('Belly', mat('belly', belly, rough=0.9), (0.08, 0, 0.62), radius=0.44, scale=(1.35, 0.7, 0.5), parent=root)
    # head
    head = sphere('Head', mat('fur', fur, rough=0.88), (0.86, 0, 1.16), radius=0.42, scale=(1.05, 0.95, 0.95), parent=root)
    sphere('Muzzle', mat('belly', belly, rough=0.9), (1.16, 0, 1.04), radius=0.24, scale=(1.0, 0.9, 0.8), parent=root)
    sphere('Nose', mat('nose', '#3a2420', rough=0.45), (1.38, 0, 1.1), radius=0.09, parent=root)
    for s in (-1, 1):
        sphere(f'Ear{s}', mat('fur', fur, rough=0.88), (0.76, s * 0.26, 1.5), radius=0.16, scale=(0.7, 0.8, 1.2), rot=(0, s * 18, 0), parent=root)
        sphere(f'EarIn{s}', mat('belly', '#e8b98a', rough=0.9), (0.78, s * 0.28, 1.52), radius=0.1, scale=(0.5, 0.6, 1.0), parent=root)
        sphere(f'EyeSocket{s}', mat('fur', fur_dark, rough=0.9), (1.0, s * 0.25, 1.28), radius=0.14, scale=(0.7, 0.8, 1.0), parent=root)
        sphere(f'Eye{s}', mat('glow', '#ffd27a', rough=0.18, emit='#ffb347', emit_strength=1.4), (1.02, s * 0.25, 1.29), radius=0.1, parent=root)
        sphere(f'Pupil{s}', mat('eye', '#2a1a12', rough=0.2), (1.07, s * 0.25, 1.29), radius=0.05, parent=root)
        sphere(f'EyeShine{s}', mat('shine', WHITE, rough=0.1), (1.1, s * 0.22, 1.34), radius=0.028, parent=root)
        # sabertooth fangs
        cone(f'Fang{s}', mat('bone', '#fff4d8', rough=0.35), (1.2, s * 0.14, 0.86), radius1=0.075, radius2=0.005, depth=0.42, rot=(180, 0, 0), parent=root)
        # side stripes hugging the body
        for i in range(3):
            sphere(f'Stripe{s}{i}', mat('fur', fur_dark, rough=0.9), (-0.28 + i * 0.3, s * 0.4, 1.02), radius=0.2, scale=(0.28, 0.18, 0.9), parent=root)
        # fluffy cheek tufts
        for k in (-1, 1):
            cone(f'CheekTuft{s}{k}', mat('belly', belly, rough=0.9), (0.94, s * 0.3, 1.04), radius1=0.1, radius2=0.0, depth=0.26, rot=(0, 0, s * 100), parent=root)
    # back stripes
    for i in range(4):
        sphere(f'BackStripe{i}', mat('fur', fur_dark, rough=0.9), (-0.5 + i * 0.3, 0, 1.22 - abs(-0.5 + i * 0.3) * 0.12), radius=0.16, scale=(0.36, 0.85, 0.4), parent=root)
    # legs
    for x, z in ((0.42, 0.36), (-0.36, 0.36)):
        for s in (-1, 1):
            cyl(f'Leg{x}{s}', mat('fur', fur, rough=0.88), (x, s * 0.3, 0.36), radius=0.14, depth=0.62, parent=root)
            sphere(f'Paw{x}{s}', mat('belly', belly, rough=0.9), (x + 0.08, s * 0.32, 0.12), radius=0.2, scale=(1.25, 1.0, 0.65), parent=root)
    # tail
    for i in range(4):
        sphere(f'Tail{i}', mat('fur', fur, rough=0.88), (-0.78 - i * 0.18, 0, 1.02 + i * 0.1), radius=0.16 - i * 0.02, parent=root)
    sphere('TailTip', mat('fur', fur_dark, rough=0.88), (-1.46, 0, 1.42), radius=0.11, parent=root)
    return root


def build_dragon():
    root = new_root('dragon')
    scale_c = '#9a2f2a'
    scale_d = '#5f1c1a'
    belly = '#e8b56a'
    # wyvern-like dragon facing +X
    sphere('Body', mat('dragon', scale_c, rough=0.55), (0, 0, 1.12), radius=0.52, scale=(1.5, 0.85, 0.9), parent=root)
    sphere('Chest', mat('dragon', scale_c, rough=0.55), (0.42, 0, 1.22), radius=0.44, scale=(1.0, 0.9, 1.0), parent=root)
    sphere('Belly', mat('belly', belly, rough=0.8), (0.1, 0, 0.9), radius=0.44, scale=(1.35, 0.72, 0.55), parent=root)
    # neck + head
    for i, (x, z) in enumerate([(0.62, 1.42), (0.76, 1.62), (0.9, 1.82)]):
        sphere(f'Neck{i}', mat('dragon', scale_c, rough=0.55), (x, 0, z), radius=0.27 - i * 0.03, parent=root)
    sphere('Head', mat('dragon', scale_c, rough=0.55), (1.12, 0, 1.98), radius=0.32, scale=(1.15, 0.95, 0.9), parent=root)
    sphere('Snout', mat('dragon', scale_d, rough=0.55), (1.38, 0, 1.9), radius=0.2, scale=(1.2, 0.9, 0.72), parent=root)
    for s in (-1, 1):
        cone(f'Horn{s}', mat('bone', '#efe3c6', rough=0.5), (0.98, s * 0.18, 2.28), radius1=0.09, radius2=0.0, depth=0.44, rot=(-18, s * 22, 0), parent=root)
        sphere(f'Eye{s}', mat('glow', '#ffd27a', rough=0.2, emit='#ffb347', emit_strength=2.6), (1.18, s * 0.24, 2.06), radius=0.07, parent=root)
        cone(f'Fang{s}', mat('bone', '#fff4d8', rough=0.35), (1.44, s * 0.12, 1.78), radius1=0.055, radius2=0.0, depth=0.22, rot=(180, 0, 0), parent=root)
        # wings: three overlapping membranes fanning out, with leading-edge bones
        for j, (x, z, sc, rot_z) in enumerate([(0.36, 2.04, 0.62, -26), (0.04, 2.22, 0.72, -42), (-0.36, 2.2, 0.62, -58)]):
            sphere(f'WingMembrane{s}{j}', mat('wing', '#c9583a', rough=0.78), (x, s * (0.62 + j * 0.06), z), radius=0.5, scale=(sc * 1.05, 0.11, sc * 1.5), rot=(s * 32, 0, rot_z), parent=root)
            cone(f'WingTip{s}{j}', mat('wing', '#e07a4a', rough=0.78), (x - 0.34 + j * 0.04, s * (0.64 + j * 0.06), z + 0.3), radius1=0.2, radius2=0.02, depth=0.5, rot=(0, -30 - j * 10, s * 20), parent=root)
        for j, (x, z, ang) in enumerate([(0.46, 2.22, 38), (0.18, 2.46, 56), (-0.2, 2.56, 76)]):
            cyl(f'WingBone{s}{j}', mat('dragon', scale_d, rough=0.55), (x, s * 0.66, z), radius=0.045, depth=0.62, rot=(0, -ang, s * 30), parent=root)
    # legs
    for x in (0.36, -0.3):
        for s in (-1, 1):
            cyl(f'Leg{x}{s}', mat('dragon', scale_c, rough=0.55), (x, s * 0.34, 0.42), radius=0.15, depth=0.66, rot=(0, s * 8, 0), parent=root)
            sphere(f'Claw{x}{s}', mat('bone', '#efe3c6', rough=0.5), (x + 0.12, s * 0.38, 0.14), radius=0.2, scale=(1.3, 1.0, 0.62), parent=root)
            for k in (-1, 1):
                cone(f'Talon{x}{s}{k}', mat('bone', '#fff4d8', rough=0.4), (x + 0.28, s * 0.38 + k * 0.07, 0.08), radius1=0.045, radius2=0.0, depth=0.16, rot=(0, 90, 0), parent=root)
    # tail
    for i in range(6):
        sphere(f'Tail{i}', mat('dragon', scale_c, rough=0.55), (-0.68 - i * 0.2, 0, 0.98 - i * 0.02 + (i * i) * 0.018), radius=0.22 - i * 0.026, parent=root)
    cone('TailSpike', mat('bone', '#efe3c6', rough=0.5), (-1.92, 0, 1.48), radius1=0.13, radius2=0.0, depth=0.34, rot=(0, -64, 0), parent=root)
    for i in range(4):
        cone(f'Spine{i}', mat('bone', '#efe3c6', rough=0.5), (-0.5 + i * 0.34, 0, 1.58 - i * 0.02), radius1=0.1, radius2=0.0, depth=0.26, parent=root)
    return root


def build_brute():
    root = new_root('brute')
    skin = '#b9856a'
    add_limbs(root, skin, leg_color='#4a3a2f', boot_color='#2f2620', arm_color='#8a6a52', scale=1.1)
    torso(root, '#5a4a3a', scale=(0.68, 0.52, 0.56))
    # iron armor
    sphere('ChestArmor', mat('iron', '#5f666c', rough=0.45, metal=0.55), (0, -0.28, 0.98), radius=0.55, scale=(1.02, 0.62, 0.82), parent=root)
    for i in range(4):
        box(f'Rivet{i}', mat('iron', '#b9c2c8', rough=0.35, metal=0.8), (-0.33 + (i % 2) * 0.66, -0.52, 0.86 + (i // 2) * 0.28), size=(0.09, 0.07, 0.09), parent=root, bevel=0.02)
    box('Belt', mat('leather', LEATHER_DARK, rough=0.85), (0, -0.24, 0.6), size=(1.05, 0.42, 0.18), parent=root, bevel=0.05)
    for s in (-1, 1):
        sphere(f'Pauldron{s}', mat('iron', IRON_DARK, rough=0.42, metal=0.6), (s * 0.66, -0.02, 1.24), radius=0.28, scale=(1.1, 1.0, 0.85), parent=root)
        cone(f'PauldronSpike{s}', mat('iron', '#b9c2c8', rough=0.35, metal=0.8), (s * 0.76, 0.02, 1.46), radius1=0.1, radius2=0.0, depth=0.3, rot=(0, s * 35, 0), parent=root)
    head(root, skin, loc=(0, 0, 1.62), radius=0.46)
    # iron mask
    sphere('Mask', mat('iron', '#6f7777', rough=0.42, metal=0.6), (0, -0.2, 1.6), radius=0.42, scale=(1.0, 0.62, 0.86), parent=root)
    box('MaskNose', mat('iron', IRON_DARK, rough=0.42, metal=0.6), (0, -0.46, 1.56), size=(0.14, 0.16, 0.32), parent=root, bevel=0.04)
    for s in (-1, 1):
        sphere(f'EyeGlow{s}', mat('glow', '#ff8a3a', rough=0.2, emit='#ff6a2a', emit_strength=3.0), (s * 0.17, -0.5, 1.68), radius=0.065, parent=root)
        cone(f'Horn{s}', mat('bone', '#efe3c6', rough=0.55), (s * 0.42, 0.04, 1.98), radius1=0.12, radius2=0.01, depth=0.4, rot=(0, s * 38, 0), parent=root)
        cone(f'Tusk{s}', mat('bone', '#fff4d8', rough=0.45), (s * 0.2, -0.48, 1.36), radius1=0.06, radius2=0.0, depth=0.22, rot=(180, 0, 0), parent=root)
    # big spiked club in right hand
    g = empty('Weapon', parent=root, loc=(0.8, -0.16, 0.94))
    cyl('BruteClub', mat('wood', '#5e3c22', rough=0.85), (0.1, -0.04, 0.62), radius=0.09, depth=1.5, rot=(0, 14, 0), parent=g)
    sphere('BruteClubHead', mat('iron', '#5f666c', rough=0.45, metal=0.55), (0.26, -0.04, 1.38), radius=0.34, scale=(1.0, 0.95, 1.15), parent=g)
    for i in range(6):
        a = i * 60
        cone(f'ClubSpike{i}', mat('iron', '#b9c2c8', rough=0.35, metal=0.8), (0.26 + cos(radians(a)) * 0.3, -0.04 + sin(radians(a)) * 0.3, 1.38), radius1=0.07, radius2=0.0, depth=0.24, rot=(0, 90, 0), parent=g)
    return root


def build_mech():
    root = new_root('mech')
    iron = '#8a7a3a'
    iron_d = '#4f4522'
    brass = '#c9973f'
    # torso: big boiler
    sphere('Boiler', mat('iron', iron, rough=0.45, metal=0.55), (0, 0, 1.16), radius=0.62, scale=(1.0, 0.9, 1.05), parent=root)
    torus('BoilerBand', mat('brass', brass, rough=0.4, metal=0.7), (0, 0, 1.16), major=0.6, minor=0.06, rot=(90, 0, 0), parent=root)
    cyl('Smokestack', mat('iron', iron_d, rough=0.45, metal=0.55), (-0.1, 0.34, 1.92), radius=0.14, depth=0.62, rot=(-18, 0, 0), parent=root)
    torus('StackRing', mat('brass', brass, rough=0.4, metal=0.7), (-0.1, 0.42, 2.18), major=0.15, minor=0.04, rot=(72, 0, 0), parent=root)
    # head: dome + eye
    sphere('Dome', mat('iron', '#6f6230', rough=0.45, metal=0.55), (0.12, -0.08, 1.84), radius=0.34, scale=(1.0, 0.95, 0.86), parent=root)
    sphere('Eye', mat('glow', '#ff5a2a', rough=0.2, emit='#ff4a1a', emit_strength=3.4), (0.34, -0.3, 1.86), radius=0.11, parent=root)
    torus('EyeRing', mat('brass', brass, rough=0.35, metal=0.75), (0.34, -0.3, 1.86), major=0.15, minor=0.04, rot=(90, 0, 0), parent=root)
    # arms: one gear-hammer, one cannon
    g = empty('Weapon', parent=root, loc=(0.62, -0.08, 1.16))
    cyl('MechArm', mat('iron', iron_d, rough=0.45, metal=0.55), (0.34, 0, 0.04), radius=0.15, depth=0.7, rot=(0, 68, 0), parent=g)
    sphere('MechFist', mat('brass', brass, rough=0.42, metal=0.7), (0.76, 0, 0.1), radius=0.28, parent=g)
    torus('Gear', mat('brass', brass, rough=0.4, metal=0.72), (0.96, 0, 0.1), major=0.34, minor=0.09, rot=(0, 0, 0), parent=g, seg=10, rings=6)
    cyl('GearHub', mat('iron', iron_d, rough=0.45, metal=0.55), (0.96, 0, 0.1), radius=0.16, depth=0.2, rot=(0, 0, 90), parent=g)
    # left arm: cannon barrel
    cyl('MechCannon', mat('brass', brass, rough=0.42, metal=0.7), (-0.68, -0.18, 1.1), radius=0.2, depth=0.9, rot=(0, 70, 0), parent=root)
    torus('MechCannonMuzzle', mat('iron', iron_d, rough=0.42, metal=0.6), (-1.08, -0.18, 1.26), major=0.22, minor=0.055, rot=(0, 70, 0), parent=root)
    # legs
    for s in (-1, 1):
        box(f'Leg{s}', mat('iron', iron_d, rough=0.45, metal=0.55), (s * 0.3, 0, 0.42), size=(0.34, 0.42, 0.62), parent=root, bevel=0.08)
        sphere(f'Foot{s}', mat('brass', brass, rough=0.42, metal=0.7), (s * 0.3, -0.08, 0.14), radius=0.26, scale=(1.1, 1.35, 0.62), parent=root)
        cyl(f'Knee{s}', mat('brass', brass, rough=0.4, metal=0.7), (s * 0.3, -0.24, 0.56), radius=0.13, depth=0.12, rot=(90, 0, 0), parent=root)
    # rivets
    for i in range(5):
        a = -60 + i * 30
        sphere(f'Rivet{i}', mat('brass', brass, rough=0.35, metal=0.8), (0.2 + cos(radians(a)) * 0.56, -0.5, 1.24 + sin(radians(a)) * 0.32), radius=0.055, parent=root)
    return root


def build_alien():
    root = new_root('alien')
    chitin = '#7a4bb0'
    chitin_d = '#4a2a72'
    glow = '#b6ff6a'
    # hunched insectoid facing +X
    sphere('Abdomen', mat('chitin', chitin_d, rough=0.5), (-0.44, 0, 1.06), radius=0.5, scale=(1.15, 0.95, 0.95), parent=root)
    sphere('Thorax', mat('chitin', chitin, rough=0.45), (0.18, 0, 1.18), radius=0.42, scale=(1.1, 0.95, 0.95), parent=root)
    sphere('Belly', mat('glow', '#7a9a5a', rough=0.55), (0.05, 0, 0.86), radius=0.36, scale=(1.25, 0.78, 0.6), parent=root)
    # head with big eyes/mandibles
    sphere('Head', mat('chitin', chitin, rough=0.45), (0.64, 0, 1.56), radius=0.38, scale=(1.05, 0.95, 0.95), parent=root)
    sphere('HeadCrest', mat('chitin', chitin_d, rough=0.5), (0.52, 0, 1.88), radius=0.24, scale=(1.0, 0.9, 0.9), parent=root)
    for s in (-1, 1):
        sphere(f'Eye{s}', mat('glow', glow, rough=0.2, emit='#9cff5a', emit_strength=3.0), (0.9, s * 0.19, 1.64), radius=0.11, parent=root)
        sphere(f'Pupil{s}', mat('eye', '#1a2412', rough=0.2), (0.98, s * 0.19, 1.66), radius=0.045, parent=root)
        cone(f'Mandible{s}', mat('chitin', chitin_d, rough=0.45), (1.0, s * 0.13, 1.36), radius1=0.07, radius2=0.0, depth=0.34, rot=(0, 0, s * 24), parent=root)
        cone(f'Antenna{s}', mat('chitin', chitin_d, rough=0.5), (0.56, s * 0.22, 2.0), radius1=0.04, radius2=0.0, depth=0.5, rot=(-28, s * 16, 0), parent=root)
        # scythe arms
        cyl(f'ArmUpper{s}', mat('chitin', chitin, rough=0.45), (0.52, s * 0.42, 1.34), radius=0.09, depth=0.5, rot=(s * 28, 28, 0), parent=root)
        sphere(f'ArmJoint{s}', mat('chitin', chitin_d, rough=0.45), (0.72, s * 0.52, 1.12), radius=0.11, parent=root)
        cone(f'Scythe{s}', mat('chitin', '#c8a0f0', rough=0.35), (0.96, s * 0.54, 0.94), radius1=0.1, radius2=0.0, depth=0.62, rot=(0, 96, s * 20), parent=root)
        # extra small arms
        for k in range(2):
            cyl(f'SmallArm{s}{k}', mat('chitin', chitin_d, rough=0.5), (0.34 - k * 0.14, s * 0.38, 1.02 - k * 0.1), radius=0.055, depth=0.36, rot=(s * 40, 40, 0), parent=root)
        # legs
        for k, x in enumerate((0.26, -0.14, -0.5)):
            cyl(f'Leg{s}{k}', mat('chitin', chitin_d, rough=0.5), (x, s * 0.4, 0.56), radius=0.09, depth=0.56, rot=(s * 22, 0, 0), parent=root)
            sphere(f'LegTip{s}{k}', mat('chitin', chitin, rough=0.45), (x + 0.1, s * 0.56, 0.22), radius=0.09, parent=root)
    # crystal spines on back
    for i, (x, z, h) in enumerate([(-0.36, 1.56, 0.42), (-0.62, 1.4, 0.36), (-0.16, 1.66, 0.34)]):
        cone(f'Crystal{i}', mat('crystal', PURPLE_LIGHT, rough=0.25, emit=PURPLE_LIGHT, emit_strength=0.7), (x, 0.08, z), radius1=0.11, radius2=0.0, depth=h, rot=(-18, 0, 0), parent=root)
    # tail stinger
    for i in range(4):
        sphere(f'Tail{i}', mat('chitin', chitin_d, rough=0.5), (-0.86 - i * 0.18, 0, 0.98 + i * 0.16), radius=0.16 - i * 0.02, parent=root)
    cone('Stinger', mat('crystal', PURPLE_LIGHT, rough=0.25, emit=PURPLE_LIGHT, emit_strength=0.8), (-1.46, 0, 1.72), radius1=0.09, radius2=0.0, depth=0.34, rot=(0, -50, 0), parent=root)
    return root


def build_tyrant():
    root = new_root('tyrant')
    dark = '#3a2a52'
    dark2 = '#241a36'
    purple = '#8a4be0'
    glow = '#e6a0ff'
    # huge mech boss with horned helm and energy hammer
    # legs
    for s in (-1, 1):
        box(f'Leg{s}', mat('armor', dark2, rough=0.42, metal=0.55), (s * 0.42, 0, 0.58), size=(0.48, 0.58, 0.95), parent=root, bevel=0.12)
        sphere(f'Foot{s}', mat('armor', dark, rough=0.42, metal=0.55), (s * 0.42, -0.1, 0.2), radius=0.38, scale=(1.1, 1.35, 0.68), parent=root)
        cyl(f'Knee{s}', mat('glow', purple, rough=0.3, metal=0.5, emit=purple, emit_strength=1.6), (s * 0.42, -0.32, 0.72), radius=0.18, depth=0.16, rot=(90, 0, 0), parent=root)
    # torso
    sphere('Torso', mat('armor', dark, rough=0.4, metal=0.55), (0, 0, 1.56), radius=0.82, scale=(1.08, 0.82, 0.98), parent=root)
    sphere('ChestCore', mat('glow', glow, rough=0.2, emit='#d070ff', emit_strength=3.2), (0, -0.62, 1.6), radius=0.22, parent=root)
    torus('ChestRing', mat('armor', '#b9a0e0', rough=0.3, metal=0.8), (0, -0.66, 1.6), major=0.28, minor=0.06, rot=(90, 0, 0), parent=root)
    for s in (-1, 1):
        sphere(f'Pauldron{s}', mat('armor', dark2, rough=0.4, metal=0.55), (s * 0.9, -0.02, 2.0), radius=0.42, scale=(1.05, 0.95, 0.82), parent=root)
        cone(f'PauldronHorn{s}', mat('armor', '#b9a0e0', rough=0.32, metal=0.8), (s * 1.06, 0.02, 2.32), radius1=0.16, radius2=0.0, depth=0.62, rot=(0, s * 34, 0), parent=root)
        cone(f'PauldronSpike{s}', mat('glow', purple, rough=0.25, emit=purple, emit_strength=1.8), (s * 0.98, -0.22, 2.08), radius1=0.09, radius2=0.0, depth=0.34, rot=(0, s * 56, 0), parent=root)
    # head: horned helm + visor
    sphere('Helm', mat('armor', dark2, rough=0.4, metal=0.55), (0, -0.06, 2.5), radius=0.46, scale=(1.04, 1.0, 0.95), parent=root)
    box('Visor', mat('glow', glow, rough=0.18, emit='#d070ff', emit_strength=3.0), (0, -0.46, 2.48), size=(0.56, 0.14, 0.18), rot=(0, 0, 0), parent=root, bevel=0.05)
    for s in (-1, 1):
        cone(f'HelmHorn{s}', mat('armor', '#b9a0e0', rough=0.32, metal=0.8), (s * 0.36, 0.02, 2.94), radius1=0.14, radius2=0.01, depth=0.66, rot=(-12, s * 28, 0), parent=root)
        box(f'HelmVent{s}', mat('armor', '#6a4a9a', rough=0.35, metal=0.7), (s * 0.26, -0.44, 2.28), size=(0.14, 0.12, 0.22), parent=root, bevel=0.04)
    # cape
    for i, x in enumerate((-0.5, -0.2, 0.2, 0.5)):
        box(f'Cape{i}', mat('cloth', '#4a1f5a', rough=0.85), (x, 0.52, 1.52 - abs(x) * 0.3), size=(0.42, 0.1, 1.5), rot=(8, 0, x * 10), parent=root, bevel=0.06)
    # left arm: energy hammer
    g = empty('Weapon', parent=root, loc=(-0.94, -0.12, 1.94))
    cyl('HammerShaft', mat('armor', dark2, rough=0.4, metal=0.6), (-0.26, 0, 0.34), radius=0.09, depth=1.8, rot=(0, -18, 0), parent=g)
    box('HammerHead', mat('armor', '#6a4a9a', rough=0.38, metal=0.6), (-0.5, 0, 1.24), size=(0.62, 0.42, 0.46), rot=(0, -18, 0), parent=g, bevel=0.12)
    for s in (-1, 1):
        sphere(f'HammerGlow{s}', mat('glow', glow, rough=0.2, emit='#d070ff', emit_strength=3.2), (-0.5 + s * 0.28, -0.2, 1.24), radius=0.13, parent=g)
        cone(f'HammerSpike{s}', mat('armor', '#b9a0e0', rough=0.32, metal=0.8), (-0.5 + s * 0.34, 0, 1.24), radius1=0.12, radius2=0.0, depth=0.3, rot=(0, s * 90, 0), parent=g)
    # right arm: energy claw
    cyl('ClawArm', mat('armor', dark2, rough=0.4, metal=0.6), (0.94, -0.12, 1.82), radius=0.16, depth=0.9, rot=(0, 62, 0), parent=root)
    sphere('ClawPalm', mat('armor', '#6a4a9a', rough=0.38, metal=0.6), (1.36, -0.16, 1.58), radius=0.28, parent=root)
    for s in (-1, 1):
        cone(f'Claw{s}', mat('glow', glow, rough=0.22, emit='#d070ff', emit_strength=2.6), (1.62, -0.16 + s * 0.2, 1.5), radius1=0.1, radius2=0.0, depth=0.5, rot=(0, 74, s * 16), parent=root)
    return root


BUILDERS = {
    'caveman': build_caveman,
    'slinger': build_slinger,
    'spearman': build_spearman,
    'archer': build_archer,
    'axeman': build_axeman,
    'dragonknight': build_dragonknight,
    'rifleman': build_rifleman,
    'cannoneer': build_cannoneer,
    'cyborg': build_cyborg,
    'spacemarine': build_spacemarine,
    'sabertooth': build_sabertooth,
    'dragon': build_dragon,
    'brute': build_brute,
    'mech': build_mech,
    'alien': build_alien,
    'tyrant': build_tyrant,
}


def setup_preview():
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.film_transparent = False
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
        bg.inputs['Color'].default_value = (0.13, 0.16, 0.15, 1)
        bg.inputs['Strength'].default_value = 0.6
    # camera 3/4 front
    bpy.ops.object.camera_add(location=(3.4, -6.4, 2.7))
    cam = bpy.context.active_object
    cam.rotation_euler = Euler((radians(77), 0, radians(28)), 'XYZ')
    cam.data.lens = 55
    scene.camera = cam
    # lights
    def area(name, loc, energy, color, size=4.0):
        bpy.ops.object.light_add(type='AREA', location=loc)
        l = bpy.context.active_object
        l.name = name
        l.data.energy = energy
        l.data.color = color
        l.data.size = size
        d = Vector((0, 0, 1.1)) - Vector(loc)
        l.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return l
    area('Key', (3.6, -4.6, 5.4), 900, (1.0, 0.94, 0.82), 5)
    area('Fill', (-4.6, -3.4, 2.8), 420, (0.72, 0.86, 1.0), 5)
    area('Rim', (-1.2, 4.4, 4.2), 780, (1.0, 0.76, 0.5), 4)
    # ground disc for shadow
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=2.2, depth=0.06, location=(0, 0, -0.04))
    g = bpy.context.active_object
    g.data.materials.append(mat('ground', '#3c4a3a', rough=0.9))
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -0.08))
    p = bpy.context.active_object
    p.data.materials.append(mat('floor', '#2c3630', rough=0.95))


# ---------- 合并导出：每个角色压到 2~6 个网格（顶点色 + 少量材质），显著降低 Three.js 绘制调用 ----------

def _lin_to_tuple(rgba):
    return (float(rgba[0]), float(rgba[1]), float(rgba[2]))


def _vcol_material(name, rough, metal, coat=0.14):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (1, 1, 1, 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    coat_input = bsdf.inputs.get('Coat Weight')
    if coat_input is not None:
        coat_input.default_value = coat
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    vc.location = (-320, 120)
    nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def _glow_material(color, strength=2.4):
    m = bpy.data.materials.new('glow_' + '_'.join(f'{c:.2f}' for c in color))
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = 0.3
    e = bsdf.inputs.get('Emission Color') or bsdf.inputs.get('Emission')
    if e is not None:
        e.default_value = (*color, 1)
    st = bsdf.inputs.get('Emission Strength')
    if st is not None:
        st.default_value = strength
    return m


def merge_for_export(root):
    """把角色网格按（是否武器 / 材质类别 / 发光色）合并成少数几个网格。

    颜色写进顶点色，材质只保留 clay / gloss / metal / glow 几类，
    既保留 3D 造型与材质层次，又让每个角色从 30+ 次 draw call 降到 2~6 次。
    """
    clay = _vcol_material('clay', 0.78, 0.0, 0.16)
    gloss = _vcol_material('gloss', 0.18, 0.0, 0.45)
    metal = _vcol_material('metal', 0.38, 0.62, 0.2)
    glow_cache = {}
    weapon_root = root.children[0] if root.children else None
    # find the Weapon empty (if any)
    for child in root.children:
        if child.type == 'EMPTY' and child.name.startswith('Weapon'):
            weapon_root = child
            break
    if weapon_root is not None and not weapon_root.name.startswith('Weapon'):
        weapon_root = None

    groups = {}
    for obj in list(root.children_recursive):
        if obj.type != 'MESH':
            continue
        if not obj.data.materials:
            continue
        src = obj.data.materials[0]
        bsdf = src.node_tree.nodes.get('Principled BSDF') if src.use_nodes else None
        if bsdf is None:
            continue
        base = _lin_to_tuple(bsdf.inputs['Base Color'].default_value)
        rough = float(bsdf.inputs['Roughness'].default_value)
        metalness = float(bsdf.inputs['Metallic'].default_value)
        st = bsdf.inputs.get('Emission Strength')
        emit_strength = float(st.default_value) if st is not None else 0.0
        ec = bsdf.inputs.get('Emission Color') or bsdf.inputs.get('Emission')
        emit = _lin_to_tuple(ec.default_value) if ec is not None else base
        is_weapon = False
        node = obj
        while node is not None and node is not root:
            if node is weapon_root:
                is_weapon = True
                break
            node = node.parent
        if emit_strength > 0.6:
            cls = 'glow'
            key_color = tuple(round(c, 3) for c in emit)
            if key_color not in glow_cache:
                glow_cache[key_color] = _glow_material(key_color, min(3.0, 1.2 + emit_strength * 0.6))
            target_mat = glow_cache[key_color]
            group_key = (is_weapon, 'glow', key_color)
        else:
            if metalness > 0.35:
                cls, target_mat = 'metal', metal
            elif rough < 0.32:
                cls, target_mat = 'gloss', gloss
            else:
                cls, target_mat = 'clay', clay
            group_key = (is_weapon, cls, None)
            # bake base color into vertex colors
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

    for (is_weapon, cls, _color), objs in groups.items():
        if not objs:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        target = objs[0]
        bpy.context.view_layer.objects.active = target
        if len(objs) > 1:
            bpy.ops.object.join()
        target.name = ('Weapon_' if is_weapon else 'Body_') + cls
        if is_weapon and weapon_root is not None:
            target.parent = weapon_root
        else:
            target.parent = root
    return root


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
        merge_for_export(root)
        path = export_glb(root, name)
        size = os.path.getsize(path)
        print(f'[primal-units] exported {name}.glb {size/1024:.1f} KB', flush=True)
        if preview:
            setup_preview()
            bpy.context.scene.render.filepath = os.path.join(PREVIEW, f'{name}.png')
            bpy.ops.render.render(write_still=True)
            print(f'[primal-units] preview {name}.png', flush=True)


if __name__ == '__main__':
    main()
