import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

OUT_DIR = r"c:\Users\nerot\OneDrive\Desktop\fgf\assets"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.65, metallic=0.0, emission=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 0.8
    return mat


def add_bevel(obj, width=0.02, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)


def set_smooth(obj):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def add_cylinder(name, radius_bottom, radius_top, depth, verts, loc, mat, bevel=0.015):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=verts,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=depth,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    set_smooth(obj)
    return obj


def add_torus_ring(name, major_r, minor_r, maj_seg, min_seg, loc, mat):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=maj_seg,
        minor_segments=min_seg,
        location=loc,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def add_lotus_petal_ring(name_prefix, count, base_r, tip_r, base_z, tip_z, width, thickness, mat, phase=0.0, arch=0.14):
    """Sculpts a ring of genuine 3D curved lotus petals using bmesh lofting."""
    objs = []
    for i in range(count):
        ang = (i / count) * math.pi * 2.0 + phase
        bm = bmesh.new()

        # 5 cross-sections from petal base to pointed curved tip
        profiles = [
            (0.00, base_r, base_z, width * 0.65, thickness * 1.15),
            (0.28, base_r + (tip_r - base_r) * 0.32, base_z + (tip_z - base_z) * 0.22 - arch * 0.35, width * 1.00, thickness * 1.0),
            (0.62, base_r + (tip_r - base_r) * 0.72, base_z + (tip_z - base_z) * 0.58 - arch * 0.15, width * 0.92, thickness * 0.85),
            (0.86, base_r + (tip_r - base_r) * 0.94, base_z + (tip_z - base_z) * 0.86 + arch * 0.25, width * 0.52, thickness * 0.60),
            (1.00, tip_r, tip_z + arch * 0.40, width * 0.08, thickness * 0.25),
        ]

        rings = []
        for _, r, z, w, t in profiles:
            # 4-point diamond/oval cross-section per station (top, right, bottom, left)
            v_top = bm.verts.new((r, 0.0, z + t * 0.55))
            v_right = bm.verts.new((r, w * 0.5, z))
            v_bot = bm.verts.new((r, 0.0, z - t * 0.45))
            v_left = bm.verts.new((r, -w * 0.5, z))
            rings.append((v_top, v_right, v_bot, v_left))

        for s in range(len(rings) - 1):
            r0 = rings[s]
            r1 = rings[s + 1]
            for k in range(4):
                kn = (k + 1) % 4
                bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))

        # Cap base and tip
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"{name_prefix}_{i}")
        bm.to_mesh(mesh)
        bm.free()

        obj = bpy.data.objects.new(f"{name_prefix}_{i}", mesh)
        bpy.context.collection.objects.link(obj)
        obj.rotation_euler = (0.0, 0.0, ang)
        obj.data.materials.append(mat)
        set_smooth(obj)
        objs.append(obj)
    return objs


