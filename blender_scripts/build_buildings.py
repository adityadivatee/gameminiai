import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
ASSETS_DIR = os.path.join(PROJECT_ROOT, "assets")
os.makedirs(ASSETS_DIR, exist_ok=True)

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, color, roughness=0.72, metallic=0.05, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

def add_bevel(obj, width=0.06, segments=2):
    mod = obj.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)

def add_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    return obj

def add_cyl(name, r1, r2, depth, loc, mat, segs=16, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=1.0, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    # Taper if r1 != r2
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for v in bm.verts:
        s = r2 if v.co.z > 0 else r1
        v.co.x *= s
        v.co.y *= s
    bm.to_mesh(obj.data)
    bm.free()
    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    return obj

def add_dome(name, radius, loc, mat, mat_gold=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.05 * radius], context='VERTS')
    # Subtle lotus onion-dome tip
    for v in bm.verts:
        if v.co.z > radius * 0.55:
            t = (v.co.z - radius * 0.55) / (radius * 0.45)
            v.co.z += t * t * radius * 0.28
    bm.to_mesh(obj.data)
    bm.free()
    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    if mat_gold:
        add_cyl(name + "_Finial", radius * 0.14, 0.02, radius * 0.55, (loc[0], loc[1], loc[2] + radius * 1.38), mat_gold, 10)
    return obj

def add_fluted_pillar(name, loc, height, radius, mat_stone, mat_accent):
    x, y, z = loc
    add_box(name + "_Base", (radius * 2.8, radius * 2.8, 0.32), (x, y, z + 0.16), mat_accent, bevel=0.03)
    add_cyl(name + "_Shaft", radius, radius * 0.88, height - 0.64, (x, y, z + height * 0.5), mat_stone, 12)
    add_box(name + "_Cap", (radius * 3.2, radius * 3.2, 0.32), (x, y, z + height - 0.16), mat_accent, bevel=0.04)

def add_recessed_arch_window(prefix, loc, width, height, mat_frame, mat_glass, mat_wood, rot_z=0.0):
    """True 3D recessed arched window with sill, pilasters, arch crown, mullions & warm glowing glass."""
    x, y, z = loc
    g = bpy.data.objects.new(prefix, None)
    bpy.context.collection.objects.link(g)
    g.location = (x, y, z)
    g.rotation_euler = (0, 0, rot_z)

    def link(o):
        o.parent = g
        return o

    # Deep outer stone frame & projecting sill
    link(add_box(prefix + "_Sill", (width + 0.42, 0.42, 0.18), (0, -0.14, -height / 2), mat_frame, bevel=0.03))
    link(add_box(prefix + "_L", (0.22, 0.34, height), (-width / 2 - 0.08, -0.08, 0), mat_frame, bevel=0.02))
    link(add_box(prefix + "_R", (0.22, 0.34, height), (width / 2 + 0.08, -0.08, 0), mat_frame, bevel=0.02))
    link(add_box(prefix + "_Top", (width + 0.38, 0.38, 0.24), (0, -0.1, height / 2 + 0.1), mat_frame, bevel=0.03))
    # Pointed arch hood above window
    link(add_box(prefix + "_Hood", (width + 0.56, 0.55, 0.14), (0, -0.22, height / 2 + 0.26), mat_frame, rot=(0.24, 0, 0), bevel=0.02))
    # Recessed glowing glass pane
    link(add_box(prefix + "_Glass", (width - 0.06, 0.08, height - 0.06), (0, 0.04, 0), mat_glass))
    # 3D carved wooden jali mullions
    link(add_box(prefix + "_MullV", (0.07, 0.12, height - 0.08), (0, -0.02, 0), mat_wood))
    link(add_box(prefix + "_MullH", (width - 0.08, 0.12, 0.07), (0, -0.02, 0.12), mat_wood))

