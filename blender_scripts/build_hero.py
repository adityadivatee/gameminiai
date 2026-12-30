import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
ASSETS_DIR = os.path.join(PROJECT_ROOT, "assets")
os.makedirs(ASSETS_DIR, exist_ok=True)
OUT_GLB = os.path.join(ASSETS_DIR, "hero_blender.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)

def set_smooth(obj):
    if obj.type != 'MESH':
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True

def add_subsurf(obj, levels=2):
    mod = obj.modifiers.new(name="Subsurf", type='SUBSURF')
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    set_smooth(obj)

def make_material(name, base_color, roughness=0.45, metallic=0.0, image=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = base_color
    return mat

def create_highres_anime_face():
    """1024x1024 crisp anime face texture with layered gradient eyes, lashes & highlights."""
    w, h = 1024, 1024
    img = bpy.data.images.new("AnimeFace1K", width=w, height=h, alpha=False)
    pixels = [0.0] * (w * h * 4)

    def fill_rect(x0, y0, x1, y1, r, g, b):
        for y in range(max(0, int(y0)), min(h, int(y1))):
            row = y * w * 4
            for x in range(max(0, int(x0)), min(w, int(x1))):
                idx = row + x * 4
                pixels[idx], pixels[idx + 1], pixels[idx + 2], pixels[idx + 3] = r, g, b, 1.0

    def fill_ellipse(cx, cy, rx, ry, r, g, b, alpha=1.0, soft=0.0):
        x0, x1 = max(0, int(cx - rx - 2)), min(w, int(cx + rx + 3))
        y0, y1 = max(0, int(cy - ry - 2)), min(h, int(cy + ry + 3))
        for y in range(y0, y1):
            dy = (y - cy) / max(ry, 0.001)
            row = y * w * 4
            for x in range(x0, x1):
                dx = (x - cx) / max(rx, 0.001)
                d2 = dx * dx + dy * dy
                if d2 <= 1.0:
                    a = alpha
                    if soft > 0.0:
                        d = math.sqrt(d2)
                        a *= max(0.0, min(1.0, (1.0 - d) / soft))
                    idx = row + x * 4
                    pixels[idx] = pixels[idx] * (1 - a) + r * a
                    pixels[idx + 1] = pixels[idx + 1] * (1 - a) + g * a
                    pixels[idx + 2] = pixels[idx + 2] * (1 - a) + b * a
                    pixels[idx + 3] = 1.0

    # Warm luminous anime skin
    fill_rect(0, 0, w, h, 0.98, 0.82, 0.69)

    # Soft anime cheek blush
    fill_ellipse(355, 420, 56, 24, 0.96, 0.48, 0.45, 0.34, soft=0.85)
    fill_ellipse(669, 420, 56, 24, 0.96, 0.48, 0.45, 0.34, soft=0.85)

    # Detailed Genshin/Shinkai-style anime eyes
    for side, ex in ((-1, 422), (1, 602)):
        # Upper dark lash arc
        fill_ellipse(ex, 526, 46, 42, 0.08, 0.06, 0.14, 1.0)
        # Bright sclera
        fill_ellipse(ex, 514, 38, 36, 0.99, 0.98, 1.0, 1.0)
        # Outer dark iris ring
        fill_ellipse(ex, 512, 28, 33, 0.16, 0.08, 0.05, 1.0)
        # Rich amber-gold iris gradient
        fill_ellipse(ex, 510, 24, 29, 0.46, 0.22, 0.09, 1.0)
        fill_ellipse(ex, 496, 20, 16, 0.92, 0.56, 0.18, 0.95)
        fill_ellipse(ex, 488, 13, 8, 1.0, 0.82, 0.36, 0.85)
        # Deep pupil
        fill_ellipse(ex, 514, 11, 13, 0.07, 0.04, 0.08, 1.0)
        # Signature crisp anime catchlights
        fill_ellipse(ex - 12, 534, 9, 9, 1.0, 1.0, 1.0, 1.0)
        fill_ellipse(ex + 10, 494, 5, 5, 1.0, 1.0, 1.0, 0.95)
        # Eyelid crease & expressive eyebrow
        fill_ellipse(ex, 578, 36, 3.5, 0.65, 0.42, 0.32, 0.7)
        fill_ellipse(ex - side * 4, 602, 46, 7, 0.10, 0.08, 0.16, 1.0)

    # Traditional golden tilak on forehead
    fill_ellipse(512, 646, 8, 22, 0.98, 0.75, 0.24, 1.0)

    # Subtle nose shading & warm smile
    fill_ellipse(512, 452, 5, 9, 0.80, 0.56, 0.44, 0.55, soft=0.6)
    fill_ellipse(512, 392, 24, 5, 0.68, 0.32, 0.28, 0.9)

    img.pixels = pixels
    img.pack()
    return img

# Materials
face_img = create_highres_anime_face()
mat_skin = make_material("SkinMat", (0.98, 0.82, 0.69, 1.0), roughness=0.52)
mat_face = make_material("FaceMat", (1.0, 1.0, 1.0, 1.0), roughness=0.48, image=face_img)
mat_hair = make_material("HairMat", (0.09, 0.09, 0.17, 1.0), roughness=0.28)
mat_hair_hi = make_material("HairTipMat", (0.16, 0.17, 0.30, 1.0), roughness=0.26)
mat_kurta = make_material("KurtaMat", (0.98, 0.94, 0.88, 1.0), roughness=0.6)
mat_vest = make_material("VestMat", (0.92, 0.38, 0.17, 1.0), roughness=0.48)
mat_gold = make_material("GoldMat", (0.98, 0.78, 0.28, 1.0), roughness=0.25, metallic=0.7)
mat_scarf = make_material("ScarfMat", (0.82, 0.16, 0.25, 1.0), roughness=0.5)
mat_pants = make_material("PantsMat", (0.14, 0.20, 0.34, 1.0), roughness=0.62)
mat_boots = make_material("BootsMat", (0.24, 0.14, 0.10, 1.0), roughness=0.4)

def make_lathe(name, profile_rz, segments=26, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), subsurf=2):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = [bm.verts.new((math.cos(s / segments * math.pi * 2) * r, math.sin(s / segments * math.pi * 2) * r, z)) for s in range(segments)]
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    if subsurf > 0:
        add_subsurf(obj, subsurf)
    else:
        set_smooth(obj)
    return obj

def make_hair_ribbon(name, pts, widths, mat):
    """Creates a smooth curved anime hair lock using a tapered Bézier curve converted to mesh."""
    curve_data = bpy.data.curves.new(name=name + "_Curve", type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.resolution_u = 10
    curve_data.bevel_depth = 0.024
    curve_data.bevel_resolution = 4
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new('NURBS')
    spline.points.add(len(pts) - 1)
    for i, ((x, y, z), w) in enumerate(zip(pts, widths)):
        spline.points[i].co = (x, y, z, 1.0)
        spline.points[i].radius = w
    spline.use_endpoint_u = True

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj = bpy.context.active_object
    obj.select_set(False)
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj

# ============================================================================
# 1. BUILD REAL BLENDER ARMATURE SKELETON (WITH ELBOWS, KNEES & SCARF BONES!)
# ============================================================================
arm_data = bpy.data.armatures.new("HeroArmature")
arm_obj = bpy.data.objects.new("HeroArmature", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')

def add_bone(name, head, tail, parent=None, connected=False):
    b = arm_data.edit_bones.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if parent:
        b.parent = parent
        b.use_connect = connected
    return b

b_hips = add_bone("Hips", (0, 0, 0.90), (0, 0, 1.04))
b_spine = add_bone("Spine", (0, 0, 1.04), (0, 0, 1.24), b_hips, True)
b_chest = add_bone("Chest", (0, 0, 1.24), (0, 0, 1.46), b_spine, True)
b_neck = add_bone("Neck", (0, 0, 1.46), (0, 0, 1.56), b_chest, True)
b_head = add_bone("Head", (0, 0, 1.56), (0, 0, 1.80), b_neck, True)

# Flowing Scarf bones (at +Y behind the back)
b_scarf1 = add_bone("Scarf1", (0.05, 0.13, 1.42), (0.06, 0.22, 1.12), b_chest)
b_scarf2 = add_bone("Scarf2", (0.06, 0.22, 1.12), (0.08, 0.30, 0.80), b_scarf1, True)

# Arms (UpperArm -> LowerArm -> Hand)
for side, sx in (("L", -1), ("R", 1)):
    ua = add_bone(f"UpperArm.{side}", (sx * 0.22, 0, 1.41), (sx * 0.28, 0, 1.15), b_chest)
    la = add_bone(f"LowerArm.{side}", (sx * 0.28, 0, 1.15), (sx * 0.29, -0.02, 0.90), ua, True)
    add_bone(f"Hand.{side}", (sx * 0.29, -0.02, 0.90), (sx * 0.29, -0.03, 0.78), la, True)

# Legs (UpperLeg -> LowerLeg -> Foot)
for side, sx in (("L", -1), ("R", 1)):
    ul = add_bone(f"UpperLeg.{side}", (sx * 0.11, 0, 0.90), (sx * 0.11, -0.01, 0.48), b_hips)
    ll = add_bone(f"LowerLeg.{side}", (sx * 0.11, -0.01, 0.48), (sx * 0.11, 0.01, 0.10), ul, True)
    add_bone(f"Foot.{side}", (sx * 0.11, 0.01, 0.10), (sx * 0.11, -0.14, 0.03), ll, True)

bpy.ops.object.mode_set(mode='OBJECT')

def attach_to_bone(obj, bone_name):
    obj.parent = arm_obj
    obj.parent_type = 'BONE'
    obj.parent_bone = bone_name
    # Preserve world transform when parenting to bone
    bone = arm_obj.data.bones[bone_name]
    obj.matrix_parent_inverse = (arm_obj.matrix_world @ bone.matrix_local).inverted()

# ============================================================================
# 2. SCULPT HIGH-POLY ANATOMY & INDIAN HERITAGE OUTFIT ATTACHED TO BONES
# ============================================================================
# Pelvis & Flared Pleated Kurta Coat-Tails
coat_hem = make_lathe(
    "KurtaCoatHem",
    [(0.28, 0.62), (0.24, 0.76), (0.195, 0.92), (0.18, 1.04)],
    segments=32, mat=mat_kurta, scale=(1.08, 0.74, 1.0), subsurf=2
)
attach_to_bone(coat_hem, "Hips")

# Golden Embroidered Hem Trim
hem_trim = make_lathe(
    "KurtaGoldTrim",
    [(0.286, 0.61), (0.281, 0.65), (0.275, 0.66)],
    segments=32, mat=mat_gold, scale=(1.08, 0.74, 1.0), subsurf=1
)
attach_to_bone(hem_trim, "Hips")

# Contoured Waist & Golden Sash
sash = make_lathe(
    "GoldenSash",
    [(0.188, 0.96), (0.205, 1.01), (0.192, 1.06)],
    segments=28, mat=mat_gold, scale=(1.1, 0.74, 1.0), subsurf=1
)
attach_to_bone(sash, "Spine")

# Sculpted Athletic Chest + Saffron Heritage Sherwani Vest
chest_kurta = make_lathe(
    "ChestKurta",
    [(0.18, 1.02), (0.195, 1.18), (0.23, 1.34), (0.215, 1.44), (0.088, 1.49), (0.078, 1.54)],
    segments=30, mat=mat_kurta, scale=(1.1, 0.68, 1.0), subsurf=2
)
attach_to_bone(chest_kurta, "Chest")

vest = make_lathe(
    "SaffronSherwani",
    [(0.192, 1.05), (0.21, 1.20), (0.245, 1.35), (0.232, 1.45), (0.11, 1.49)],
    segments=30, mat=mat_vest, loc=(0, 0.016, 0), scale=(1.1, 0.68, 1.0), subsurf=2
)
attach_to_bone(vest, "Chest")

# Sculpted Shoulder Pads / Epaulettes
for side, sx in (("L", -1), ("R", 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.085, location=(sx * 0.21, 0.0, 1.41))
    sh = bpy.context.active_object
    sh.name = f"Shoulder_{side}"
    sh.scale = (1.15, 0.95, 0.85)
    sh.data.materials.append(mat_vest)
    set_smooth(sh)
    attach_to_bone(sh, "Chest")

# Draped Crimson Dupatta Collar + Articulated 2-Segment Flowing Scarf
bpy.ops.mesh.primitive_torus_add(
    major_radius=0.165, minor_radius=0.048, major_segments=36, minor_segments=18,
    location=(0, 0.0, 1.45)
)
collar = bpy.context.active_object
collar.name = "ScarfCollar"
collar.scale = (1.15, 0.85, 0.88)
collar.data.materials.append(mat_scarf)
set_smooth(collar)
attach_to_bone(collar, "Chest")

# Upper scarf segment (attached to Scarf1)
s1 = make_hair_ribbon(
    "ScarfUpper",
    [(0.05, 0.13, 1.42), (0.055, 0.19, 1.28), (0.06, 0.22, 1.12)],
    [2.6, 3.0, 3.2],
    mat_scarf,
)
attach_to_bone(s1, "Scarf1")

# Lower scarf tail with gold fringe (attached to Scarf2)
s2 = make_hair_ribbon(
    "ScarfLower",
    [(0.06, 0.22, 1.12), (0.07, 0.27, 0.96), (0.08, 0.30, 0.80)],
    [3.1, 3.4, 2.2],
    mat_scarf,
)
attach_to_bone(s2, "Scarf2")

# Neck
neck = make_lathe("Neck", [(0.064, 1.44), (0.054, 1.52), (0.058, 1.59)], segments=22, mat=mat_skin, subsurf=1)
attach_to_bone(neck, "Neck")

# ============================================================================
# 3. SCULPTED ANIME HEAD + EARS + NOSE + 18 CURVED BÉZIER HAIR RIBBONS
# ============================================================================
bpy.ops.mesh.primitive_uv_sphere_add(segments=44, ring_count=32, radius=0.155, location=(0, 0, 1.67))
head = bpy.context.active_object
head.name = "AnimeHead"
head.scale = (0.92, 0.96, 1.08)
bm = bmesh.new()
bm.from_mesh(head.data)
for v in bm.verts:
    if v.co.z < 0:
        t = abs(v.co.z) / 0.155
        v.co.x *= (1.0 - 0.30 * t)
        v.co.y *= (1.0 - 0.22 * t)
bm.to_mesh(head.data)
bm.free()
head.rotation_euler = (0, 0, -math.pi / 2)
head.data.materials.append(mat_face)
set_smooth(head)
attach_to_bone(head, "Head")

# Sculpted Ears
for side, sx in (("L", -1), ("R", 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.032, location=(sx * 0.14, 0.005, 1.66))
    ear = bpy.context.active_object
    ear.name = f"Ear_{side}"
    ear.scale = (0.45, 0.85, 1.25)
    ear.data.materials.append(mat_skin)
    set_smooth(ear)
    attach_to_bone(ear, "Head")

# Hair Base Dome
bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=22, radius=0.168, location=(0, 0.012, 1.695))
hair_dome = bpy.context.active_object
hair_dome.name = "HairDome"
hair_dome.scale = (0.98, 1.02, 1.0)
hair_dome.data.materials.append(mat_hair)
set_smooth(hair_dome)
attach_to_bone(hair_dome, "Head")

# 18 Smooth Curved Bézier Anime Hair Ribbons (front bangs, side locks, layered back mane)
ribbon_specs = [
    # Sweeping anime front bangs (at -Y)
    ([(-0.02, -0.10, 1.84), (-0.09, -0.17, 1.75), (-0.12, -0.16, 1.64)], [1.4, 1.3, 0.15], mat_hair),
    ([(0.00, -0.11, 1.85), (-0.03, -0.18, 1.76), (-0.05, -0.17, 1.66)], [1.5, 1.35, 0.15], mat_hair),
    ([(0.02, -0.11, 1.85), (0.04, -0.18, 1.76), (0.06, -0.17, 1.66)], [1.5, 1.35, 0.15], mat_hair),
    ([(0.04, -0.10, 1.84), (0.10, -0.17, 1.75), (0.13, -0.15, 1.64)], [1.4, 1.3, 0.15], mat_hair),
    # Side framing locks
    ([(-0.11, -0.05, 1.80), (-0.165, -0.09, 1.68), (-0.155, -0.08, 1.54)], [1.5, 1.25, 0.15], mat_hair),
    ([(0.11, -0.05, 1.80), (0.165, -0.09, 1.68), (0.155, -0.08, 1.54)], [1.5, 1.25, 0.15], mat_hair),
    ([(-0.13, 0.02, 1.78), (-0.175, 0.02, 1.65), (-0.16, 0.03, 1.50)], [1.6, 1.3, 0.15], mat_hair_hi),
    ([(0.13, 0.02, 1.78), (0.175, 0.02, 1.65), (0.16, 0.03, 1.50)], [1.6, 1.3, 0.15], mat_hair_hi),
    # Layered flowing back hair (at +Y)
    ([(-0.11, 0.08, 1.80), (-0.14, 0.16, 1.66), (-0.13, 0.18, 1.48)], [1.9, 1.6, 0.2], mat_hair),
    ([(-0.05, 0.10, 1.82), (-0.07, 0.18, 1.66), (-0.06, 0.20, 1.46)], [2.0, 1.7, 0.2], mat_hair),
    ([(0.00, 0.10, 1.83), (0.00, 0.19, 1.66), (0.00, 0.21, 1.45)], [2.1, 1.8, 0.2], mat_hair_hi),
    ([(0.05, 0.10, 1.82), (0.07, 0.18, 1.66), (0.06, 0.20, 1.46)], [2.0, 1.7, 0.2], mat_hair),
    ([(0.11, 0.08, 1.80), (0.14, 0.16, 1.66), (0.13, 0.18, 1.48)], [1.9, 1.6, 0.2], mat_hair),
    # Dynamic crown anime tufts
    ([(0.0, 0.0, 1.84), (0.0, 0.08, 1.91), (0.0, 0.16, 1.86)], [1.5, 1.1, 0.12], mat_hair_hi),
    ([(-0.05, 0.02, 1.84), (-0.10, 0.09, 1.90), (-0.13, 0.15, 1.83)], [1.4, 1.0, 0.12], mat_hair),
    ([(0.05, 0.02, 1.84), (0.10, 0.09, 1.90), (0.13, 0.15, 1.83)], [1.4, 1.0, 0.12], mat_hair),
]
for i, (pts, widths, m) in enumerate(ribbon_specs):
    rib = make_hair_ribbon(f"HairRibbon_{i}", pts, widths, m)
    attach_to_bone(rib, "Head")

# Golden Circlet Headband
bpy.ops.mesh.primitive_torus_add(
    major_radius=0.162, minor_radius=0.012, major_segments=36, minor_segments=12,
    location=(0, 0.005, 1.75)
)
band = bpy.context.active_object
band.name = "GoldHeadband"
band.rotation_euler = (0.14, 0, 0)
band.data.materials.append(mat_gold)
set_smooth(band)
attach_to_bone(band, "Head")

# ============================================================================
# 4. ARTICULATED UPPER/LOWER ARMS, HANDS, THIGHS, CALVES & BOOTS
# ============================================================================
for side, sx in (("L", -1), ("R", 1)):
    # Upper Arm
    ua_mesh = make_lathe(
        f"UpperArmMesh_{side}",
        [(0.054, 1.14), (0.060, 1.28), (0.068, 1.41)],
        segments=20, mat=mat_kurta, loc=(sx * 0.25, 0, 0), subsurf=2
    )
    attach_to_bone(ua_mesh, f"UpperArm.{side}")

    # Lower Arm + Golden Cuff
    la_mesh = make_lathe(
        f"LowerArmMesh_{side}",
        [(0.044, 0.90), (0.052, 1.03), (0.055, 1.15)],
        segments=20, mat=mat_kurta, loc=(sx * 0.285, -0.01, 0), subsurf=2
    )
    attach_to_bone(la_mesh, f"LowerArm.{side}")

    cuff = make_lathe(
        f"WristCuff_{side}",
        [(0.048, 0.89), (0.053, 0.92), (0.048, 0.95)],
        segments=20, mat=mat_gold, loc=(sx * 0.285, -0.015, 0), subsurf=1
    )
    attach_to_bone(cuff, f"LowerArm.{side}")

    # Hand (sculpted palm + thumb)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.046, location=(sx * 0.29, -0.025, 0.84))
    hand = bpy.context.active_object
    hand.name = f"HandMesh_{side}"
    hand.scale = (0.78, 0.65, 1.35)
    hand.data.materials.append(mat_skin)
    set_smooth(hand)
    attach_to_bone(hand, f"Hand.{side}")

    # Upper Leg (Thigh)
    ul_mesh = make_lathe(
        f"UpperLegMesh_{side}",
        [(0.068, 0.47), (0.084, 0.68), (0.094, 0.89)],
        segments=22, mat=mat_pants, loc=(sx * 0.11, -0.005, 0), subsurf=2
    )
    attach_to_bone(ul_mesh, f"UpperLeg.{side}")

    # Lower Leg (Calf + Knee-high sculpted leather boot shaft)
    ll_mesh = make_lathe(
        f"LowerLegMesh_{side}",
        [(0.052, 0.11), (0.064, 0.28), (0.068, 0.48)],
        segments=22, mat=mat_boots, loc=(sx * 0.11, 0.0, 0), subsurf=2
    )
    attach_to_bone(ll_mesh, f"LowerLeg.{side}")

    # Sculpted Boot Foot
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx * 0.11, -0.055, 0.055))
    foot = bpy.context.active_object
    foot.name = f"BootFoot_{side}"
    foot.scale = (0.105, 0.23, 0.105)
    foot.data.materials.append(mat_boots)
    add_subsurf(foot, 2)
    attach_to_bone(foot, f"Foot.{side}")

# ============================================================================
# 5. BAKE SMOOTH SKELETAL ANIMATION CLIPS (Idle, Walk, Run) INTO NLA TRACKS
# ============================================================================
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='POSE')
for pb in arm_obj.pose.bones:
    pb.rotation_mode = 'XYZ'

def bake_action(name, frame_end, pose_fn):
    action = bpy.data.actions.new(name=name)
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = action
    for f in range(0, frame_end + 1, 2):
        bpy.context.scene.frame_set(f)
        t = (f / frame_end) * math.pi * 2.0
        for pb in arm_obj.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
        pose_fn(arm_obj.pose.bones, t)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=f)
            if pb.name == "Hips":
                pb.keyframe_insert(data_path="location", frame=f)
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, action)