def add_brass_spout(name, radius, z, angle, length, mat):
    """Sculpts a curved Indian Makara / lotus-bud brass water spout."""
    bm = bmesh.new()
    stations = [
        (0.0, 0.0, 0.075),
        (length * 0.35, 0.02, 0.062),
        (length * 0.72, 0.01, 0.052),
        (length * 1.00, -0.04, 0.066),  # Flared lotus-mouth nozzle
    ]
    segs = 8
    rings = []
    for x, dz, rad in stations:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            ring.append(bm.verts.new((radius + x, math.cos(a) * rad, z + dz + math.sin(a) * rad)))
        rings.append(ring)

    for i in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.rotation_euler = (0.0, 0.0, angle)
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def build_sacred_fountain():
    clear_scene()
    sandstone = make_mat("CarvedSandstone", (0.76, 0.56, 0.39), roughness=0.72)
    red_stone = make_mat("RedSandstone", (0.64, 0.34, 0.24), roughness=0.68)
    dark_basalt = make_mat("CarvedBasalt", (0.28, 0.24, 0.23), roughness=0.62)
    antique_brass = make_mat("AntiqueBrass", (0.78, 0.58, 0.24), roughness=0.30, metallic=0.88)
    gold_kalasha = make_mat("GoldKalasha", (0.94, 0.74, 0.26), roughness=0.22, metallic=0.92)
    water_in_bowl = make_mat("BowlWater", (0.18, 0.76, 0.84), roughness=0.08, metallic=0.1)

    # 1. Stepped Octagonal Pedestal Plinth (y=0.0 to y=1.05 in Y-up => Z=0.0 to Z=1.05 in Blender)
    add_cylinder("Plinth_Sub", 2.15, 2.02, 0.32, 8, (0, 0, 0.16), dark_basalt, 0.025)
    add_cylinder("Plinth_Step1", 1.88, 1.78, 0.34, 8, (0, 0, 0.49), red_stone, 0.025)
    add_cylinder("Plinth_Drum", 1.56, 1.50, 0.52, 8, (0, 0, 0.90), sandstone, 0.022)
    add_torus_ring("Plinth_Belt", 1.54, 0.065, 24, 10, (0, 0, 0.68), antique_brass)

    # 8 Carved Niche Pillars around the octagonal drum
    for i in range(8):
        ang = (i / 8.0) * math.pi * 2.0 + math.pi / 8.0
        px = math.cos(ang) * 1.48
        py = math.sin(ang) * 1.48
        add_cylinder(f"Drum_Pilaster_{i}", 0.11, 0.10, 0.54, 6, (px, py, 0.90), dark_basalt, 0.01)

    # 2. Lower Lotus Basin (Z = 1.15 to Z = 1.78)
    add_cylinder("Lower_Core", 1.15, 1.58, 0.42, 16, (0, 0, 1.36), red_stone, 0.02)
    add_torus_ring("Lower_Rim_Molding", 1.62, 0.095, 32, 12, (0, 0, 1.58), sandstone)
    add_torus_ring("Lower_Brass_Trim", 1.68, 0.04, 32, 10, (0, 0, 1.62), antique_brass)
    # 16 sculpted outer lotus petals cradling the lower basin
    add_lotus_petal_ring("Lower_Petal_Outer", 16, 1.02, 1.76, 1.14, 1.56, 0.48, 0.14, sandstone, phase=0.0, arch=0.16)
    add_lotus_petal_ring("Lower_Petal_Inner", 16, 1.12, 1.64, 1.24, 1.64, 0.36, 0.10, red_stone, phase=math.pi / 16.0, arch=0.12)
    # Turquoise water surface inside the lower basin
    add_cylinder("Lower_Water", 1.48, 1.48, 0.06, 24, (0, 0, 1.54), water_in_bowl, 0.0)

    # 8 Brass Makara Water Spouts jutting out from the lower basin
    for i in range(8):
        ang = (i / 8.0) * math.pi * 2.0
        add_brass_spout(f"Lower_Spout_{i}", 1.56, 1.55, ang, 0.34, antique_brass)

    # 3. Fluted Temple Column Shaft (Z = 1.58 to Z = 2.68)
    add_cylinder("Shaft_Base", 0.72, 0.56, 0.24, 12, (0, 0, 1.70), dark_basalt, 0.015)
    add_cylinder("Shaft_Main", 0.46, 0.40, 0.88, 16, (0, 0, 2.24), sandstone, 0.012)
    add_torus_ring("Shaft_Collar_Low", 0.50, 0.055, 24, 10, (0, 0, 1.88), antique_brass)
    add_torus_ring("Shaft_Collar_Mid", 0.46, 0.05, 24, 10, (0, 0, 2.26), red_stone)
    add_torus_ring("Shaft_Collar_Top", 0.48, 0.055, 24, 10, (0, 0, 2.64), antique_brass)

    # 8 Vertical Fluted Ribs on the column shaft
    for i in range(8):
        ang = (i / 8.0) * math.pi * 2.0
        add_cylinder(f"Shaft_Rib_{i}", 0.06, 0.05, 0.82, 6, (math.cos(ang) * 0.43, math.sin(ang) * 0.43, 2.24), red_stone, 0.008)

    # 4. Upper Carved Lotus Bowl (Z = 2.68 to Z = 3.22)
    add_cylinder("Upper_Core", 0.52, 0.96, 0.34, 16, (0, 0, 2.86), red_stone, 0.018)
    add_torus_ring("Upper_Rim", 0.98, 0.072, 28, 12, (0, 0, 3.04), sandstone)
    add_lotus_petal_ring("Upper_Petal", 12, 0.46, 1.08, 2.66, 3.06, 0.38, 0.11, sandstone, phase=0.0, arch=0.13)
    add_cylinder("Upper_Water", 0.88, 0.88, 0.05, 20, (0, 0, 3.01), water_in_bowl, 0.0)

    # 4 Upper Brass Spouts (offset 45 deg from lower spouts for gorgeous staggered cascade)
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0 + math.pi / 4.0
        add_brass_spout(f"Upper_Spout_{i}", 0.92, 3.00, ang, 0.28, antique_brass)

    # 5. Crowning Golden Kalasha & Lotus Bud Finial (Z = 3.05 to Z = 4.05)
    add_cylinder("Crown_Base", 0.38, 0.28, 0.24, 12, (0, 0, 3.16), dark_basalt, 0.012)
    add_lotus_petal_ring("Crown_Lotus", 8, 0.22, 0.44, 3.22, 3.46, 0.20, 0.07, gold_kalasha, phase=0.0, arch=0.08)
    add_torus_ring("Kalasha_Belly", 0.22, 0.13, 20, 12, (0, 0, 3.52), gold_kalasha)
    add_cylinder("Kalasha_Neck", 0.14, 0.18, 0.16, 14, (0, 0, 3.68), antique_brass, 0.01)
    add_cylinder("Kalasha_Spire", 0.16, 0.03, 0.36, 14, (0, 0, 3.92), gold_kalasha, 0.008)

    out_path = os.path.join(OUT_DIR, "sacred_fountain.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"Exported {out_path}")


def build_kund_lamp_pillar():
    """Sculpts an ornate carved Ajanta-Ellora corner Deepstambh / Chhatri lamp pillar for the Kund corners."""
    clear_scene()
    sandstone = make_mat("PillarSandstone", (0.78, 0.58, 0.40), roughness=0.72)
    red_stone = make_mat("PillarRedStone", (0.64, 0.33, 0.23), roughness=0.68)
    dark_basalt = make_mat("PillarBasalt", (0.28, 0.24, 0.23), roughness=0.64)
    antique_brass = make_mat("PillarBrass", (0.82, 0.62, 0.25), roughness=0.28, metallic=0.88)

    # Stepped square/octagonal carved plinth
    add_cylinder("Base_Foot", 0.62, 0.56, 0.28, 4, (0, 0, 0.14), dark_basalt, 0.02)
    add_cylinder("Base_Step", 0.50, 0.44, 0.26, 8, (0, 0, 0.41), red_stone, 0.018)
    add_cylinder("Shaft", 0.26, 0.21, 1.65, 8, (0, 0, 1.36), sandstone, 0.012)
    add_torus_ring("Collar_Mid", 0.27, 0.045, 20, 10, (0, 0, 1.10), antique_brass)
    add_torus_ring("Collar_Top", 0.25, 0.045, 20, 10, (0, 0, 2.15), antique_brass)

    # Carved Lotus Capital & Brass Diya Oil Bowl
    add_lotus_petal_ring("Cap_Lotus", 8, 0.18, 0.44, 2.16, 2.42, 0.20, 0.06, sandstone, phase=0.0, arch=0.07)
    add_cylinder("Diya_Bowl", 0.26, 0.46, 0.22, 12, (0, 0, 2.50), antique_brass, 0.012)
    add_torus_ring("Diya_Rim", 0.46, 0.038, 24, 10, (0, 0, 2.61), antique_brass)

    out_path = os.path.join(OUT_DIR, "kund_lamp_pillar.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"Exported {out_path}")


if __name__ == "__main__":
    build_sacred_fountain()
    build_kund_lamp_pillar()