def add_chhatri(prefix, loc, scale, mat_stone, mat_red, mat_gold):
    x, y, z = loc
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_fluted_pillar(f"{prefix}_P_{sx}_{sy}", (x + sx * 1.15 * scale, y + sy * 1.15 * scale, z), 2.2 * scale, 0.14 * scale, mat_stone, mat_red)
    add_box(prefix + "_Eave", (3.2 * scale, 3.2 * scale, 0.24 * scale), (x, y, z + 2.25 * scale), mat_red, bevel=0.04)
    add_dome(prefix + "_Dome", 1.55 * scale, (x, y, z + 2.35 * scale), mat_red, mat_gold)

def export_glb(filename):
    path = os.path.join(ASSETS_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True)
    tris = sum(len(o.data.loop_triangles) for o in bpy.data.objects if o.type == 'MESH' and (o.data.calc_loop_triangles() or True))
    print(f"EXPORTED {filename}: {tris} tris")

# ============================================================================
# 1. ROYAL HERITAGE HAVELI (Deeply recessed 3D arches, jharokha bays, twin chhatris)
# ============================================================================
def build_royal_haveli():
    clear_scene()
    m_sand = make_mat("Sandstone", (0.86, 0.62, 0.42), 0.78)
    m_red = make_mat("RedSandstone", (0.72, 0.30, 0.20), 0.74)
    m_cream = make_mat("CreamStone", (0.93, 0.85, 0.72), 0.70)
    m_dark = make_mat("Basalt", (0.28, 0.24, 0.26), 0.85)
    m_wood = make_mat("CarvedWood", (0.30, 0.17, 0.10), 0.65)
    m_gold = make_mat("Gold", (0.96, 0.76, 0.26), 0.26, 0.85)
    m_glass = make_mat("WarmGlass", (1.0, 0.86, 0.56), 0.18, 0.1, emission=(1.0, 0.68, 0.28), emission_strength=1.4)

    w, d, h = 11.6, 9.2, 10.2
    # Stepped plinth & main carved body
    add_box("Plinth", (w + 1.0, d + 1.0, 0.65), (0, 0, 0.325), m_dark, bevel=0.05)
    add_box("Body", (w, d, h), (0, 0, h / 2 + 0.65), m_sand, bevel=0.08)

    # Projecting 3D corner pilasters & cornice moldings
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(f"Pilaster_{sx}_{sy}", (0.65, 0.65, h + 0.4), (sx * (w / 2), sy * (d / 2), h / 2 + 0.75), m_red, bevel=0.04)
    for hz in (4.6, 8.4, h + 0.65):
        add_box(f"Cornice_{hz}", (w + 0.85, d + 0.85, 0.28), (0, 0, hz), m_red, bevel=0.04)

    # Grand 3D pillared front veranda & arched portal (front = -Y in Blender -> +Z in Three.js)
    for px in (-4.4, -2.0, 2.0, 4.4):
        add_fluted_pillar(f"VerandaCol_{px}", (px, -d / 2 - 1.15, 0.65), 3.7, 0.22, m_cream, m_red)
    add_box("VerandaRoof", (w + 0.4, 2.1, 0.34), (0, -d / 2 - 0.7, 4.45), m_red, rot=(0.14, 0, 0), bevel=0.04)
    # Recessed grand wooden doorway + warm glowing transom
    add_box("DoorFrame", (3.2, 0.45, 3.3), (0, -d / 2 - 0.08, 2.3), m_red, bevel=0.04)
    add_box("DoorWood", (2.4, 0.16, 2.8), (0, -d / 2 + 0.06, 2.05), m_wood)
    add_box("DoorGlow", (2.2, 0.12, 0.65), (0, -d / 2 + 0.04, 3.65), m_glass)

    # 3D Overhanging Jharokha bay window on 2nd floor center!
    add_box("JharokhaCorbel", (3.0, 1.1, 0.45), (0, -d / 2 - 0.45, 5.15), m_red, bevel=0.05)
    add_box("JharokhaBox", (3.2, 1.35, 2.6), (0, -d / 2 - 0.62, 6.65), m_cream, bevel=0.05)
    add_recessed_arch_window("JharokhaWin", (0, -d / 2 - 1.28, 6.65), 1.9, 1.75, m_red, m_glass, m_wood)
    add_dome("JharokhaDome", 1.25, (0, -d / 2 - 0.62, 8.0), m_red, m_gold)

    # 3D Recessed arched windows on front wings + both side walls!
    for wx in (-3.6, 3.6):
        add_recessed_arch_window(f"FrontWin1_{wx}", (wx, -d / 2 - 0.02, 2.55), 1.6, 2.1, m_red, m_glass, m_wood)
        add_recessed_arch_window(f"FrontWin2_{wx}", (wx, -d / 2 - 0.02, 6.55), 1.6, 2.1, m_red, m_glass, m_wood)
    for sx, rz in ((-1, -math.pi / 2), (1, math.pi / 2)):
        for wy in (-2.2, 2.2):
            add_recessed_arch_window(f"SideWin1_{sx}_{wy}", (sx * (w / 2 + 0.02), wy, 2.55), 1.5, 2.0, m_red, m_glass, m_wood, rz)
            add_recessed_arch_window(f"SideWin2_{sx}_{wy}", (sx * (w / 2 + 0.02), wy, 6.55), 1.5, 2.0, m_red, m_glass, m_wood, rz)

    # Ornate parapet battlements + twin rooftop Chhatris
    add_box("ParapetF", (w + 0.2, 0.35, 0.85), (0, -d / 2, h + 1.15), m_cream, bevel=0.03)
    add_box("ParapetB", (w + 0.2, 0.35, 0.85), (0, d / 2, h + 1.15), m_cream, bevel=0.03)
    add_chhatri("ChhatriL", (-3.4, 0, h + 0.78), 0.92, m_cream, m_red, m_gold)
    add_chhatri("ChhatriR", (3.4, 0, h + 0.78), 0.92, m_cream, m_red, m_gold)

    export_glb("bldg_royal_haveli.glb")

