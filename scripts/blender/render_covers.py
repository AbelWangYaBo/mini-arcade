"""Blender 5.3 cover renderer for the three fifth-season games.

Run:
  /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/render_covers.py -- matchpark robot parking

Outputs 1536x1024 PNGs into .artifacts/blender-covers/.
The scenes intentionally follow the real rules:
  - matchpark: 6x6 board, single-cell arrow cars, 7 waiting slots, 4 colors.
  - robot: 7 columns x 6 rows, red player discs vs green bot discs.
  - parking: 6x6 board, 2-3 cell arrow cars, exit on the right.
"""
import bpy
import math
import os
import sys
from math import radians
from mathutils import Vector

ROOT = '/Volumes/APFS_2/abel/ov-go/mini-arcade'
OUT = os.path.join(ROOT, '.artifacts', 'blender-covers')
os.makedirs(OUT, exist_ok=True)

# ---------- color / material ----------

def _lin(hex_color):
    value = hex_color.lstrip('#')
    rgb = [int(value[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]


def material(name, hex_color, rough=0.6, metal=0.0, emit=None, emit_strength=0.0, coat=0.12):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    base = _lin(hex_color)
    bsdf.inputs['Base Color'].default_value = (*base, 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    coat_input = bsdf.inputs.get('Coat Weight')
    if coat_input is not None:
        coat_input.default_value = coat
    if emit:
        e = _lin(emit)
        color_input = bsdf.inputs.get('Emission Color') or bsdf.inputs.get('Emission')
        if color_input is not None:
            color_input.default_value = (*e, 1)
        strength_input = bsdf.inputs.get('Emission Strength')
        if strength_input is not None:
            strength_input.default_value = emit_strength
    return mat


PALETTE = {
    'cream': '#f4ecdb',
    'cream_dark': '#e7dcc5',
    'ink': '#26342d',
    'terracotta': '#d66e49',
    'terracotta_dark': '#b45132',
    'honey': '#e8b34f',
    'honey_dark': '#c48b2e',
    'mint': '#77b69b',
    'mint_dark': '#4e9177',
    'lavender': '#9b8bc7',
    'lavender_dark': '#7565a4',
    'teal': '#2d5a5d',
    'teal_deep': '#1b3c40',
    'teal_mid': '#376f70',
    'sage': '#486e5e',
    'asphalt': '#304744',
    'tile': '#3e5c54',
    'tile_alt': '#45655b',
    'glass': '#223b3f',
    'white': '#fbf6e9',
    'orange_glow': '#ffb45a',
}


def reset_scene(name, bg_hex, ground_hex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 1536
    scene.render.resolution_y = 1024
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.film_transparent = False
    scene.render.filepath = os.path.join(OUT, name + '.png')
    try:
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    try:
        scene.eevee.taa_render_samples = 64
    except Exception:
        pass
    world = bpy.data.worlds.new('World_' + name)
    world.use_nodes = True
    scene.world = world
    bg = world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (*_lin(bg_hex), 1)
    bg.inputs[1].default_value = 0.55

    # ground / tabletop
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -0.3))
    ground = bpy.context.object
    ground.name = 'Ground'
    ground.data.materials.append(material('Mat_Ground_' + name, ground_hex, rough=0.82, coat=0.02))
    return scene


def add_area(name, loc, energy, size, color_hex, target=(0, 0, 0.4)):
    bpy.ops.object.light_add(type='AREA', location=loc)
    light = bpy.context.object
    light.name = name
    light.data.energy = energy
    light.data.shape = 'DISK'
    light.data.size = size
    light.data.color = _lin(color_hex)
    direction = Vector(target) - light.location
    light.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return light


def add_camera(loc, target, ortho_scale):
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object
    cam.name = 'CoverCamera'
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ortho_scale
    cam.data.lens = 55
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam
    return cam


# ---------- primitive helpers ----------

def _finish(obj, mat, smooth=True):
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def rbox(name, size, loc, mat, rot=(0, 0, 0), bevel=0.06, segments=4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = 'ANGLE'
        mod.angle_limit = radians(50)
        mod.harden_normals = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return _finish(obj, mat, smooth=True)


def rcyl(name, radius, depth, loc, mat, rot=(0, 0, 0), bevel=0.03, segments=4):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    if bevel > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = 'ANGLE'
        mod.angle_limit = radians(40)
        mod.harden_normals = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return _finish(obj, mat, smooth=True)


def sphere(name, radius, loc, mat, scale=(1, 1, 1), segments=32, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(obj, mat, smooth=True)


def torus(name, major, minor, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=48, minor_segments=12, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    return _finish(obj, mat, smooth=True)


def flat_arrow(name, length, width, loc, rot_z, mat, thickness=0.035):
    """Flat arrow in XY, pointing +Y before rot_z."""
    head = length * 0.42
    half = width / 2
    shoulder = width * 0.72
    verts = [
        (-half, -length / 2, 0), (half, -length / 2, 0), (half, length / 2 - head, 0),
        (shoulder, length / 2 - head, 0), (0, length / 2, 0), (-shoulder, length / 2 - head, 0),
        (-half, length / 2 - head, 0),
    ]
    faces = [(0, 1, 2, 3, 4, 5, 6)]
    mesh = bpy.data.meshes.new(name + '_mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (0, 0, rot_z)
    sol = obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = thickness
    sol.offset = 0
    bev = obj.modifiers.new('Bevel', 'BEVEL')
    bev.width = 0.012
    bev.segments = 2
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=sol.name)
    bpy.ops.object.modifier_apply(modifier=bev.name)
    obj.data.materials.append(mat)
    return obj


def parent_empty(name, loc, rot_z=0.0):
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    empty.location = loc
    empty.rotation_euler = (0, 0, rot_z)
    return empty


def attach(obj, parent):
    obj.parent = parent
    return obj


def direction_angle(direction):
    # local +X is forward; right=0, up=90, left=180, down=-90
    return {'right': 0.0, 'up': math.pi / 2, 'left': math.pi, 'down': -math.pi / 2}[direction]


# ---------- car builders ----------

def car_parts(name, length, width, body_mat, roof_mat, arrow_mat, glass_mat, parent, wheel_mat, glow_mat, single_cell=False):
    """Build a top-down clay car in local +X-forward coordinates, parented to an Empty."""
    # wheels: cylinders with axis Y
    wheel_r = width * (0.17 if not single_cell else 0.15)
    wheel_w = width * 0.16
    for sx in (-length * 0.27, length * 0.27):
        for sy in (-width * 0.47, width * 0.47):
            wheel = rcyl(name + '_wheel', wheel_r, wheel_w, (sx, sy, 0.13), wheel_mat, rot=(radians(90), 0, 0), bevel=0.02)
            attach(wheel, parent)
    body = rbox(name + '_body', (length * 0.88, width, 0.18), (0, 0, 0.17), body_mat, bevel=width * 0.18, segments=5)
    attach(body, parent)
    # roof / cabin
    cabin = rbox(name + '_cabin', (length * 0.44, width * 0.72, 0.12), (0, 0, 0.285), roof_mat, bevel=width * 0.14, segments=4)
    attach(cabin, parent)
    # rear window strip
    rear = rbox(name + '_rear', (length * 0.1, width * 0.56, 0.025), (-length * 0.17, 0, 0.35), glass_mat, bevel=0.025, segments=2)
    attach(rear, parent)
    # front window strip
    front = rbox(name + '_front', (length * 0.1, width * 0.56, 0.025), (length * 0.17, 0, 0.35), glass_mat, bevel=0.025, segments=2)
    attach(front, parent)
    # roof arrow (arrow points +Y in local, rotate -90 to point +X)
    arrow = flat_arrow(
        name + '_arrow',
        length * (0.44 if not single_cell else 0.64),
        width * (0.32 if not single_cell else 0.38),
        (0, 0, 0.375),
        -math.pi / 2,
        arrow_mat,
        thickness=0.03,
    )
    attach(arrow, parent)
    # headlights
    for sy in (-width * 0.29, width * 0.29):
        light = sphere(name + '_headlight', width * 0.055, (length * 0.4, sy, 0.2), glow_mat, segments=16, rings=8)
        attach(light, parent)
    return parent


def make_parking_car(name, length_cells, width, body_mat, roof_mat, arrow_mat, glass_mat, wheel_mat, glow_mat, loc, direction, cell=0.92):
    parent = parent_empty(name, loc, direction_angle(direction))
    length = length_cells * cell * 0.86
    car_parts(name, length, width, body_mat, roof_mat, arrow_mat, glass_mat, parent, wheel_mat, glow_mat)
    return parent


def make_match_car(name, body_mat, roof_mat, arrow_mat, glass_mat, wheel_mat, glow_mat, loc, direction, cell=0.86):
    parent = parent_empty(name, loc, direction_angle(direction))
    car_parts(name, cell * 0.66, cell * 0.68, body_mat, roof_mat, arrow_mat, glass_mat, parent, wheel_mat, glow_mat, single_cell=True)
    return parent


# ---------- shared scene bits ----------

def common_lights(bg_hex, ground_hex, key_energy=1100, fill_energy=650, rim_energy=700):
    scene = reset_scene('tmp', bg_hex, ground_hex)
    add_area('Key', (-5.0, -6.5, 9.5), key_energy, 7.0, '#fff2db', (0, 0, 0.5))
    add_area('Fill', (6.5, -3.0, 6.0), fill_energy, 6.0, '#d7efff', (0, 0, 0.5))
    add_area('Rim', (1.0, 6.5, 8.0), rim_energy, 5.0, '#ffd8b0', (0, 0.6, 0.4))
    add_area('Top', (0.0, 0.0, 12.0), 300, 6.0, '#fff6e8', (0, 0, 0.5))
    return scene


# ---------- scene: matchpark ----------

def build_matchpark():
    scene = common_lights('#f2ead8', '#efe5d1', key_energy=1050, fill_energy=600, rim_energy=620)
    add_camera((5.2, -11.5, 13.0), (0.0, 0.55, 0.2), 10.6)

    m_cream = material('mp_cream', PALETTE['cream'])
    m_cream_dark = material('mp_cream_dark', PALETTE['cream_dark'])
    m_sage = material('mp_sage', PALETTE['sage'], rough=0.7)
    m_board = material('mp_board', '#2f5146', rough=0.72)
    m_tile = material('mp_tile', '#3c6052', rough=0.8)
    m_tile_alt = material('mp_tile_alt', '#41675a', rough=0.8)
    m_white = material('mp_white', PALETTE['white'], rough=0.45)
    m_glass = material('mp_glass', PALETTE['glass'], rough=0.25)
    m_black = material('mp_black', '#1b2421', rough=0.8)
    m_glow = material('mp_glow', '#ffe6a8', rough=0.3, emit='#ffcf78', emit_strength=1.5)
    m_spark = material('mp_spark', '#ffe7a8', rough=0.2, emit='#ffe2a0', emit_strength=2.2)
    m_slot = material('mp_slot', '#223f39', rough=0.55)
    m_slot_rim = material('mp_slot_rim', '#5d8873', rough=0.5)
    m_arrow = material('mp_arrow', PALETTE['cream'], rough=0.45)

    car_mats = [
        (material('mp_car_terracotta', PALETTE['terracotta'], rough=0.55), material('mp_car_terracotta_roof', '#e5875f', rough=0.55)),
        (material('mp_car_honey', PALETTE['honey'], rough=0.55), material('mp_car_honey_roof', '#f3c86e', rough=0.55)),
        (material('mp_car_mint', PALETTE['mint'], rough=0.55), material('mp_car_mint_roof', '#90cdb2', rough=0.55)),
        (material('mp_car_lavender', PALETTE['lavender'], rough=0.55), material('mp_car_lavender_roof', '#b4a5db', rough=0.55)),
    ]

    # board base: 6 x 6 with 0.92 cell spacing
    cell = 0.92
    board_w = cell * 6 + 0.46
    rbox('mp_board_base', (board_w, board_w, 0.28), (0, 0, 0.0), m_board, bevel=0.24, segments=6)
    rbox('mp_board_inner', (board_w - 0.2, board_w - 0.2, 0.08), (0, 0, 0.14), m_tile, bevel=0.1, segments=4)

    # 6x6 tiles
    for r in range(6):
        for c in range(6):
            x = (c - 2.5) * cell
            y = (2.5 - r) * cell
            mat = m_tile_alt if (r + c) % 2 == 0 else m_tile
            rbox(f'mp_tile_{r}_{c}', (cell - 0.1, cell - 0.1, 0.065), (x, y, 0.18), mat, bevel=0.07, segments=4)

    # real standard level 0 (seed 7) car layout: 15 single-cell arrow cars
    cars = [
        (1, 2, 'down', 0), (5, 2, 'left', 0), (4, 1, 'up', 0),
        (5, 1, 'left', 2), (0, 1, 'up', 1), (5, 0, 'up', 1),
        (2, 1, 'right', 3), (0, 0, 'left', 1), (0, 5, 'down', 1),
        (5, 5, 'down', 3), (4, 5, 'right', 1), (2, 5, 'right', 2),
        (2, 4, 'down', 2), (3, 2, 'right', 3), (3, 4, 'right', 1),
    ]
    for i, (r, c, direction, color) in enumerate(cars):
        x = (c - 2.5) * cell
        y = (2.5 - r) * cell
        body_mat, roof_mat = car_mats[color]
        make_match_car(f'mp_car_{i}', body_mat, roof_mat, m_arrow, m_glass, m_black, m_glow,
                       (x, y, 0.23), direction, cell=cell)

    # waiting tray: 7 slots above the board; 3 mint cars illustrate a triple
    tray_y = 3.95
    tray_w = 7 * 0.74 + 0.36
    rbox('mp_tray_base', (tray_w, 1.06, 0.24), (0, tray_y, 0.0), m_cream_dark, bevel=0.24, segments=6)
    rbox('mp_tray_inner', (tray_w - 0.2, 0.86, 0.06), (0, tray_y, 0.13), m_cream, bevel=0.14, segments=4)
    for i in range(7):
        x = (i - 3) * 0.74
        rcyl(f'mp_slot_rim_{i}', 0.31, 0.08, (x, tray_y, 0.18), m_slot_rim, bevel=0.02)
        rcyl(f'mp_slot_{i}', 0.265, 0.05, (x, tray_y, 0.225), m_slot, bevel=0.015)
    # 3 mint cars in slots 0..2 (color 2 = mint)
    for i in range(3):
        x = (i - 3) * 0.74
        make_match_car(f'mp_slot_car_{i}', car_mats[2][0], car_mats[2][1], m_arrow, m_glass, m_black, m_glow,
                       (x, tray_y, 0.26), 'right', cell=0.78)
        # little sparkle above each filled slot
        sphere(f'mp_spark_{i}', 0.055, (x + 0.25, tray_y + 0.25, 0.75), m_spark, segments=16, rings=8)
    # a few sparkles above the triple
    for i, (dx, dy, dz) in enumerate([(0.0, 0.5, 0.95), (0.55, 0.2, 0.82), (-0.5, 0.35, 0.88)]):
        sphere(f'mp_triple_spark_{i}', 0.045, (dx, tray_y + dy, dz), m_spark, segments=12, rings=6)

    bpy.context.scene.render.filepath = os.path.join(OUT, 'matchpark.png')
    bpy.ops.render.render(write_still=True)
    print('RENDERED matchpark')


# ---------- scene: robot ----------

def build_robot():
    scene = common_lights('#1f4346', '#1b3b3e', key_energy=1250, fill_energy=520, rim_energy=900)
    add_camera((6.4, -13.0, 12.0), (0.55, -0.15, 0.8), 11.8)

    m_cream = material('rb_cream', '#f2e7d0', rough=0.55)
    m_cream_dark = material('rb_cream_dark', '#d8c9aa', rough=0.62)
    m_copper = material('rb_copper', '#c77b45', rough=0.35, metal=0.55)
    m_copper_dark = material('rb_copper_dark', '#8b4e2c', rough=0.5, metal=0.4)
    m_teal = material('rb_teal', '#275b5f', rough=0.6)
    m_teal_deep = material('rb_teal_deep', '#17363b', rough=0.75)
    m_teal_mid = material('rb_teal_mid', '#3b7776', rough=0.6)
    m_board = material('rb_board', '#1b3438', rough=0.5)
    m_rim = material('rb_rim', '#4f8c83', rough=0.4, metal=0.25)
    m_hole = material('rb_hole', '#10282d', rough=0.55)
    m_red = material('rb_red', '#d86848', rough=0.42)
    m_red_hi = material('rb_red_hi', '#ee8a63', rough=0.42)
    m_green = material('rb_green', '#5cae91', rough=0.42)
    m_green_hi = material('rb_green_hi', '#7ac8ab', rough=0.42)
    m_glow = material('rb_glow', '#ffd27b', rough=0.3, emit='#ffb84d', emit_strength=3.2)
    m_glow_soft = material('rb_glow_soft', '#ffe6ae', rough=0.3, emit='#ffcb7a', emit_strength=1.2)
    m_white = material('rb_white', '#fbf5e8', rough=0.45)

    # board: 7 cols x 6 rows, cell 0.78
    cell = 0.78
    board_w = cell * 7 + 0.48
    board_h = cell * 6 + 0.48
    bx, by = 0.75, 0.2
    rbox('rb_board_base', (board_w + 0.22, board_h + 0.22, 0.34), (bx, by, 0.0), m_teal_deep, bevel=0.28, segments=6)
    rbox('rb_board_frame', (board_w, board_h, 0.14), (bx, by, 0.19), m_board, bevel=0.2, segments=5)
    rbox('rb_board_glow', (board_w + 0.06, board_h + 0.06, 0.025), (bx, by, 0.11), m_rim, bevel=0.16, segments=4)

    for r in range(6):
        for c in range(7):
            x = bx + (c - 3) * cell
            y = by + (2.5 - r) * cell
            rcyl(f'rb_hole_{r}_{c}', 0.285, 0.055, (x, y, 0.275), m_hole, bevel=0.015)
            torus(f'rb_ring_{r}_{c}', 0.285, 0.028, (x, y, 0.315), m_rim)

    # discs: red player vs green bot; includes a red diagonal four (r5c2,r4c3,r3c4,r2c5)
    reds = {(5, 2), (4, 3), (3, 4), (2, 5), (5, 0), (4, 1), (1, 3), (5, 6), (2, 2)}
    greens = {(5, 1), (5, 3), (4, 2), (4, 4), (3, 1), (3, 3), (2, 3), (1, 1), (0, 2), (4, 6)}
    for (r, c) in sorted(reds | greens):
        x = bx + (c - 3) * cell
        y = by + (2.5 - r) * cell
        is_red = (r, c) in reds
        mat = m_red if is_red else m_green
        hi = m_red_hi if is_red else m_green_hi
        disc = rcyl(f'rb_disc_{r}_{c}', 0.245, 0.11, (x, y, 0.39), mat, bevel=0.045, segments=5)
        # soft highlight cap
        rcyl(f'rb_disc_cap_{r}_{c}', 0.155, 0.02, (x - 0.03, y + 0.03, 0.455), hi, bevel=0.008, segments=3)
    # four-in-a-row sparkle marker on the diagonal
    for i, (r, c) in enumerate([(5, 2), (4, 3), (3, 4), (2, 5)]):
        x = bx + (c - 3) * cell
        y = by + (2.5 - r) * cell
        sphere(f'rb_win_spark_{i}', 0.05, (x + 0.26, y + 0.26, 0.7), m_glow_soft, segments=12, rings=6)

    # robot: cute clay robot at the left, facing the board (toward camera-ish)
    rx, ry = -4.2, -0.55
    # body
    sphere('rb_robot_body', 0.78, (rx, ry, 0.92), m_cream, scale=(0.92, 0.78, 1.02))
    rcyl('rb_robot_belt', 0.62, 0.12, (rx, ry, 0.66), m_copper, rot=(0, 0, 0), bevel=0.04)
    # legs / feet
    for sx in (-0.3, 0.3):
        sphere('rb_robot_foot', 0.25, (rx + sx, ry - 0.18, 0.22), m_cream_dark, scale=(1.0, 1.25, 0.62))
    # neck
    rcyl('rb_robot_neck', 0.32, 0.28, (rx, ry, 1.66), m_copper, bevel=0.05)
    # head
    rbox('rb_robot_head', (1.18, 0.96, 0.86), (rx, ry, 2.14), m_cream, bevel=0.36, segments=8)
    # ear plates
    for sx in (-0.7, 0.7):
        rcyl('rb_robot_ear', 0.22, 0.16, (rx + sx, ry, 2.14), m_copper, rot=(0, radians(90), 0), bevel=0.05)
    # visor
    rbox('rb_robot_visor', (0.76, 0.08, 0.37), (rx, ry - 0.5, 2.19), m_teal_deep, bevel=0.15, segments=5)
    # eyes
    for sx in (-0.22, 0.22):
        sphere('rb_robot_eye', 0.105, (rx + sx, ry - 0.56, 2.2), m_glow, scale=(1.0, 0.5, 1.0), segments=20, rings=10)
    # antenna
    rcyl('rb_robot_antenna', 0.035, 0.5, (rx + 0.08, ry, 2.76), m_copper, bevel=0.015)
    sphere('rb_robot_antenna_ball', 0.11, (rx + 0.08, ry, 3.05), m_glow, segments=20, rings=10)
    # arms
    for side in (-1, 1):
        arm = rbox('rb_robot_arm', (0.28, 0.28, 0.95), (rx + side * 0.88, ry - 0.05, 1.15), m_cream_dark, bevel=0.14, segments=6)
        arm.rotation_euler[1] = radians(side * -20)
        sphere('rb_robot_hand', 0.22, (rx + side * 1.05, ry - 0.15, 0.72), m_copper, scale=(0.9, 0.9, 0.9))
    # small heart / chest light
    rcyl('rb_robot_chest', 0.13, 0.06, (rx, ry - 0.69, 1.1), m_glow_soft, rot=(radians(90), 0, 0), bevel=0.02)

    # little wooden table / mat under robot and board
    rbox('rb_mat', (9.6, 6.0, 0.1), (-0.1, 0.2, -0.13), m_teal_mid, bevel=0.3, segments=6)
    rbox('rb_mat_inner', (9.0, 5.4, 0.04), (-0.1, 0.2, -0.07), m_teal, bevel=0.24, segments=5)

    bpy.context.scene.render.filepath = os.path.join(OUT, 'robot.png')
    bpy.ops.render.render(write_still=True)
    print('RENDERED robot')


# ---------- scene: parking ----------

def build_parking():
    scene = common_lights('#f3ead9', '#ede1cb', key_energy=1100, fill_energy=600, rim_energy=700)
    add_camera((6.4, -11.5, 13.2), (0.45, -0.2, 0.2), 10.8)

    m_cream = material('pk_cream', PALETTE['cream'])
    m_cream_dark = material('pk_cream_dark', '#e4d6bd')
    m_asphalt = material('pk_asphalt', '#2b4342', rough=0.85)
    m_tile = material('pk_tile', '#3e5c56', rough=0.86)
    m_tile_alt = material('pk_tile_alt', '#466861', rough=0.86)
    m_line = material('pk_line', '#f2e4bd', rough=0.5)
    m_white = material('pk_white', '#fbf5e8', rough=0.42)
    m_glass = material('pk_glass', '#20393d', rough=0.22)
    m_black = material('pk_black', '#1a2423', rough=0.8)
    m_glow = material('pk_glow', '#ffe4a4', rough=0.3, emit='#ffc766', emit_strength=2.4)
    m_exit = material('pk_exit', '#ffe1a1', rough=0.25, emit='#ffcf79', emit_strength=2.8)
    m_arrow = material('pk_arrow', '#fff5df', rough=0.4)
    m_sage = material('pk_sage', '#5a8a73', rough=0.55)

    # car colors: terracotta, honey, mint, lavender, teal
    palette = [
        (material('pk_terracotta', '#d66e49', rough=0.5), material('pk_terracotta_roof', '#e88a64', rough=0.5)),
        (material('pk_honey', '#e8b34f', rough=0.5), material('pk_honey_roof', '#f2c86f', rough=0.5)),
        (material('pk_mint', '#77b69b', rough=0.5), material('pk_mint_roof', '#95cfb4', rough=0.5)),
        (material('pk_lavender', '#9b8bc7', rough=0.5), material('pk_lavender_roof', '#b5a7dc', rough=0.5)),
        (material('pk_teal', '#4b9b9d', rough=0.5), material('pk_teal_roof', '#65b2b2', rough=0.5)),
    ]

    cell = 0.92
    board_w = cell * 6 + 0.5
    bx, by = -0.28, 0.0
    rbox('pk_board_base', (board_w, board_w, 0.3), (bx, by, 0.0), m_asphalt, bevel=0.28, segments=6)
    rbox('pk_board_inner', (board_w - 0.22, board_w - 0.22, 0.07), (bx, by, 0.16), m_tile, bevel=0.12, segments=4)
    # tiles
    for r in range(6):
        for c in range(6):
            x = bx + (c - 2.5) * cell
            y = by + (2.5 - r) * cell
            mat = m_tile_alt if (r + c) % 2 == 0 else m_tile
            rbox(f'pk_tile_{r}_{c}', (cell - 0.1, cell - 0.1, 0.055), (x, y, 0.2), mat, bevel=0.07, segments=4)
    # exit lane: bright right edge + chevrons outside the board
    exit_x = bx + 3 * cell + 0.33
    for r in range(6):
        y = by + (2.5 - r) * cell
        rbox(f'pk_exit_lane_{r}', (0.24, 0.62, 0.08), (exit_x, y, 0.24), m_exit, bevel=0.1, segments=4)
    for i in range(3):
        flat_arrow(f'pk_exit_arrow_{i}', 0.52, 0.38, (exit_x + 0.62 + i * 0.46, by, 0.22), -math.pi / 2, m_exit, thickness=0.035)
    # cream exit frame posts
    for sy in (-1, 1):
        rbox('pk_exit_post', (0.22, 0.34, 0.92), (exit_x + 0.1, by + sy * 2.9, 0.42), m_cream_dark, bevel=0.1, segments=4)
    rbox('pk_exit_top', (0.24, 6.15, 0.22), (exit_x + 0.1, by, 0.95), m_cream_dark, bevel=0.1, segments=4)
    # glow arch light
    rbox('pk_exit_glow', (0.08, 5.7, 0.06), (exit_x + 0.11, by, 0.82), m_exit, bevel=0.04, segments=3)

    # real standard level 20 (seed 11): 8 cars, lengths 2-3; 4 clearable
    cars = [
        (0, 5, 3, 'up', 4), (4, 2, 3, 'left', 1), (2, 0, 2, 'down', 2), (5, 3, 2, 'right', 0),
        (5, 0, 2, 'left', 3), (2, 1, 2, 'left', 2), (0, 3, 2, 'right', 1), (4, 0, 2, 'left', 4),
    ]
    for i, (r, c, length, direction, color) in enumerate(cars):
        # center of car in board cells: horizontal -> c + (length-1)/2; vertical -> r + (length-1)/2
        if direction in ('right', 'left'):
            cx = bx + (c + (length - 1) / 2 - 2.5) * cell
            cy = by + (2.5 - r) * cell
        else:
            cx = bx + (c - 2.5) * cell
            cy = by + (2.5 - (r + (length - 1) / 2)) * cell
        body_mat, roof_mat = palette[color]
        make_parking_car(f'pk_car_{i}', length, cell * 0.66, body_mat, roof_mat, m_arrow, m_glass, m_black, m_glow,
                         (cx, cy, 0.25), direction, cell=cell)
    # one clearable car gets a subtle motion glow at the exit? keep clean; add small sparkles near exit
    for i, (dx, dy, dz) in enumerate([(0.35, 1.9, 0.9), (0.5, -1.5, 1.0), (0.9, 0.2, 1.1)]):
        sphere(f'pk_spark_{i}', 0.05, (exit_x + dx, by + dy, dz), m_exit, segments=12, rings=6)

    bpy.context.scene.render.filepath = os.path.join(OUT, 'parking.png')
    bpy.ops.render.render(write_still=True)
    print('RENDERED parking')


if __name__ == '__main__':
    argv = sys.argv
    which = argv[argv.index('--') + 1:] if '--' in argv else ['matchpark', 'robot', 'parking']
    for name in which:
        if name == 'matchpark':
            build_matchpark()
        elif name == 'robot':
            build_robot()
        elif name == 'parking':
            build_parking()