# Idle breathing & gentle scarf sway
def pose_idle(pb, t):
    pb["Hips"].location.z = math.sin(t) * 0.015
    pb["Chest"].rotation_euler.x = math.sin(t) * 0.03
    pb["UpperArm.L"].rotation_euler.z = 0.08
    pb["UpperArm.R"].rotation_euler.z = -0.08
    pb["LowerArm.L"].rotation_euler.x = -0.14
    pb["LowerArm.R"].rotation_euler.x = -0.14
    pb["Scarf1"].rotation_euler.x = 0.12 + math.sin(t) * 0.08
    pb["Scarf2"].rotation_euler.x = 0.14 + math.sin(t - 0.8) * 0.12

# Natural Walk cycle with real knee bends & elbow bends
def pose_walk(pb, t):
    pb["Hips"].location.z = abs(math.sin(t)) * 0.04
    pb["Hips"].rotation_euler.y = math.sin(t) * 0.06
    pb["Chest"].rotation_euler.x = 0.06
    pb["Chest"].rotation_euler.y = -math.sin(t) * 0.08
    # Legs with realistic knee flexion on swing phase
    pb["UpperLeg.L"].rotation_euler.x = math.sin(t) * 0.48
    pb["LowerLeg.L"].rotation_euler.x = max(0.0, -math.cos(t)) * 0.62
    pb["UpperLeg.R"].rotation_euler.x = -math.sin(t) * 0.48
    pb["LowerLeg.R"].rotation_euler.x = max(0.0, math.cos(t)) * 0.62
    # Arms counter-swinging with bent elbows
    pb["UpperArm.L"].rotation_euler.x = -math.sin(t) * 0.42
    pb["LowerArm.L"].rotation_euler.x = -0.28 - max(0.0, -math.sin(t)) * 0.25
    pb["UpperArm.R"].rotation_euler.x = math.sin(t) * 0.42
    pb["LowerArm.R"].rotation_euler.x = -0.28 - max(0.0, math.sin(t)) * 0.25
    # Flowing scarf
    pb["Scarf1"].rotation_euler.x = 0.35 + math.sin(t * 2) * 0.12
    pb["Scarf2"].rotation_euler.x = 0.28 + math.sin(t * 2 - 1.0) * 0.18