# ============================================================================
# 2. MODERN-HERITAGE GLASS VILLA (Cantilevered slabs, timber louvers, rooftop garden)
# ============================================================================
def build_modern_villa():
    clear_scene()
    m_white = make_mat("StuccoWhite", (0.94, 0.91, 0.86), 0.65)
    m_sand = make_mat("FeatureSandstone", (0.82, 0.56, 0.36), 0.78)
    m_dark = make_mat("CharcoalSlate", (0.20, 0.22, 0.28), 0.72)
    m_wood = make_mat("TeakLouver", (0.48, 0.28, 0.14), 0.55)
    m_glass = make_mat("ModernGlass", (0.52, 0.80, 0.92), 0.10, 0.75, emission=(0.95, 0.74, 0.42), emission_strength=0.45)
    m_green = make_mat("GardenHedge", (0.24, 0.62, 0.28), 0.82)

    add_box("Plinth", (12.2, 10.0, 0.55), (0, 0, 0.275), m_dark, bevel=0.05)
    # Ground floor recessed glass & white plaster massing
    add_box("LowerBody", (10.8, 8.8, 4.1), (-0.4, 0.2, 2.6), m_white, bevel=0.07)
    add_box("LowerGlassF", (7.2, 0.16, 3.2), (-1.4, -4.18, 2.45), m_glass)
    # Tall carved sandstone architectural feature tower on right wing
    add_box("FeatureWall", (3.0, 9.4, 9.2), (4.1, 0, 5.15), m_sand, bevel=0.08)
    # Cantilevered upper floor slab + glass curtain wall + vertical teak sun louvers!
    add_box("MidSlab", (12.0, 9.8, 0.42), (-0.4, -0.35, 4.75), m_dark, bevel=0.05)
    add_box("UpperBody", (9.4, 8.2, 3.7), (-1.3, 0.15, 6.8), m_white, bevel=0.07)
    add_box("UpperGlassF", (6.8, 0.16, 2.85), (-1.3, -3.98, 6.75), m_glass)
    for lx in (-4.4, -3.7, -3.0, -2.3, -1.6):
        add_box(f"Louver_{lx}", (0.14, 0.42, 3.2), (lx, -4.45, 6.75), m_wood, bevel=0.02)
    # Modern cantilevered roof + rooftop timber pergola & lush terrace planter
    add_box("TopSlab", (12.4, 10.2, 0.45), (-0.3, -0.3, 8.85), m_dark, bevel=0.05)
    for px in (-4.2, -2.8, -1.4, 0.0, 1.4):
        add_box(f"PergolaBeam_{px}", (0.18, 4.2, 0.22), (px, -1.2, 10.9), m_wood)
    for sx in (-4.2, 1.4):
        for sy in (-3.1, 0.7):
            add_box(f"PergolaPost_{sx}_{sy}", (0.22, 0.22, 2.0), (sx, sy, 9.9), m_dark)
    add_box("TerracePlanter", (6.2, 1.1, 0.85), (-1.4, -4.45, 9.45), m_green, bevel=0.12)
    # Side recessed glass windows
    for sy in (-1.6, 1.8):
        add_box(f"SideGlass_{sy}", (0.18, 2.2, 2.6), (-5.85, sy, 2.55), m_glass)
        add_box(f"SideGlassU_{sy}", (0.18, 2.2, 2.4), (-6.02, sy, 6.75), m_glass)

    export_glb("bldg_modern_villa.glb")

