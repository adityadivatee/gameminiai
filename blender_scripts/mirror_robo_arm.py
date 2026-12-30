import bpy
import bmesh
import os
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
SRC_VRM = os.path.join(PROJECT_ROOT, "assets", "Seed-san.vrm")
OUT_GLB = os.path.join(PROJECT_ROOT, "assets", "right_robo_arm.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC_VRM)

arm_obj = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
robo_mesh = bpy.data.objects.get('robo_arm')
wear_mesh = bpy.data.objects.get('wear')
assert arm_obj and robo_mesh, "Could not find Armature or robo_arm mesh in Seed-san.vrm"

pole_bone = arm_obj.data.bones.get('robo_root_pole')
pole_world_pos = (arm_obj.matrix_world @ pole_bone.head_local) if pole_bone else Vector((0, 0.319, 1.2))

# Delete unrelated meshes (keep robo_arm and wear so we can extract the exact studio ball-joint socket from wear!)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o not in (robo_mesh, wear_mesh):
        bpy.data.objects.remove(o, do_unlink=True)

# 1. Filter robo_arm to keep the left robotic arm (.L) + robo_root_pole strut
left_arm_vg_indices = {vg.index for vg in robo_mesh.vertex_groups if '.l' in vg.name.lower() and 'robo' in vg.name.lower()}
pole_vg_indices = {vg.index for vg in robo_mesh.vertex_groups if vg.name.lower() == 'robo_root_pole'}

for mod in list(robo_mesh.modifiers):
    if mod.type == 'ARMATURE':
        robo_mesh.modifiers.remove(mod)

mesh_data = robo_mesh.data
verts_to_keep = set()
for v in mesh_data.vertices:
    w_arm = sum(g.weight for g in v.groups if g.group in left_arm_vg_indices)
    w_pole = sum(g.weight for g in v.groups if g.group in pole_vg_indices)
    if w_arm > 0.15 or w_pole > 0.15:
        verts_to_keep.add(v.index)

bm = bmesh.new()
bm.from_mesh(mesh_data)
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in verts_to_keep], context='VERTS')
for v in bm.verts:
    v.co = (robo_mesh.matrix_world @ v.co) - pole_world_pos
bm.to_mesh(mesh_data)
bm.free()
robo_mesh.parent = None
robo_mesh.matrix_world = Matrix.Identity(4)

# 2. Extract the EXACT original black rotary ball-joint & neck socket from 'wear' (around the backpack mount)
#    so the mirrored arm plugs seamlessly into the green-lit backpack with ZERO gap!
if wear_mesh:
    for mod in list(wear_mesh.modifiers):
        if mod.type == 'ARMATURE':
            wear_mesh.modifiers.remove(mod)

    wear_data = wear_mesh.data
    joint_verts = set()
    for v in wear_data.vertices:
        wc = wear_mesh.matrix_world @ v.co
        # Exact bounding volume of the black rotary neck & ball joint between backpack top and shoulder strut
        if -0.02 <= wc.x <= 0.18 and 0.16 <= wc.y <= 0.38 and 1.18 <= wc.z <= 1.48:
            joint_verts.add(v.index)

    print(f"EXTRACTED_BALL_JOINT_VERTS={len(joint_verts)}")
    if len(joint_verts) > 12:
        wbm = bmesh.new()
        wbm.from_mesh(wear_data)
        wbm.verts.ensure_lookup_table()
        bmesh.ops.delete(wbm, geom=[v for v in wbm.verts if v.index not in joint_verts], context='VERTS')
        for v in wbm.verts:
            v.co = (wear_mesh.matrix_world @ v.co) - pole_world_pos
        wbm.to_mesh(wear_data)
        wbm.free()
        wear_mesh.parent = None
        wear_mesh.matrix_world = Matrix.Identity(4)

        # Bind extracted ball-joint cleanly to robo_root_pole
        wear_mesh.vertex_groups.clear()
        vg_pole = wear_mesh.vertex_groups.new(name='robo_root_pole')
        vg_pole.add(list(range(len(wear_data.vertices))), 1.0, 'REPLACE')

        # Join the studio ball-joint mesh directly onto robo_mesh!
        bpy.ops.object.select_all(action='DESELECT')
        robo_mesh.select_set(True)
        wear_mesh.select_set(True)
        bpy.context.view_layer.objects.active = robo_mesh
        bpy.ops.object.join()
    else:
        bpy.data.objects.remove(wear_mesh, do_unlink=True)

# 3. Keep ONLY robo_root_pole + the robo_*.L bone chain, shifted relative to robo_root_pole origin
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')
keep_names = {'robo_root_pole'} | {b.name for b in arm_obj.data.bones if '.l' in b.name.lower() and 'robo' in b.name.lower()}
for eb in list(arm_obj.data.edit_bones):
    if eb.name not in keep_names:
        arm_obj.data.edit_bones.remove(eb)
for eb in arm_obj.data.edit_bones:
    eb.head = (arm_obj.matrix_world @ eb.head) - pole_world_pos
    eb.tail = (arm_obj.matrix_world @ eb.tail) - pole_world_pos
bpy.ops.object.mode_set(mode='OBJECT')
arm_obj.matrix_world = Matrix.Identity(4)

# Rebind unified mesh to armature
robo_mesh.parent = arm_obj
arm_mod = robo_mesh.modifiers.new(name="Armature", type='ARMATURE')
arm_mod.object = arm_obj

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_skins=True,
    export_apply=False,
)
print(f"EXPORTED_SEALED_ARM={OUT_GLB}")