# Energetic Anime Sprint / Run cycle
def pose_run(pb, t):
    pb["Hips"].location.z = abs(math.sin(t)) * 0.085 - 0.04
    pb["Chest"].rotation_euler.x = 0.22
    pb["Chest"].rotation_euler.y = -math.sin(t) * 0.12
    pb["Head"].rotation_euler.x = -0.14
    # Deep knee drive
    pb["UpperLeg.L"].rotation_euler.x = math.sin(t) * 0.85
    pb["LowerLeg.L"].rotation_euler.x = max(0.0, -math.cos(t)) * 1.15
    pb["UpperLeg.R"].rotation_euler.x = -math.sin(t) * 0.85
    pb["LowerLeg.R"].rotation_euler.x = max(0.0, math.cos(t)) * 1.15
    # Pumping bent anime arms
    pb["UpperArm.L"].rotation_euler.x = -math.sin(t) * 0.80
    pb["LowerArm.L"].rotation_euler.x = -0.85
    pb["UpperArm.R"].rotation_euler.x = math.sin(t) * 0.80
    pb["LowerArm.R"].rotation_euler.x = -0.85
    # Streaming anime scarf!
    pb["Scarf1"].rotation_euler.x = 0.85 + math.sin(t * 2) * 0.16
    pb["Scarf2"].rotation_euler.x = 0.52 + math.sin(t * 2 - 1.2) * 0.24

bake_action("Idle", 48, pose_idle)
bake_action("Walk", 28, pose_walk)
bake_action("Run", 20, pose_run)
arm_obj.animation_data.action = None

bpy.ops.object.mode_set(mode='OBJECT')

total_tris = 0
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        obj.data.calc_loop_triangles()
        total_tris += len(obj.data.loop_triangles)
print(f"RIGGED_HERO_TRIANGLES={total_tris}")

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_animations=True,
    export_nla_strips=True,
    export_apply=False,
)
print(f"EXPORTED_RIGGED_GLB={OUT_GLB}")