# ============================================================================
# 3. BAZAAR HERITAGE SHOPHOUSE (Triple-arched ground colonnade, awning, upper wooden balconies)
# ============================================================================
def build_bazaar_house():
    clear_scene()
    m_ochre = make_mat("JaipurOchre", (0.88, 0.56, 0.38), 0.76)
    m_red = make_mat("Terracotta", (0.76, 0.28, 0.20), 0.74)
    m_cream = make_mat("CreamTrim", (0.95, 0.88, 0.76), 0.70)
    m_wood = make_mat("ShopWood", (0.34, 0.19, 0.11), 0.62)
    m_awning = make_mat("SaffronAwning", (0.94, 0.52, 0.14), 0.78)
    m_glass = make_mat("ShopGlow", (1.0, 0.88, 0.58), 0.2, 0.05, emission=(1.0, 0.70, 0.30), emission_strength=1.5)
    m_dark = make_mat("Basalt", (0.26, 0.22, 0.24), 0.85)

    w, d, h = 9.6, 8.4, 7.6
    add_box("Plinth", (w + 0.8, d + 0.8, 0.5), (0, 0, 0.25), m_dark, bevel=0.04)
    add_box("Body", (w, d, h), (0, 0, h / 2 + 0.5), m_ochre, bevel=0.07)

    # Ground-floor open market arcade with carved columns & glowing display interior
    add_box("ShopInteriorGlow", (w - 1.6, 0.2, 3.0), (0, -d / 2 + 0.08, 2.05), m_glass)
    for px in (-4.1, -1.4, 1.4, 4.1):
        add_fluted_pillar(f"ShopCol_{px}", (px, -d / 2 - 0.55, 0.5), 3.35, 0.20, m_cream, m_red)
    # Sloped corrugated saffron market awning + wooden signboard
    add_box("Awning", (w + 0.7, 2.5, 0.22), (0, -d / 2 - 1.15, 3.75), m_awning, rot=(0.28, 0, 0), bevel=0.04)
    add_box("Signboard", (5.4, 0.28, 0.95), (0, -d / 2 - 0.22, 4.55), m_wood, bevel=0.04)

    # Upper floor carved wooden balcony + 3 recessed arched windows
    add_box("BalconySlab", (w - 0.6, 1.1, 0.24), (0, -d / 2 - 0.45, 4.15), m_cream, bevel=0.03)
    for wx in (-2.9, 0.0, 2.9):
        add_recessed_arch_window(f"UpperWin_{wx}", (wx, -d / 2 - 0.02, 6.05), 1.5, 1.9, m_cream, m_glass, m_wood)
    for sx, rz in ((-1, -math.pi / 2), (1, math.pi / 2)):
        add_recessed_arch_window(f"SideWin_{sx}", (sx * (w / 2 + 0.02), 0, 6.05), 1.8, 1.9, m_cream, m_glass, m_wood, rz)

    # Stepped terracotta roof parapet
    add_box("RoofCornice", (w + 0.7, d + 0.7, 0.35), (0, 0, h + 0.6), m_red, bevel=0.05)
    add_box("RoofCrest", (w * 0.55, 0.45, 1.1), (0, -d / 2, h + 1.25), m_cream, bevel=0.05)

    export_glb("bldg_bazaar_house.glb")

# ============================================================================
# 4. SHIKHARA HERITAGE TOWER (5-story sculpted residential tower with lotus crown)
# ============================================================================
def build_shikhara_tower():
    clear_scene()
    m_sand = make_mat("TowerSand", (0.85, 0.64, 0.46), 0.76)
    m_red = make_mat("TowerRed", (0.72, 0.30, 0.20), 0.74)
    m_cream = make_mat("TowerCream", (0.94, 0.87, 0.76), 0.68)
    m_wood = make_mat("TowerWood", (0.30, 0.17, 0.10), 0.62)
    m_gold = make_mat("TowerGold", (0.96, 0.76, 0.26), 0.25, 0.85)
    m_glass = make_mat("TowerGlow", (1.0, 0.85, 0.56), 0.18, 0.1, emission=(1.0, 0.66, 0.26), emission_strength=1.25)
    m_dark = make_mat("Basalt", (0.26, 0.22, 0.24), 0.85)

    w, d, h = 10.2, 10.2, 16.8
    add_box("Plinth", (w + 1.0, d + 1.0, 0.7), (0, 0, 0.35), m_dark, bevel=0.05)
    add_box("Core", (w, d, h), (0, 0, h / 2 + 0.7), m_sand, bevel=0.08)

    # Vertical sculpted sandstone corner buttresses + horizontal floor cornices
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(f"Buttress_{sx}_{sy}", (1.1, 1.1, h + 1.2), (sx * (w / 2 - 0.15), sy * (d / 2 - 0.15), h / 2 + 1.0), m_red, bevel=0.06)
    for fz in (4.5, 8.3, 12.1, 15.9, h + 0.75):
        add_box(f"FloorBand_{fz}", (w + 0.75, d + 0.75, 0.32), (0, 0, fz), m_cream, bevel=0.04)

    # 3D Recessed arched windows on ALL 4 floors on front & both sides!
    for fz in (2.6, 6.4, 10.2, 14.0):
        for wx in (-2.5, 0.0, 2.5):
            add_recessed_arch_window(f"FWin_{fz}_{wx}", (wx, -d / 2 - 0.02, fz), 1.45, 2.1, m_red, m_glass, m_wood)
        for sx, rz in ((-1, -math.pi / 2), (1, math.pi / 2)):
            for wy in (-2.4, 2.4):
                add_recessed_arch_window(f"SWin_{fz}_{sx}_{wy}", (sx * (w / 2 + 0.02), wy, fz), 1.5, 2.1, m_red, m_glass, m_wood, rz)

    # Stepped Ellora-inspired Shikhara penthouse crown + lotus dome!
    add_box("Crown1", (7.6, 7.6, 2.3), (0, 0, h + 1.95), m_cream, bevel=0.06)
    add_box("Crown2", (5.2, 5.2, 2.0), (0, 0, h + 4.1), m_red, bevel=0.06)
    add_dome("CrownDome", 2.4, (0, 0, h + 5.15), m_red, m_gold)

    export_glb("bldg_shikhara_tower.glb")

build_royal_haveli()
build_modern_villa()
build_bazaar_house()
build_shikhara_tower()
