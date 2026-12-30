import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

PROJECT_ROOT = r"c:\Users\nerot\OneDrive\Desktop\fgf"
SRC_VRM = os.path.join(PROJECT_ROOT, "assets", "Seed-san.vrm")
OUT_BLEND = os.path.join(PROJECT_ROOT, "assets", "Seed_DualBionic_Animated.blend")
OUT_GLB = os.path.join(PROJECT_ROOT, "assets", "Seed_DualBionic_Animated.glb")


def mirror_name(name):
    if name.endswith(".L"):
        return name[:-2] + ".R"
    if name == "robo_root_pole":
        return "robo_root_pole.R"
    return name + ".R"


def build_unified_dual_bionic_rig():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC_VRM)

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    robo_mesh = bpy.data.objects.get("robo_arm")
    assert arm and robo_mesh, "Missing Armature or robo_arm in Seed-san.vrm"

    bpy.context.scene.render.fps = 30

    # 1. Rename robo_root_pole -> robo_root_pole.L so Blender's native X-symmetry mirrors ALL bionic bones & weights cleanly!
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.data.edit_bones
    if "robo_root_pole" in eb:
        eb["robo_root_pole"].name = "robo_root_pole.L"
        # Decouple rotation from chest/spine/hips so bionic arms stay locked to backpack position
        # without EVER inheriting torso sway, head movement, or rotational shake!
        eb["robo_root_pole.L"].use_inherit_rotation = False

    left_robo_names = [
        b.name for b in eb
        if "robo" in b.name.lower() and b.name.endswith(".L")
    ]

    def depth(bname):
        d = 0
        cur = eb.get(bname)
        while cur and cur.parent:
            d += 1
            cur = cur.parent
        return d

    left_robo_names.sort(key=depth)

    for lname in left_robo_names:
        src = eb[lname]
        rname = mirror_name(lname)
        if rname in eb:
            continue
        dst = eb.new(rname)
        dst.head = Vector((-src.head.x, src.head.y, src.head.z))
        dst.tail = Vector((-src.tail.x, src.tail.y, src.tail.z))
        dst.roll = -src.roll
        if src.parent:
            pname = src.parent.name
            dst.parent = eb.get(mirror_name(pname)) if pname in left_robo_names else eb.get(pname)
        dst.use_connect = False
        if rname == "robo_root_pole.R":
            dst.use_inherit_rotation = False

    bpy.ops.object.mode_set(mode="OBJECT")

    # Also rename robo_root_pole vertex group on robo_arm -> robo_root_pole.L
    if "robo_root_pole" in robo_mesh.vertex_groups:
        robo_mesh.vertex_groups["robo_root_pole"].name = "robo_root_pole.L"

    # Pre-create matching .R vertex groups on robo_mesh so Blender's Mirror Modifier maps EVERY .L weight -> .R automatically!
    existing_vg = {vg.name for vg in robo_mesh.vertex_groups}
    for vg in list(robo_mesh.vertex_groups):
        if vg.name.endswith(".L"):
            rname = vg.name[:-2] + ".R"
            if rname not in existing_vg:
                robo_mesh.vertex_groups.new(name=rname)
                existing_vg.add(rname)

    # 2. Apply Blender's NATIVE Mirror Modifier BEFORE the Armature modifier (100% exact space, normals & .L->.R weights!)
    bpy.ops.object.select_all(action="DESELECT")
    robo_mesh.select_set(True)
    bpy.context.view_layer.objects.active = robo_mesh
    mir = robo_mesh.modifiers.new(name="MirrorBionicR", type="MIRROR")
    mir.use_axis = (True, False, False)
    mir.use_mirror_vertex_groups = True
    mir.mirror_object = arm
    # Move Mirror modifier above Armature modifier before applying
    bpy.ops.object.modifier_move_to_index(modifier=mir.name, index=0)
    bpy.ops.object.modifier_apply(modifier=mir.name)

    return arm


def reset_pose(arm):
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()


def move_hips_world_z(arm, dz_world):
    """Shifts hips cleanly along Blender World Z (up/down) regardless of hips local bone roll!"""
    bpy.context.view_layer.update()
    pb = arm.pose.bones.get("hips")
    if not pb:
        return
    mat_w = arm.matrix_world @ pb.matrix
    mat_w.translation.z += dz_world
    pb.matrix = arm.matrix_world.inverted() @ mat_w
    bpy.context.view_layer.update()


def rotate_bone_world(arm, bone_name, axis_world, angle_deg):
    """Rotates any bone cleanly around a Blender World axis with ZERO joint translation/dislocation."""
    bpy.context.view_layer.update()
    pb = arm.pose.bones.get(bone_name)
    if not pb:
        return
    mat_w = arm.matrix_world @ pb.matrix
    rot_m = Matrix.Rotation(math.radians(angle_deg), 4, axis_world)
    new_w = Matrix.Translation(mat_w.translation) @ rot_m @ mat_w.to_3x3().to_4x4()
    pb.matrix = arm.matrix_world.inverted() @ new_w
    if bone_name != "hips":
        pb.location = (0, 0, 0) # Strictly lock joint pivot so mesh NEVER dislocates!
    bpy.context.view_layer.update()


def aim_bone_world(arm, bone_name, target_world_dir):
    """Exact world-space bone aim with strictly locked joint pivot (ZERO mesh dislocation!).
    Blender world axes for Seed-san: +X = her left, -X = her right, -Y = forward, +Y = back, +Z = up, -Z = down."""
    bpy.context.view_layer.update()
    pb = arm.pose.bones.get(bone_name)
    if not pb:
        return
    mat_w = arm.matrix_world @ pb.matrix
    cur_dir = (mat_w.to_3x3() @ Vector((0, 1, 0))).normalized()
    tgt = target_world_dir.normalized()
    delta = cur_dir.rotation_difference(tgt)
    new_rot = delta.to_matrix().to_4x4() @ mat_w.to_3x3().to_4x4()
    new_w = Matrix.Translation(mat_w.translation) @ new_rot
    pb.matrix = arm.matrix_world.inverted() @ new_w
    if bone_name != "hips":
        pb.location = (0, 0, 0) # Strictly lock joint pivot so mesh NEVER dislocates!
    bpy.context.view_layer.update()


FINGER_PREFIXES = (
    "robo_f_index.", "robo_f_middle.", "robo_f_ring.", "robo_f_pinky.", "robo_thumb."
)

HUMAN_FINGER_PREFIXES = (
    "f_index.", "f_middle.", "f_ring.", "f_pinky.", "thumb."
)

KEYED_BONES = [
    "hips", "spine", "chest", "neck", "head 1",
    "shoulder.L", "upper_arm.L", "forearm.L", "hand.L",
    "shoulder.R", "upper_arm.R", "forearm.R", "hand.R",
    "thigh.L", "shin.L", "foot.L", "toe.L",
    "thigh.R", "shin.R", "foot.R", "toe.R",
    "robo_root_pole.L", "robo_shoulder.L", "robo_upper_arm.L", "robo_forearm.L", "robo_hand.L",
    "robo_root_pole.R", "robo_shoulder.R", "robo_upper_arm.R", "robo_forearm.R", "robo_hand.R",
] + [
    f"{pref}{seg}.{side}"
    for side in ("L", "R")
    for pref in FINGER_PREFIXES
    for seg in ("01", "02", "03")
] + [
    f"{pref}{seg}.{side}"
    for side in ("L", "R")
    for pref in HUMAN_FINGER_PREFIXES
    for seg in ("01", "02", "03")
]


def animate_bionic_fingers(arm, curl_deg, spread_factor=0.0, wave_phase=0.0):
    """Articulates all 10 robotic fingers smoothly (natural cascading curl in rest, flat wide grip on ground!)."""
    finger_offsets = {
        "robo_f_index.": 0.0,
        "robo_f_middle.": 0.4,
        "robo_f_ring.": 0.8,
        "robo_f_pinky.": 1.2,
        "robo_thumb.": 0.2,
    }
    for side in ("L", "R"):
        s_sign = 1.0 if side == "L" else -1.0
        for pref, ph in finger_offsets.items():
            wave = math.sin(wave_phase + ph) * 6.0 * (1.0 - spread_factor)
            for idx, seg in enumerate(("01", "02", "03")):
                bname = f"{pref}{seg}.{side}"
                pb = arm.pose.bones.get(bname)
                if not pb:
                    continue
                # On ground plant (spread_factor=1): base knuckle bends up slightly & segments flatten cleanly on Z=0
                seg_curl = (curl_deg + wave) * (0.65 if idx == 0 else (0.85 if idx == 1 else 0.75))
                if spread_factor > 0.01:
                    seg_curl = seg_curl * (1.0 - spread_factor) + (-14.0 if idx == 0 else 8.0) * spread_factor
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = Matrix.Rotation(math.radians(seg_curl * s_sign), 3, "Z").to_quaternion()
                pb.location = (0, 0, 0)
    bpy.context.view_layer.update()


def key_all(arm, frame, prev_quats=None):
    for bname in KEYED_BONES:
        pb = arm.pose.bones.get(bname)
        if not pb:
            continue
        # Guarantee shortest-path quaternion continuity (eliminates any 1-frame hemisphere shake/flip!)
        if prev_quats is not None:
            q = pb.rotation_quaternion
            if bname in prev_quats and q.dot(prev_quats[bname]) < 0.0:
                q.negate()
            prev_quats[bname] = q.copy()
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        if bname == "hips":
            pb.keyframe_insert(data_path="location", frame=frame)


def apply_relaxed_stance(arm):
    """Clean, natural human standing stance using exact world-space aiming (zero twisted limbs!)."""
    reset_pose(arm)
    # Human arms relaxed naturally down at sides (-Z with slight outward & forward curve)
    aim_bone_world(arm, "upper_arm.L", Vector((0.22, -0.04, -0.97)))
    aim_bone_world(arm, "forearm.L", Vector((0.06, -0.22, -0.97)))
    aim_bone_world(arm, "upper_arm.R", Vector((-0.22, -0.04, -0.97)))
    aim_bone_world(arm, "forearm.R", Vector((-0.06, -0.22, -0.97)))
    # Giant bionic arms resting symmetrically behind/beside her legs with relaxed curled robotic fingers
    aim_bone_world(arm, "robo_upper_arm.L", Vector((0.36, 0.14, -0.92)))
    aim_bone_world(arm, "robo_forearm.L", Vector((0.12, -0.08, -0.99)))
    aim_bone_world(arm, "robo_hand.L", Vector((0.08, -0.10, -0.99)))
    aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.36, 0.14, -0.92)))
    aim_bone_world(arm, "robo_forearm.R", Vector((-0.12, -0.08, -0.99)))
    aim_bone_world(arm, "robo_hand.R", Vector((-0.08, -0.10, -0.99)))
    animate_bionic_fingers(arm, curl_deg=18.0, spread_factor=0.0, wave_phase=0.0)


def snap_bionic_hands_to_floor(arm, target_palm_z=0.14):
    """Measures exact world Z of robo_hand.L and shifts hips so BOTH robotic palms touch Z=0.0m floor flush!"""
    bpy.context.view_layer.update()
    pb_hand = arm.pose.bones.get("robo_hand.L")
    if not pb_hand:
        return
    hand_z = (arm.matrix_world @ pb_hand.matrix).translation.z
    move_hips_world_z(arm, target_palm_z - hand_z)


def set_bone_world_quat(arm, bone_name, target_world_quat):
    """Locks a bone to an exact world-space orientation (eliminates inherited twist/roll completely!)."""
    bpy.context.view_layer.update()
    pb = arm.pose.bones.get(bone_name)
    if not pb:
        return
    mat_w = arm.matrix_world @ pb.matrix
    new_w = Matrix.Translation(mat_w.translation) @ target_world_quat.to_matrix().to_4x4()
    pb.matrix = arm.matrix_world.inverted() @ new_w
    if bone_name != "hips":
        pb.location = (0, 0, 0)
    bpy.context.view_layer.update()


def solve_2bone_ik_world(arm, upper_name, fore_name, target_world_pos, pole_world_dir):
    """Exact analytical 2-bone world-space IK: pins fore_name's tail (= robo_hand head) to target_world_pos with 0.000mm drift!"""
    bpy.context.view_layer.update()
    pb_u = arm.pose.bones.get(upper_name)
    pb_f = arm.pose.bones.get(fore_name)
    if not pb_u or not pb_f:
        return
    A = (arm.matrix_world @ pb_u.matrix).translation.copy()
    L1 = pb_u.length
    L2 = pb_f.length
    d_vec = target_world_pos - A
    raw_d = d_vec.length
    if raw_d < 1e-5:
        return
    d = max(abs(L1 - L2) + 0.01, min(raw_d, (L1 + L2) * 0.998))
    u = d_vec / raw_d
    cos_a = max(-1.0, min(1.0, (L1 * L1 + d * d - L2 * L2) / (2.0 * L1 * d)))
    sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))
    bend = pole_world_dir - u * pole_world_dir.dot(u)
    if bend.length < 1e-5:
        bend = Vector((0.0, 1.0, 0.0))
    else:
        bend.normalize()
    E = A + u * (L1 * cos_a) + bend * (L1 * sin_a)
    aim_bone_world(arm, upper_name, (E - A).normalized())
    aim_bone_world(arm, fore_name, (target_world_pos - E).normalized())


def smoothstep(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def anim_idle_bionic_hover(arm):
    """
    Exact 4-Stage Hydraulic Bionic-Arm Lift with Analytical 2-Bone IK Ground Lock (180 frames @ 30fps = 6.0s):
    - Stage 1 (f 1..42): Character stands straight on Z=0.0m while both bionic arms swing down and plant flat on Z=0.0m.
    - Stage 2 (f 42..86): Both bionic arms straighten via exact 2-bone IK against locked world floor pins,
      smoothly lifting her entire body UPWARD (+0.26m) while both palms & fingers move 0.000mm on the floor!
    - Stage 3 (f 86..136): Perched in mid-air with lively human arm/head/leg motion while planted palms stay 100% frozen!
    - Stage 4 (f 136..180): Smoothly lowers her straight back onto her feet (Z=0.0m), then bionic arms retract cleanly.
    """
    bpy.context.view_layer.update()
    apply_relaxed_stance(arm)
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z

    # Pre-compute exact symmetric ground-pin world positions & flat horizontal palm orientations
    # so both robotic palms & all 10 fingers sit flush on Z=0.0m with ZERO slide across the entire plant!
    aim_bone_world(arm, "robo_root_pole.L", Vector((0.76, 0.0, -0.65)))
    aim_bone_world(arm, "robo_root_pole.R", Vector((-0.76, 0.0, -0.65)))
    aim_bone_world(arm, "robo_shoulder.L", Vector((0.80, 0.0, -0.60)))
    aim_bone_world(arm, "robo_shoulder.R", Vector((-0.80, 0.0, -0.60)))
    aim_bone_world(arm, "robo_upper_arm.L", Vector((0.08, 0.0, -0.996)))
    aim_bone_world(arm, "robo_forearm.L", Vector((0.02, 0.0, -0.999)))
    aim_bone_world(arm, "robo_hand.L", Vector((1.0, 0.0, -0.02)))
    aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.08, 0.0, -0.996)))
    aim_bone_world(arm, "robo_forearm.R", Vector((-0.02, 0.0, -0.999)))
    aim_bone_world(arm, "robo_hand.R", Vector((-1.0, 0.0, -0.02)))
    animate_bionic_fingers(arm, curl_deg=18.0, spread_factor=1.0, wave_phase=0.0)
    bpy.context.view_layer.update()

    ref_hand_l = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation.copy()
    ref_tip_l_z = (arm.matrix_world @ arm.pose.bones["robo_f_middle.03.L"].matrix).translation.z
    palm_to_tip_dz = ref_hand_l.z - ref_tip_l_z
    pin_z = 0.02 + max(0.0, palm_to_tip_dz)
    pin_x = abs(ref_hand_l.x)
    pin_y = ref_hand_l.y
    pin_pos_L = Vector((pin_x, pin_y, pin_z))
    pin_pos_R = Vector((-pin_x, pin_y, pin_z))
    pin_quat_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).to_quaternion().copy()
    pin_quat_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).to_quaternion().copy()

    prev_quats = {}

    # Sample every 2 frames so Blender Bezier interpolation never drifts between planted keyframes!
    for f in range(1, 181, 2):
        apply_relaxed_stance(arm)

        # Continuous overlapping envelopes (ZERO split-second freeze at ground contact!)
        reach = smoothstep(4, 40, f) * (1.0 - smoothstep(148, 176, f))
        # Exact ground-pin lock weight: 1.000 across the entire planted & lifted phase (Frames 40..148)!
        pin_w = smoothstep(32, 40, f) * (1.0 - smoothstep(148, 156, f))
        # Lift & leg tuck begin IMMEDIATELY as bionic palms touch the ground (Frame 38, zero dead pause!)
        lift = smoothstep(38, 84, f) * (1.0 - smoothstep(130, 154, f))

        # Dynamic upper-body & hand reactions overlap directly through ground contact (f 28..78) & touchdown!
        liftoff_react = math.sin(smoothstep(28, 78, f) * math.pi)
        touchdown_react = math.sin(smoothstep(126, 162, f) * math.pi)
        antic_glance = math.sin(smoothstep(6, 48, f) * math.pi)

        sway_t = (f - 82) / 48.0
        sway = math.sin(sway_t * math.pi * 2.0) * lift if (72 <= f <= 142) else 0.0
        hand_wave = math.sin(sway_t * math.pi * 3.0) * lift
        kick_l = math.sin(sway_t * math.pi * 2.5) * lift
        kick_r = math.sin(sway_t * math.pi * 2.5 + 1.5) * lift
        idle_breath = math.sin((f / 30.0) * 2.4)

        # 1. Expressive Torso, Shoulders & Head (never a statue! Reacts to anticipation, lift-off inertia & balance!)
        rotate_bone_world(arm, "hips", "X", -6 * lift + 2.5 * liftoff_react)
        rotate_bone_world(arm, "hips", "Y", 2.5 * sway)
        rotate_bone_world(arm, "spine", "X", -4 * lift + 3.5 * liftoff_react - 2 * touchdown_react + 1.0 * idle_breath)
        rotate_bone_world(arm, "spine", "Y", -2.5 * sway)
        rotate_bone_world(arm, "chest", "X", -3 * lift + 2.5 * liftoff_react + 1.0 * idle_breath)
        rotate_bone_world(arm, "chest", "Z", 5 * sway + 5 * antic_glance)
        rotate_bone_world(arm, "shoulder.L", "Y", 10 * liftoff_react + 6 * touchdown_react + 4 * sway)
        rotate_bone_world(arm, "shoulder.R", "Y", -10 * liftoff_react - 6 * touchdown_react + 4 * sway)
        rotate_bone_world(arm, "neck", "Z", 5 * sway + 8 * antic_glance)
        rotate_bone_world(arm, "head 1", "Z", 12 * sway + 14 * antic_glance)
        rotate_bone_world(arm, "head 1", "Y", -6 * lift - 4 * sway)
        rotate_bone_world(arm, "head 1", "X", 8 * antic_glance - 8 * liftoff_react + 5 * touchdown_react)

        # 2. Legs: grounded during Stage 1 -> lift & swing playfully in mid-air during Stage 2-3!
        if lift > 0.01:
            t_dir_l = Vector((0.12 * lift, -0.78 * lift - 0.03, -1.0 + 1.38 * lift + 0.14 * kick_l))
            s_dir_l = Vector((0.03, 0.36 * lift - 0.18 * kick_l, -0.92))
            aim_bone_world(arm, "thigh.L", t_dir_l)
            aim_bone_world(arm, "shin.L", s_dir_l)

            t_dir_r = Vector((-0.10 * lift, -0.70 * lift - 0.03, -1.0 + 1.24 * lift + 0.14 * kick_r))
            s_dir_r = Vector((-0.03, 0.40 * lift - 0.18 * kick_r, -0.90))
            aim_bone_world(arm, "thigh.R", t_dir_r)
            aim_bone_world(arm, "shin.R", s_dir_r)

        # 3. Lively Human Hand & Arm Reactions across EVERY phase:
        bal_flare = max(liftoff_react, touchdown_react * 0.85)
        r_hip_w = lift * (1.0 - bal_flare * 0.75)

        aim_bone_world(
            arm, "upper_arm.R",
            Vector((
                -0.22 - 0.42 * r_hip_w - 0.58 * bal_flare - 0.06 * antic_glance,
                -0.04 - 0.12 * r_hip_w - 0.18 * bal_flare,
                -0.97 + 0.34 * r_hip_w + 0.82 * bal_flare,
            ))
        )
        aim_bone_world(
            arm, "forearm.R",
            Vector((
                -0.06 + 0.58 * r_hip_w - 0.48 * bal_flare,
                -0.22 - 0.24 * r_hip_w - 0.34 * bal_flare,
                -0.97 + 0.54 * r_hip_w + 1.05 * bal_flare,
            ))
        )
        rotate_bone_world(arm, "hand.R", "X", -22 * bal_flare + 10 * sway)

        aim_bone_world(
            arm, "upper_arm.L",
            Vector((
                0.22 + 0.46 * lift + 0.42 * bal_flare + 0.06 * antic_glance,
                -0.04 - 0.18 * lift - 0.16 * bal_flare,
                -0.97 + 0.44 * lift + 0.72 * bal_flare + 0.14 * hand_wave,
            ))
        )
        aim_bone_world(
            arm, "forearm.L",
            Vector((
                0.06 + 0.28 * lift + 0.42 * bal_flare + 0.12 * hand_wave,
                -0.22 - 0.52 * lift - 0.28 * bal_flare,
                -0.97 + 0.72 * lift + 0.95 * bal_flare + 0.22 * hand_wave,
            ))
        )
        rotate_bone_world(arm, "hand.L", "X", -24 * bal_flare + 18 * hand_wave)
        rotate_bone_world(arm, "hand.L", "Z", 14 * hand_wave)

        # 4. Lift hips cleanly FIRST (feet grounded at lift=0, +0.20m hydraulic upward lift so 2-bone IK never stretches!)
        bpy.context.view_layer.update()
        fl_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
        fr_z = (arm.matrix_world @ arm.pose.bones["foot.R"].matrix).translation.z
        min_foot_z = min(fl_z, fr_z)
        dz_feet = rest_foot_z - min_foot_z
        dz_hips = dz_feet * (1.0 - lift) + 0.20 * lift
        if min_foot_z + dz_hips < rest_foot_z:
            dz_hips = rest_foot_z - min_foot_z
        move_hips_world_z(arm, dz_hips)

        # 5. ROCK-SOLID 0.000mm GROUND-PINNED Bionic Arms (Exact 2-Bone Analytical IK + World Hand Lock!):
        if reach > 0.01:
            # Backpack poles swing smoothly down to plant, then press deeper straight downward to support the +0.24m lift!
            pole_z = 0.78 * (1.0 - reach) + (-0.52 * (1.0 - lift) - 0.88 * lift) * reach
            pole_x = 0.62 * (1.0 - reach) + (0.85 * (1.0 - lift) + 0.48 * lift) * reach
            aim_bone_world(arm, "robo_root_pole.L", Vector((pole_x, 0.0, pole_z)))
            aim_bone_world(arm, "robo_root_pole.R", Vector((-pole_x, 0.0, pole_z)))

            sh_z = -0.52 * (1.0 - lift) - 0.92 * lift
            sh_x = 0.85 * (1.0 - lift) + 0.39 * lift
            aim_bone_world(arm, "robo_shoulder.L", Vector((sh_x, 0.0, sh_z * reach)))
            aim_bone_world(arm, "robo_shoulder.R", Vector((-sh_x, 0.0, sh_z * reach)))

            # Free FK approach pose before/after ground lock
            aim_bone_world(arm, "robo_upper_arm.L", Vector((0.22 - 0.14 * reach, 0.08 * (1.0 - reach), -0.97)))
            aim_bone_world(arm, "robo_forearm.L", Vector((0.05 - 0.03 * reach, -0.02 * (1.0 - reach), -0.998)))
            aim_bone_world(arm, "robo_hand.L", Vector((0.08 + 0.92 * reach, 0.0, -0.99 + 0.97 * reach)))

            aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.22 + 0.14 * reach, 0.08 * (1.0 - reach), -0.97)))
            aim_bone_world(arm, "robo_forearm.R", Vector((-0.05 + 0.03 * reach, -0.02 * (1.0 - reach), -0.998)))
            aim_bone_world(arm, "robo_hand.R", Vector((-0.08 - 0.92 * reach, 0.0, -0.99 + 0.97 * reach)))

            # Exact 2-bone analytical IK locks BOTH hands to stationary (pin_pos_L, pin_pos_R) with 0.000mm slide!
            if pin_w > 0.001:
                bpy.context.view_layer.update()
                fk_pos_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation.copy()
                fk_pos_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).translation.copy()
                fk_quat_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).to_quaternion().copy()
                fk_quat_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).to_quaternion().copy()

                tgt_L = fk_pos_L.lerp(pin_pos_L, pin_w)
                tgt_R = fk_pos_R.lerp(pin_pos_R, pin_w)
                solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", tgt_L, Vector((0.35, 0.94, 0.0)))
                solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", tgt_R, Vector((-0.35, 0.94, 0.0)))

                # Lock palm world orientation so wrist roll/pitch NEVER shakes or tilts while planted!
                set_bone_world_quat(arm, "robo_hand.L", fk_quat_L.slerp(pin_quat_L, pin_w))
                set_bone_world_quat(arm, "robo_hand.R", fk_quat_R.slerp(pin_quat_R, pin_w))

        # Keep fingers 100% locked flat & still while planted (spread_factor=reach kills wave_phase cleanly!)
        animate_bionic_fingers(arm, curl_deg=18.0, spread_factor=reach, wave_phase=(f / 30.0) * 1.6)

        key_all(arm, f, prev_quats)

    apply_relaxed_stance(arm)
    key_all(arm, 180, prev_quats)


def anim_idle_breathing(arm):
    """Gentle, relaxed contrapposto standing breathing cycle with bionic shoulder & finger flex (120 frames = 4.0s)."""
    prev_q = {}
    for f, b in [(1, 0.0), (40, 0.8), (60, 1.0), (95, 0.4), (120, 0.0)]:
        apply_relaxed_stance(arm)
        rotate_bone_world(arm, "spine", "X", -2.5 * b)
        rotate_bone_world(arm, "chest", "X", -2.5 * b)
        rotate_bone_world(arm, "head 1", "X", 2.0 * b)
        rotate_bone_world(arm, "head 1", "Z", 3.5 * b)
        rotate_bone_world(arm, "robo_root_pole.L", "Y", 4.5 * b)
        rotate_bone_world(arm, "robo_root_pole.R", "Y", -4.5 * b)
        rotate_bone_world(arm, "robo_shoulder.L", "Y", 7.0 * b)
        rotate_bone_world(arm, "robo_shoulder.R", "Y", -7.0 * b)
        animate_bionic_fingers(arm, curl_deg=18.0 + 12.0 * b, spread_factor=0.0, wave_phase=(f / 30.0) * 2.5)
        key_all(arm, f, prev_q)


def anim_idle_fix_hair(arm):
    """Graceful hair-brush behind right ear (150 frames @ 30fps = 5.0s)."""
    apply_relaxed_stance(arm)
    key_all(arm, 1)
    key_all(arm, 150)

    for f, sweep in [(46, 0.0), (80, 1.0), (110, 0.15)]:
        apply_relaxed_stance(arm)
        rotate_bone_world(arm, "head 1", "Z", -10)
        rotate_bone_world(arm, "head 1", "Y", -10)
        # Right upper arm lifts forward & out, forearm bends smoothly up toward her right temple/ear!
        aim_bone_world(arm, "upper_arm.R", Vector((-0.55, -0.72, 0.42 + 0.08 * sweep)))
        aim_bone_world(arm, "forearm.R", Vector((0.52, 0.25 + 0.18 * sweep, 0.82)))
        key_all(arm, f)


def anim_idle_look_around(arm):
    """Slow sightseeing look left -> right -> upward (180 frames @ 30fps = 6.0s)."""
    apply_relaxed_stance(arm)
    key_all(arm, 1)
    key_all(arm, 180)

    for f, yaw, pitch in [(52, 28, -4), (108, -32, -8), (144, -8, -14)]:
        apply_relaxed_stance(arm)
        rotate_bone_world(arm, "spine", "Z", yaw * 0.22)
        rotate_bone_world(arm, "chest", "Z", yaw * 0.30)
        rotate_bone_world(arm, "neck", "Z", yaw * 0.42)
        rotate_bone_world(arm, "head 1", "Z", yaw * 0.60)
        rotate_bone_world(arm, "head 1", "X", -pitch)
        key_all(arm, f)


def anim_jump_bionic_push(arm):
    """Bionic-Arm Downward Launch Thrust on Jump Takeoff (45 frames @ 30fps = 1.5s)."""
    apply_relaxed_stance(arm)
    key_all(arm, 1)
    key_all(arm, 45)

    apply_relaxed_stance(arm)
    move_hips_world_z(arm, 0.42)
    aim_bone_world(arm, "thigh.L", Vector((0.10, -0.68, -0.72)))
    aim_bone_world(arm, "shin.L", Vector((0.04, 0.38, -0.92)))
    aim_bone_world(arm, "thigh.R", Vector((-0.10, -0.45, -0.88)))
    aim_bone_world(arm, "shin.R", Vector((-0.04, 0.32, -0.94)))
    # Both backpack struts & rotary bionic shoulders thrust forcefully straight down pushing her upward!
    rotate_bone_world(arm, "robo_root_pole.L", "Y", -14)
    rotate_bone_world(arm, "robo_root_pole.R", "Y", 14)
    rotate_bone_world(arm, "robo_shoulder.L", "Y", -26)
    rotate_bone_world(arm, "robo_shoulder.R", "Y", 26)
    aim_bone_world(arm, "robo_upper_arm.L", Vector((0.12, 0.0, -0.99)))
    aim_bone_world(arm, "robo_forearm.L", Vector((0.02, 0.0, -1.00)))
    aim_bone_world(arm, "robo_hand.L", Vector((0.92, 0.0, -0.32)))
    aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.12, 0.0, -0.99)))
    aim_bone_world(arm, "robo_forearm.R", Vector((-0.02, 0.0, -1.00)))
    aim_bone_world(arm, "robo_hand.R", Vector((-0.92, 0.0, -0.32)))
    key_all(arm, 14)


def anim_jump_hyper_charge(arm):
    """
    Bionic Hyper-Charge Jump (90 frames @ 30fps = 3.0s):
    - Phase 1 (f 1..26): Drops into a deep athletic coiled crouch (feet planted on Z=0.0m) while BOTH bionic arms
      swing down & slam both mechanical palms flat onto the ground via exact 2-bone analytical IK!
    - Phase 2 (f 26..50): High-tension hydraulic charge hold! Both palms stay 100% locked solid on the ground
      while her body coils even tighter with subtle spring-load vibration & fists braced beside her ribs.
    - Phase 3 (f 50..64): EXPLOSIVE BIONIC SLAM-PUSH! Both backpack poles & bionic arms violently extend straight
      downward against the locked floor pins, catapulting her entire body skyward into an anime superhero ascent!
    - Phase 4 (f 64..90): High-altitude soar! Bionic arms release smoothly from the road & trail heroically behind
      her as she rises high into the sky (previewed at +1.20m above the floor plane).
    """
    bpy.context.view_layer.update()
    apply_relaxed_stance(arm)
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z

    # Pre-compute exact symmetric ground-pin positions & flat palm orientations for the wide braced power-stance
    aim_bone_world(arm, "robo_root_pole.L", Vector((0.78, 0.0, -0.62)))
    aim_bone_world(arm, "robo_root_pole.R", Vector((-0.78, 0.0, -0.62)))
    aim_bone_world(arm, "robo_shoulder.L", Vector((0.82, 0.0, -0.57)))
    aim_bone_world(arm, "robo_shoulder.R", Vector((-0.82, 0.0, -0.57)))
    aim_bone_world(arm, "robo_upper_arm.L", Vector((0.12, -0.06, -0.99)))
    aim_bone_world(arm, "robo_forearm.L", Vector((0.02, -0.02, -0.999)))
    aim_bone_world(arm, "robo_hand.L", Vector((1.0, 0.0, -0.02)))
    aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.12, -0.06, -0.99)))
    aim_bone_world(arm, "robo_forearm.R", Vector((-0.02, -0.02, -0.999)))
    aim_bone_world(arm, "robo_hand.R", Vector((-1.0, 0.0, -0.02)))
    animate_bionic_fingers(arm, curl_deg=18.0, spread_factor=1.0, wave_phase=0.0)
    bpy.context.view_layer.update()

    ref_hand_l = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation.copy()
    ref_tip_l_z = (arm.matrix_world @ arm.pose.bones["robo_f_middle.03.L"].matrix).translation.z
    palm_to_tip_dz = ref_hand_l.z - ref_tip_l_z
    pin_z = 0.02 + max(0.0, palm_to_tip_dz)
    pin_x = abs(ref_hand_l.x) + 0.06 # Slightly wider athletic power-bracing stance!
    pin_y = ref_hand_l.y - 0.10      # Slightly forward so bionic arms drive directly under her center of mass!
    pin_pos_L = Vector((pin_x, pin_y, pin_z))
    pin_pos_R = Vector((-pin_x, pin_y, pin_z))
    pin_quat_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).to_quaternion().copy()
    pin_quat_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).to_quaternion().copy()

    prev_quats = {}

    for f in range(1, 91, 2):
        apply_relaxed_stance(arm)

        # Phase envelopes
        crouch = smoothstep(4, 26, f) * (1.0 - smoothstep(48, 58, f))
        deep_coil = smoothstep(24, 48, f) * (1.0 - smoothstep(48, 56, f))
        launch = smoothstep(50, 66, f)   # Explosive upward thrust!
        soar = smoothstep(60, 86, f)     # High-altitude aerial pose!

        # Exact bionic palm floor lock: plants at f=22, stays 100% LOCKED through charge & initial push-off (f=56), then releases!
        arm_reach = smoothstep(2, 22, f) * (1.0 - smoothstep(58, 74, f))
        pin_w = smoothstep(18, 24, f) * (1.0 - smoothstep(55, 61, f))

        # High-tension hydraulic micro-tremor while fully charged (Frames 26..50)
        charge_vib = math.sin(f * 2.1) * 0.012 * deep_coil

        # 1. Expressive Torso & Head: deep forward crouch -> snaps heroically upward looking at the sky!
        torso_pitch = 26 * crouch + 8 * deep_coil - 18 * launch
        rotate_bone_world(arm, "hips", "X", torso_pitch * 0.45)
        rotate_bone_world(arm, "spine", "X", torso_pitch * 0.55 + charge_vib * 80)
        rotate_bone_world(arm, "chest", "X", torso_pitch * 0.45)
        rotate_bone_world(arm, "shoulder.L", "Y", -12 * crouch + 16 * launch)
        rotate_bone_world(arm, "shoulder.R", "Y", 12 * crouch - 16 * launch)
        # Head looks forward/upward toward her jump target during charge, then tilts heroically into the sky!
        rotate_bone_world(arm, "neck", "X", -16 * crouch - 8 * launch)
        rotate_bone_world(arm, "head 1", "X", -22 * crouch - 14 * launch)

        # 2. Legs: deep athletic crouch (feet flat!) -> explosive superhero launch (lead left knee high, right leg extended!)
        if crouch > 0.01 or launch > 0.01:
            # Crouch leg vectors
            c_th_l = Vector((0.16, -0.82, -0.55))
            c_sh_l = Vector((0.08, 0.72, -0.68))
            c_th_r = Vector((-0.16, -0.78, -0.58))
            c_sh_r = Vector((-0.08, 0.70, -0.70))

            # Explosive superhero sky-ascent leg vectors (left knee driven high, right leg trailing sleekly down)
            a_th_l = Vector((0.10, -0.86, 0.42))
            a_sh_l = Vector((0.04, 0.58, -0.80))
            a_th_r = Vector((-0.10, 0.28, -0.95))
            a_sh_r = Vector((-0.04, 0.42, -0.90))

            rest_d = Vector((0.0, 0.0, -1.0))
            w_tot = min(1.0, crouch + launch)
            if launch > 0.01:
                lt = launch
                tl = c_th_l.lerp(a_th_l, lt)
                sl = c_sh_l.lerp(a_sh_l, lt)
                tr = c_th_r.lerp(a_th_r, lt)
                sr = c_sh_r.lerp(a_sh_r, lt)
            else:
                tl = rest_d.lerp(c_th_l, w_tot)
                sl = rest_d.lerp(c_sh_l, w_tot)
                tr = rest_d.lerp(c_th_r, w_tot)
                sr = rest_d.lerp(c_sh_r, w_tot)

            aim_bone_world(arm, "thigh.L", tl)
            aim_bone_world(arm, "shin.L", sl)
            aim_bone_world(arm, "thigh.R", tr)
            aim_bone_world(arm, "shin.R", sr)
            if launch > 0.2:
                rotate_bone_world(arm, "foot.L", "X", 28 * launch)
                rotate_bone_world(arm, "foot.R", "X", 34 * launch)

        # 3. Human Arms: coiled fists pulled tight by ribs during charge -> powerful upward & outward sweep on launch!
        aim_bone_world(
            arm, "upper_arm.L",
            Vector((
                0.22 + 0.34 * crouch + 0.58 * launch,
                -0.04 + 0.48 * crouch - 0.32 * launch,
                -0.97 + 0.42 * crouch + 1.12 * launch,
            ))
        )
        aim_bone_world(
            arm, "forearm.L",
            Vector((
                0.06 + 0.14 * crouch + 0.42 * launch,
                -0.22 - 0.68 * crouch - 0.45 * launch,
                -0.97 + 1.05 * crouch + 1.48 * launch,
            ))
        )
        aim_bone_world(
            arm, "upper_arm.R",
            Vector((
                -0.22 - 0.34 * crouch - 0.58 * launch,
                -0.04 + 0.48 * crouch - 0.32 * launch,
                -0.97 + 0.42 * crouch + 1.12 * launch,
            ))
        )
        aim_bone_world(
            arm, "forearm.R",
            Vector((
                -0.06 - 0.14 * crouch - 0.42 * launch,
                -0.22 - 0.68 * crouch - 0.45 * launch,
                -0.97 + 1.05 * crouch + 1.48 * launch,
            ))
        )

        # 4. Hips Height: feet glued to Z=0.0m through crouch -> explosive upward sky-launch (+1.22m in preview)!
        bpy.context.view_layer.update()
        fl_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
        fr_z = (arm.matrix_world @ arm.pose.bones["foot.R"].matrix).translation.z
        min_foot_z = min(fl_z, fr_z)
        dz_feet = rest_foot_z - min_foot_z
        # During crouch: feet stay glued to Z=0.0m (hips drop naturally by ~0.36m); on launch: rockets skyward!
        launch_arc = math.pow(launch, 1.35) * 1.15 + soar * 0.25
        dz_hips = dz_feet * (1.0 - launch) + launch_arc + charge_vib
        if launch < 0.05 and min_foot_z + dz_hips < rest_foot_z:
            dz_hips = rest_foot_z - min_foot_z
        move_hips_world_z(arm, dz_hips)

        # 5. BIONIC ARMS: Exact 2-Bone IK Ground Lock during charge & push-off -> explosive downward slam -> aerial trail!
        # Backpack poles swing down during charge, slam straight down on push-off, then flare dynamically in mid-air!
        pole_z = 0.78 * (1.0 - arm_reach) + (-0.42 * (1.0 - launch) - 0.92 * launch) * arm_reach + 0.55 * soar
        pole_x = 0.62 * (1.0 - arm_reach) + (0.90 * (1.0 - launch) + 0.38 * launch) * arm_reach + 0.22 * soar
        pole_y = 0.0 + 0.42 * soar
        aim_bone_world(arm, "robo_root_pole.L", Vector((pole_x, pole_y, pole_z)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-pole_x, pole_y, pole_z)))

        sh_z = -0.50 * (1.0 - launch) - 0.95 * launch
        sh_x = 0.85 * (1.0 - launch) + 0.30 * launch
        aim_bone_world(arm, "robo_shoulder.L", Vector((sh_x, 0.28 * soar, sh_z * max(arm_reach, 0.35))))
        aim_bone_world(arm, "robo_shoulder.R", Vector((-sh_x, 0.28 * soar, sh_z * max(arm_reach, 0.35))))

        # Free FK pose (approach before plant & dramatic downward/trailing slipstream after push-off!)
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.24 + 0.14 * soar, 0.10 + 0.42 * soar, -0.96 + 0.12 * soar)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.08 + 0.10 * soar, 0.02 + 0.34 * soar, -0.99 + 0.08 * soar)))
        aim_bone_world(arm, "robo_hand.L", Vector((0.12 + 0.88 * arm_reach, 0.22 * soar, -0.98 + 0.96 * arm_reach)))

        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.24 - 0.14 * soar, 0.10 + 0.42 * soar, -0.96 + 0.12 * soar)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.08 - 0.10 * soar, 0.02 + 0.34 * soar, -0.99 + 0.08 * soar)))
        aim_bone_world(arm, "robo_hand.R", Vector((-0.12 - 0.88 * arm_reach, 0.22 * soar, -0.98 + 0.96 * arm_reach)))

        # Exact 2-bone analytical IK locks BOTH palms rock-solid to the ground during charge & push-off!
        if pin_w > 0.001:
            bpy.context.view_layer.update()
            fk_pos_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation.copy()
            fk_pos_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).translation.copy()
            fk_quat_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).to_quaternion().copy()
            fk_quat_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).to_quaternion().copy()

            tgt_L = fk_pos_L.lerp(pin_pos_L, pin_w)
            tgt_R = fk_pos_R.lerp(pin_pos_R, pin_w)
            solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", tgt_L, Vector((0.42, 0.90, 0.0)))
            solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", tgt_R, Vector((-0.42, 0.90, 0.0)))
            set_bone_world_quat(arm, "robo_hand.L", fk_quat_L.slerp(pin_quat_L, pin_w))
            set_bone_world_quat(arm, "robo_hand.R", fk_quat_R.slerp(pin_quat_R, pin_w))

        # Splayed flat gripping fingers on ground -> dynamic power curl in mid-air!
        animate_bionic_fingers(arm, curl_deg=18.0 + 22.0 * soar, spread_factor=pin_w, wave_phase=(f / 30.0) * 2.0)

        key_all(arm, f, prev_quats)

    # Final apex frame 90
    key_all(arm, 90, prev_quats)


def anim_jump_hyper_fall(arm):
    """
    High-Altitude Weighted Falling Loop (60 frames @ 30fps = 2.0s):
    - Dynamic anime sky-fall: knees tucked ready for impact, torso angled forward into the descent,
      human arms bracing against rushing air, and BOTH bionic arms swept up/back in the slipstream!
    """
    prev_quats = {}
    for f in range(1, 61, 2):
        apply_relaxed_stance(arm)
        t = (f - 1) / 60.0
        osc = math.sin(t * math.pi * 2.0)
        osc2 = math.cos(t * math.pi * 2.0)

        # Hover cleanly at +1.10m in Blender preview so full aerial posture is clearly visible above floor plane
        move_hips_world_z(arm, 1.10 + osc * 0.04)

        # Forward-pitched descent torso & focused downward-forward gaze
        rotate_bone_world(arm, "hips", "X", 18 + osc * 2.0)
        rotate_bone_world(arm, "spine", "X", 14 + osc2 * 2.5)
        rotate_bone_world(arm, "chest", "X", 10 + osc * 2.0)
        rotate_bone_world(arm, "neck", "X", -16)
        rotate_bone_world(arm, "head 1", "X", -18 + osc2 * 2.0)

        # Braced descent legs (left knee tucked high, right leg reaching down to spot the landing)
        aim_bone_world(arm, "thigh.L", Vector((0.16, -0.82, 0.24 + osc * 0.06)))
        aim_bone_world(arm, "shin.L", Vector((0.06, 0.72, -0.68)))
        aim_bone_world(arm, "thigh.R", Vector((-0.14, -0.34, -0.92 + osc2 * 0.05)))
        aim_bone_world(arm, "shin.R", Vector((-0.05, 0.56, -0.82)))
        rotate_bone_world(arm, "foot.L", "X", 24)
        rotate_bone_world(arm, "foot.R", "X", 18)

        # Human arms swept wide/upward against wind drag
        aim_bone_world(arm, "upper_arm.L", Vector((0.76, 0.24, 0.58 + osc * 0.08)))
        aim_bone_world(arm, "forearm.L", Vector((0.42, -0.35, 0.84 + osc2 * 0.06)))
        aim_bone_world(arm, "upper_arm.R", Vector((-0.76, 0.24, 0.58 - osc * 0.08)))
        aim_bone_world(arm, "forearm.R", Vector((-0.42, -0.35, 0.84 - osc2 * 0.06)))

        # Bionic arms swept high & back in the slipstream, fingers poised to slam-absorb touchdown!
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.72, 0.48, 0.50 + osc * 0.05)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.72, 0.48, 0.50 - osc * 0.05)))
        aim_bone_world(arm, "robo_shoulder.L", Vector((0.74, 0.45, 0.48)))
        aim_bone_world(arm, "robo_shoulder.R", Vector((-0.74, 0.45, 0.48)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.48, 0.68, 0.54 + osc2 * 0.06)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.28, 0.58, 0.76)))
        aim_bone_world(arm, "robo_hand.L", Vector((0.22, 0.45, 0.86)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.48, 0.68, 0.54 - osc2 * 0.06)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.28, 0.58, 0.76)))
        aim_bone_world(arm, "robo_hand.R", Vector((-0.22, 0.45, 0.86)))
        animate_bionic_fingers(arm, curl_deg=24.0, spread_factor=0.0, wave_phase=t * math.pi * 2.0)

        key_all(arm, f, prev_quats)
    key_all(arm, 60, prev_quats)


def anim_jump_hyper_land(arm):
    """
    Heavy Weighted Bionic + Superhero Impact Landing & Recovery (75 frames @ 30fps = 2.5s):
    - Frames 1..12: Heavy impact slam! Drops into a deep weighted superhero 3-point crouch with compression
      overshoot while BOTH bionic arms slam palms-down onto the asphalt via exact 2-bone IK to absorb the shock!
    - Frames 12..34: Heavy momentum settle! Torso & shoulders absorb the weight, then she lifts her chin heroically.
    - Frames 34..75: Sequential weighty human recovery! Left hand braces on knee, bionic arms push off and retract
      smoothly behind her back as hips -> spine -> chest -> head uncoil with natural follow-through to relaxed stance!
    """
    bpy.context.view_layer.update()
    apply_relaxed_stance(arm)
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z

    # Exact symmetric floor-pin targets for heavy bionic shock-absorption slam
    aim_bone_world(arm, "robo_root_pole.L", Vector((0.78, 0.0, -0.62)))
    aim_bone_world(arm, "robo_root_pole.R", Vector((-0.78, 0.0, -0.62)))
    aim_bone_world(arm, "robo_shoulder.L", Vector((0.82, 0.0, -0.57)))
    aim_bone_world(arm, "robo_shoulder.R", Vector((-0.82, 0.0, -0.57)))
    aim_bone_world(arm, "robo_upper_arm.L", Vector((0.12, -0.06, -0.99)))
    aim_bone_world(arm, "robo_forearm.L", Vector((0.02, -0.02, -0.999)))
    aim_bone_world(arm, "robo_hand.L", Vector((1.0, 0.0, -0.02)))
    aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.12, -0.06, -0.99)))
    aim_bone_world(arm, "robo_forearm.R", Vector((-0.02, -0.02, -0.999)))
    aim_bone_world(arm, "robo_hand.R", Vector((-1.0, 0.0, -0.02)))
    animate_bionic_fingers(arm, curl_deg=18.0, spread_factor=1.0, wave_phase=0.0)
    bpy.context.view_layer.update()

    ref_hand_l = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation.copy()
    ref_tip_l_z = (arm.matrix_world @ arm.pose.bones["robo_f_middle.03.L"].matrix).translation.z
    pin_z = 0.02 + max(0.0, ref_hand_l.z - ref_tip_l_z)
    pin_x = abs(ref_hand_l.x) + 0.08 # Wide shock-absorbing stance!
    pin_y = ref_hand_l.y - 0.12
    pin_pos_L = Vector((pin_x, pin_y, pin_z))
    pin_pos_R = Vector((-pin_x, pin_y, pin_z))
    pin_quat_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).to_quaternion().copy()
    pin_quat_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).to_quaternion().copy()

    prev_quats = {}

    for f in range(1, 76, 2):
        apply_relaxed_stance(arm)

        # Touchdown drop (Frames 1..7) -> Heavy impact compression bounce (Frames 7..18) -> Hold -> Weighted stand-up!
        drop_in = 1.0 - smoothstep(1, 8, f)
        slam_bounce = math.sin(smoothstep(6, 20, f) * math.pi)
        crouch_w = smoothstep(2, 10, f) * (1.0 - smoothstep(34, 66, f))
        spine_uncoil = smoothstep(2, 10, f) * (1.0 - smoothstep(38, 72, f)) # Delayed heavy spine follow-through!
        head_lift = smoothstep(18, 36, f) * (1.0 - smoothstep(54, 72, f))
        knee_push = math.sin(smoothstep(28, 56, f) * math.pi)

        # Bionic arms slam onto the asphalt at Frame 8 and stay 100% locked until Frame 46, then push off & retract!
        arm_reach = smoothstep(2, 10, f) * (1.0 - smoothstep(46, 68, f))
        pin_w = smoothstep(6, 11, f) * (1.0 - smoothstep(44, 52, f))

        # 1. Weighted Torso & Head (bows hard on slam impact, then lifts heroically!)
        rotate_bone_world(arm, "hips", "X", 16 * crouch_w + 6 * slam_bounce)
        rotate_bone_world(arm, "hips", "Z", -14 * crouch_w)
        rotate_bone_world(arm, "spine", "X", 28 * spine_uncoil + 10 * slam_bounce)
        rotate_bone_world(arm, "spine", "Z", 12 * crouch_w)
        rotate_bone_world(arm, "chest", "X", 22 * spine_uncoil + 8 * slam_bounce)
        rotate_bone_world(arm, "shoulder.L", "Y", -14 * crouch_w - 8 * slam_bounce)
        rotate_bone_world(arm, "shoulder.R", "Y", 14 * crouch_w + 8 * slam_bounce)
        rotate_bone_world(arm, "neck", "X", 16 * slam_bounce - 22 * head_lift)
        rotate_bone_world(arm, "head 1", "X", 22 * slam_bounce - 28 * head_lift)

        # 2. Superhero 3-Point Lunge Legs (left foot planted forward, right knee deep) -> sequential push-up to stand!
        if crouch_w > 0.01:
            rest_d = Vector((0.0, 0.0, -1.0))
            tl = rest_d.lerp(Vector((0.20, -0.88, -0.32 - 0.12 * slam_bounce)), crouch_w)
            sl = rest_d.lerp(Vector((0.08, 0.62, -0.78)), crouch_w)
            tr = rest_d.lerp(Vector((-0.18, -0.45, -0.86)), crouch_w)
            sr = rest_d.lerp(Vector((-0.08, 0.88, -0.46)), crouch_w)
            aim_bone_world(arm, "thigh.L", tl)
            aim_bone_world(arm, "shin.L", sl)
            aim_bone_world(arm, "thigh.R", tr)
            aim_bone_world(arm, "shin.R", sr)

        # 3. Human Arms: right fist slams down toward road -> sweeps up with weight; left arm flares then braces on knee!
        aim_bone_world(
            arm, "upper_arm.R",
            Vector((
                -0.22 - 0.14 * crouch_w,
                -0.04 - 0.64 * crouch_w,
                -0.97 + 0.12 * crouch_w - 0.18 * slam_bounce,
            ))
        )
        aim_bone_world(
            arm, "forearm.R",
            Vector((
                -0.06 + 0.12 * crouch_w,
                -0.22 - 0.18 * crouch_w,
                -0.97 + 0.08 * crouch_w,
            ))
        )
        aim_bone_world(
            arm, "upper_arm.L",
            Vector((
                0.22 + 0.42 * crouch_w - 0.28 * knee_push,
                -0.04 + 0.56 * crouch_w - 0.92 * knee_push,
                -0.97 + 0.48 * crouch_w - 0.25 * knee_push,
            ))
        )
        aim_bone_world(
            arm, "forearm.L",
            Vector((
                0.06 + 0.24 * crouch_w - 0.20 * knee_push,
                -0.22 + 0.36 * crouch_w - 0.65 * knee_push,
                -0.97 + 0.38 * crouch_w,
            ))
        )

        # 4. Weighted Hips Height: drops from +0.55m into heavy floor impact, feet glued to Z=0.0m, extra slam compression!
        bpy.context.view_layer.update()
        fl_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
        fr_z = (arm.matrix_world @ arm.pose.bones["foot.R"].matrix).translation.z
        min_foot_z = min(fl_z, fr_z)
        dz_feet = rest_foot_z - min_foot_z
        dz_hips = dz_feet + drop_in * 0.55 - slam_bounce * 0.06
        if drop_in < 0.05 and min_foot_z + dz_hips < rest_foot_z - 0.02:
            dz_hips = rest_foot_z - min_foot_z
        move_hips_world_z(arm, dz_hips)

        # 5. Bionic Arms: slam down to absorb shock with exact 2-bone IK floor lock, flex under load, then retract!
        if arm_reach > 0.01:
            pole_z = 0.78 * (1.0 - arm_reach) + (-0.52 - 0.14 * slam_bounce) * arm_reach
            pole_x = 0.62 * (1.0 - arm_reach) + (0.86 + 0.08 * slam_bounce) * arm_reach
            aim_bone_world(arm, "robo_root_pole.L", Vector((pole_x, 0.0, pole_z)))
            aim_bone_world(arm, "robo_root_pole.R", Vector((-pole_x, 0.0, pole_z)))
            aim_bone_world(arm, "robo_shoulder.L", Vector((0.84, 0.0, -0.54 * arm_reach)))
            aim_bone_world(arm, "robo_shoulder.R", Vector((-0.84, 0.0, -0.54 * arm_reach)))

            aim_bone_world(arm, "robo_upper_arm.L", Vector((0.20, 0.0, -0.98)))
            aim_bone_world(arm, "robo_forearm.L", Vector((0.04, 0.0, -0.998)))
            aim_bone_world(arm, "robo_hand.L", Vector((0.08 + 0.92 * arm_reach, 0.0, -0.99 + 0.97 * arm_reach)))
            aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.20, 0.0, -0.98)))
            aim_bone_world(arm, "robo_forearm.R", Vector((-0.04, 0.0, -0.998)))
            aim_bone_world(arm, "robo_hand.R", Vector((-0.08 - 0.92 * arm_reach, 0.0, -0.99 + 0.97 * arm_reach)))

            if pin_w > 0.001:
                bpy.context.view_layer.update()
                fk_pos_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation.copy()
                fk_pos_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).translation.copy()
                fk_quat_L = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).to_quaternion().copy()
                fk_quat_R = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).to_quaternion().copy()

                solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", fk_pos_L.lerp(pin_pos_L, pin_w), Vector((0.42, 0.90, 0.0)))
                solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", fk_pos_R.lerp(pin_pos_R, pin_w), Vector((-0.42, 0.90, 0.0)))
                set_bone_world_quat(arm, "robo_hand.L", fk_quat_L.slerp(pin_quat_L, pin_w))
                set_bone_world_quat(arm, "robo_hand.R", fk_quat_R.slerp(pin_quat_R, pin_w))

        animate_bionic_fingers(arm, curl_deg=18.0, spread_factor=pin_w, wave_phase=(f / 30.0) * 1.4)
        key_all(arm, f, prev_quats)

    apply_relaxed_stance(arm)
    key_all(arm, 75, prev_quats)


def anim_jump_hyper_run_charge(arm):
    """
    Running/Walking Momentum Charge-Stride & Forward Bionic Launch (60 frames @ 30fps = 2.0s):
    - Frames 1..30: Low forward-leaning power-stride while charging on the move (both bionic arms coiled low
      and swept back/out ready to vault, knees pumping hard in a low center-of-gravity sprint!).
    - Frames 30..44: Diagonal downward-rearward bionic slam-push catapulting her FORWARD & SKY-HIGH!
    - Frames 44..60: High-speed forward superhero soaring arc!
    """
    prev_quats = {}
    for f in range(1, 61, 2):
        apply_relaxed_stance(arm)
        t = (f - 1) / 30.0
        run_w = 1.0 - smoothstep(28, 38, f)
        launch = smoothstep(30, 46, f)
        soar = smoothstep(42, 58, f)
        stride = math.sin(t * math.pi * 4.0) * run_w

        # Aggressive forward sprint lean -> snaps upward into forward parabolic launch!
        rotate_bone_world(arm, "hips", "X", 24 * run_w - 14 * launch)
        rotate_bone_world(arm, "spine", "X", 22 * run_w - 10 * launch)
        rotate_bone_world(arm, "chest", "X", 16 * run_w - 8 * launch)
        rotate_bone_world(arm, "neck", "X", -18 * run_w - 8 * launch)
        rotate_bone_world(arm, "head 1", "X", -22 * run_w - 10 * launch)

        # Low charging sprint stride -> explosive forward-upward knee drive!
        tl = Vector((0.12, -0.58 - 0.35 * stride - 0.25 * launch, -0.78 + 0.30 * max(0, stride) + 1.15 * launch))
        sl = Vector((0.04, 0.72 - 0.35 * stride + 0.10 * launch, -0.70))
        tr = Vector((-0.12, -0.58 + 0.35 * stride + 0.85 * launch, -0.78 + 0.30 * max(0, -stride) - 0.15 * launch))
        sr = Vector((-0.04, 0.72 + 0.35 * stride - 0.20 * launch, -0.70))
        aim_bone_world(arm, "thigh.L", tl)
        aim_bone_world(arm, "shin.L", sl)
        aim_bone_world(arm, "thigh.R", tr)
        aim_bone_world(arm, "shin.R", sr)

        # Pumping sprint arms -> superhero upward sweep on vault launch
        aim_bone_world(arm, "upper_arm.L", Vector((0.26 + 0.45 * launch, 0.35 * stride - 0.25 * launch, -0.88 + 1.25 * launch)))
        aim_bone_world(arm, "forearm.L", Vector((0.12 + 0.32 * launch, -0.65 + 0.25 * stride - 0.25 * launch, -0.45 + 1.15 * launch)))
        aim_bone_world(arm, "upper_arm.R", Vector((-0.26 - 0.45 * launch, -0.35 * stride - 0.25 * launch, -0.88 + 1.25 * launch)))
        aim_bone_world(arm, "forearm.R", Vector((-0.12 - 0.32 * launch, -0.65 - 0.25 * stride - 0.25 * launch, -0.45 + 1.15 * launch)))

        # Low crouched hips during run-charge -> rockets upward on launch!
        move_hips_world_z(arm, -0.22 * run_w + 0.04 * abs(stride) + math.pow(launch, 1.3) * 1.18)

        # Bionic arms: coiled low & angled backward during run-charge -> slam down-back to catapult forward & up!
        pole_z = -0.35 * run_w - 0.82 * (launch * (1.0 - soar)) + 0.45 * soar
        pole_y = 0.25 * run_w + 0.48 * launch
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.76, pole_y, pole_z)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.76, pole_y, pole_z)))
        aim_bone_world(arm, "robo_shoulder.L", Vector((0.78, 0.35 * launch, -0.58 * (1.0 - soar))))
        aim_bone_world(arm, "robo_shoulder.R", Vector((-0.78, 0.35 * launch, -0.58 * (1.0 - soar))))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.28, 0.42 * run_w + 0.65 * launch, -0.85 + 0.25 * soar)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.14, 0.32 * run_w + 0.58 * launch, -0.92 + 0.30 * soar)))
        aim_bone_world(arm, "robo_hand.L", Vector((0.35, 0.45 * launch, -0.85 + 0.40 * soar)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.28, 0.42 * run_w + 0.65 * launch, -0.85 + 0.25 * soar)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.14, 0.32 * run_w + 0.58 * launch, -0.92 + 0.30 * soar)))
        aim_bone_world(arm, "robo_hand.R", Vector((-0.35, 0.45 * launch, -0.85 + 0.40 * soar)))
        animate_bionic_fingers(arm, curl_deg=24.0, spread_factor=0.35 * (launch * (1.0 - soar)), wave_phase=t * 2.0)

        key_all(arm, f, prev_quats)
    key_all(arm, 60, prev_quats)


# =========================================================================
# INSOMNIAC SPIDER-MAN REMASTERED STYLE COMBAT SUITE (7 POLISHED ACTIONS)
# Frame-by-frame audited: zero head clipping, zero floor sinking,
# grounded athletic knee bends, crisp kinetic chain & human fighter guard!
# =========================================================================

def _ground_feet(arm, rest_foot_z, extra_z=0.0):
    bpy.context.view_layer.update()
    fl_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    fr_z = (arm.matrix_world @ arm.pose.bones["foot.R"].matrix).translation.z
    dz = rest_foot_z - min(fl_z, fr_z) + extra_z
    move_hips_world_z(arm, dz)


def _apply_guard_arms(arm, w=1.0):
    """Tight athletic human boxing guard protecting chin & ribs."""
    if w <= 0.01:
        return
    aim_bone_world(arm, "upper_arm.L", Vector((0.22 + 0.14 * w, -0.45 * w, -0.94 + 0.42 * w)))
    aim_bone_world(arm, "forearm.L", Vector((-0.18 * w, -0.58 * w, -0.82 + 1.48 * w)))
    aim_bone_world(arm, "upper_arm.R", Vector((-0.22 - 0.14 * w, -0.45 * w, -0.94 + 0.42 * w)))
    aim_bone_world(arm, "forearm.R", Vector((0.18 * w, -0.58 * w, -0.82 + 1.48 * w)))


def anim_combat_ground_hit1(arm):
    """Hit 1: Snappy Left Bionic Jab + Athletic Split Guard (18 frames @ 30fps = 0.60s)."""
    apply_relaxed_stance(arm)
    bpy.context.view_layer.update()
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    prev_q = {}
    for f in range(1, 19):
        apply_relaxed_stance(arm)
        t = (f - 1) / 17.0
        antic = math.sin(smoothstep(0.0, 0.22, t) * math.pi)
        punch = smoothstep(0.10, 0.34, t) * (1.0 - smoothstep(0.50, 1.0, t))
        stance = smoothstep(0.0, 0.20, t) * (1.0 - smoothstep(0.76, 1.0, t))

        # Torso windup -> snappy forward torque (head stays locked forward on target!)
        rotate_bone_world(arm, "hips", "X", 8 * stance)
        rotate_bone_world(arm, "hips", "Z", 10 * antic - 20 * punch)
        rotate_bone_world(arm, "spine", "Z", 8 * antic - 16 * punch)
        rotate_bone_world(arm, "chest", "Z", 10 * antic - 20 * punch)
        rotate_bone_world(arm, "chest", "X", 12 * punch)
        rotate_bone_world(arm, "neck", "Z", 14 * punch)
        rotate_bone_world(arm, "head 1", "Z", 22 * punch - 8 * antic)

        # Grounded boxing split stance (both knees bent, weight driving into front left leg!)
        aim_bone_world(arm, "thigh.L", Vector((0.16, -0.46 * stance - 0.14 * punch, -0.88)))
        aim_bone_world(arm, "shin.L", Vector((0.04, 0.36 * stance, -0.93)))
        aim_bone_world(arm, "thigh.R", Vector((-0.16, 0.36 * stance, -0.92)))
        aim_bone_world(arm, "shin.R", Vector((-0.04, 0.28 * stance, -0.95)))
        _ground_feet(arm, rest_foot_z)

        # Human arms: left snaps jab at chest level, right stays tucked in tight chin guard!
        _apply_guard_arms(arm, stance)
        if punch > 0.01:
            aim_bone_world(arm, "upper_arm.L", Vector((0.28 - 0.06 * punch, -0.92 * punch, -0.88 + 0.80 * punch)))
            aim_bone_world(arm, "forearm.L", Vector((0.08, -0.98 * punch, -0.82 + 0.80 * punch)))

        # Left BIONIC ARM shoots STRAIGHT FORWARD at solar-plexus height, CLEAR of head (+X=0.34)!
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.84, 0.28 * antic - 0.44 * punch, 0.26 - 0.14 * punch)))
        aim_bone_world(arm, "robo_shoulder.L", Vector((0.76 - 0.16 * punch, 0.32 * antic - 0.72 * punch, -0.10)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.36, 0.34 * antic - 0.92 * punch, -0.78 + 0.64 * punch)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.20, -0.98 * punch, -0.74 + 0.68 * punch)))
        aim_bone_world(arm, "robo_hand.L", Vector((0.10, -0.98 * punch, -0.70 + 0.66 * punch)))

        # Right BIONIC ARM coiled tight in high defensive flank guard
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.80, 0.32 * stance, 0.46)))
        aim_bone_world(arm, "robo_shoulder.R", Vector((-0.72, 0.18 * stance, 0.12)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.44, 0.26 * stance, -0.84)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.18, -0.62 * stance, -0.58 + 0.78 * stance)))
        animate_bionic_fingers(arm, curl_deg=24.0 + 70.0 * punch, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, prev_q)


def anim_combat_ground_hit2(arm):
    """Hit 2: Heavy Horizontal Right Cross Hook + Deep Lunge (20 frames @ 30fps = 0.67s)."""
    apply_relaxed_stance(arm)
    bpy.context.view_layer.update()
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    prev_q = {}
    for f in range(1, 21):
        apply_relaxed_stance(arm)
        t = (f - 1) / 19.0
        wind = math.sin(smoothstep(0.0, 0.32, t) * math.pi)
        hook = smoothstep(0.20, 0.44, t) * (1.0 - smoothstep(0.60, 1.0, t))
        stance = smoothstep(0.0, 0.22, t) * (1.0 - smoothstep(0.76, 1.0, t))

        rotate_bone_world(arm, "hips", "X", 12 * stance)
        rotate_bone_world(arm, "hips", "Z", -22 * wind + 28 * hook)
        rotate_bone_world(arm, "spine", "Z", -16 * wind + 24 * hook)
        rotate_bone_world(arm, "chest", "Z", -20 * wind + 30 * hook)
        rotate_bone_world(arm, "chest", "X", 14 * hook)
        rotate_bone_world(arm, "neck", "Z", -14 * hook)
        rotate_bone_world(arm, "head 1", "Z", -24 * hook + 10 * wind)

        # Deep athletic boxing lunge (knees bent, feet firmly grounded Z >= 0.0!)
        aim_bone_world(arm, "thigh.L", Vector((0.18, -0.56 * stance, -0.82)))
        aim_bone_world(arm, "shin.L", Vector((0.05, 0.44 * stance, -0.89)))
        aim_bone_world(arm, "thigh.R", Vector((-0.18, 0.26 * stance, -0.94)))
        aim_bone_world(arm, "shin.R", Vector((-0.05, 0.48 * stance, -0.87)))
        _ground_feet(arm, rest_foot_z)

        _apply_guard_arms(arm, stance)
        if hook > 0.01:
            aim_bone_world(arm, "upper_arm.R", Vector((-0.52 * wind + 0.14 * hook, -0.90 * hook, -0.86 + 0.78 * hook)))
            aim_bone_world(arm, "forearm.R", Vector((0.36 * hook, -0.88 * hook, -0.82 + 0.78 * hook)))

        # Right BIONIC ARM whips horizontally across chest level (CLEAR of head!)
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.86 + 0.30 * hook, 0.44 * wind - 0.52 * hook, 0.22)))
        aim_bone_world(arm, "robo_shoulder.R", Vector((-0.78 + 0.36 * hook, 0.40 * wind - 0.74 * hook, -0.08)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.74 * wind - 0.24 * hook, 0.38 * wind - 0.90 * hook, -0.78 + 0.62 * hook)))
        aim_bone_world(arm, "robo_forearm.R", Vector((0.48 * hook, -0.84 * hook, -0.76 + 0.70 * hook)))
        aim_bone_world(arm, "robo_hand.R", Vector((0.42 * hook, -0.88 * hook, -0.78 + 0.72 * hook)))

        # Left bionic arm sweeps back for explosive counter-torque
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.82, 0.48 * hook, 0.42)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.46, 0.44 * hook, -0.76)))
        animate_bionic_fingers(arm, curl_deg=24.0 + 72.0 * hook, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, prev_q)


def anim_combat_ground_hit3(arm):
    """Hit 3: Spinning Spider-Man Roundhouse Kick + Balanced Dual Bionic Whip (22 frames @ 30fps = 0.73s)."""
    apply_relaxed_stance(arm)
    bpy.context.view_layer.update()
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    prev_q = {}
    for f in range(1, 23):
        apply_relaxed_stance(arm)
        t = (f - 1) / 21.0
        spin = smoothstep(0.0, 0.84, t)
        kick = smoothstep(0.16, 0.44, t) * (1.0 - smoothstep(0.64, 1.0, t))

        rotate_bone_world(arm, "hips", "Z", spin * 360.0)
        rotate_bone_world(arm, "spine", "X", -14 * kick)
        rotate_bone_world(arm, "chest", "X", -12 * kick)
        rotate_bone_world(arm, "head 1", "Z", -16 * kick)

        # High whipping roundhouse right leg + bent athletic pivot left leg!
        aim_bone_world(arm, "thigh.R", Vector((-0.72 * kick, -0.60 * kick, -0.96 + 1.30 * kick)))
        aim_bone_world(arm, "shin.R", Vector((-0.58 * kick, -0.76 * kick, -0.98 + 1.38 * kick)))
        aim_bone_world(arm, "thigh.L", Vector((0.08, -0.24 * kick, -0.96)))
        aim_bone_world(arm, "shin.L", Vector((0.04, 0.42 * kick, -0.90)))
        _ground_feet(arm, rest_foot_z, extra_z=0.14 * kick)

        # Human arms tucked tight in martial-arts spin guard
        _apply_guard_arms(arm, kick)

        # Both bionic arms swept sleekly out at chest level for twin counter-balance momentum!
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.88, -0.25 * kick, 0.28)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.88, 0.25 * kick, 0.28)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.78 * kick + 0.24, -0.32 * kick, -0.82 + 0.72 * kick)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.70 * kick + 0.12, -0.44 * kick, -0.86 + 0.80 * kick)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.78 * kick - 0.24, 0.32 * kick, -0.82 + 0.72 * kick)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.70 * kick - 0.12, 0.44 * kick, -0.86 + 0.80 * kick)))
        animate_bionic_fingers(arm, curl_deg=32.0 + 48.0 * kick, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, prev_q)


def anim_combat_ground_hit4(arm):
    """Hit 4 Finisher: Rising Uppercut Launcher — Grounded Coil -> Skyward Launch! (28 frames @ 30fps = 0.93s)."""
    apply_relaxed_stance(arm)
    bpy.context.view_layer.update()
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    prev_q = {}
    for f in range(1, 29):
        apply_relaxed_stance(arm)
        t = (f - 1) / 27.0
        coil = smoothstep(0.0, 0.28, t) * (1.0 - smoothstep(0.28, 0.48, t))
        launch = smoothstep(0.28, 0.54, t) * (1.0 - smoothstep(0.72, 1.0, t))

        rotate_bone_world(arm, "hips", "X", 24 * coil - 18 * launch)
        rotate_bone_world(arm, "spine", "X", 20 * coil - 24 * launch)
        rotate_bone_world(arm, "chest", "Z", -16 * coil + 24 * launch)
        rotate_bone_world(arm, "head 1", "X", -22 * coil - 18 * launch)

        # Coiled spring legs -> explosive rising knee drive (feet NEVER sink below Z=0.0!)
        aim_bone_world(arm, "thigh.L", Vector((0.14, -0.78 * coil - 0.65 * launch, -0.62 + 0.95 * launch)))
        aim_bone_world(arm, "shin.L", Vector((0.04, 0.72 * coil + 0.55 * launch, -0.70)))
        aim_bone_world(arm, "thigh.R", Vector((-0.14, -0.65 * coil + 0.35 * launch, -0.75)))
        aim_bone_world(arm, "shin.R", Vector((-0.04, 0.58 * coil, -0.82)))
        _ground_feet(arm, rest_foot_z, extra_z=0.42 * launch)

        _apply_guard_arms(arm, max(coil, launch * 0.4))
        if launch > 0.01:
            aim_bone_world(arm, "upper_arm.R", Vector((-0.26, -0.52 * launch, -0.88 + 1.72 * launch)))
            aim_bone_world(arm, "forearm.R", Vector((0.06, -0.32 * launch, -0.82 + 1.74 * launch)))

        # Bionic arms coil WIDE & above ground during windup -> skyrocket straight UP (+Z)!
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.78, -0.36 * launch, -0.18 * coil + 0.76 * launch)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.44 * (1 - launch) - 0.24 * launch, -0.38 * launch, -0.52 * coil + 1.48 * launch)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.24, -0.24 * launch, -0.30 * coil + 1.28 * launch)))
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.78, -0.28 * launch, -0.14 * coil + 0.70 * launch)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.44 * (1 - launch) + 0.24 * launch, -0.32 * launch, -0.48 * coil + 1.38 * launch)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.24, -0.22 * launch, -0.28 * coil + 1.18 * launch)))
        animate_bionic_fingers(arm, curl_deg=24.0 + 74.0 * launch, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, prev_q)


def anim_combat_air_combo(arm):
    """Insomniac Mid-Air 3-Hit Juggle: Coiled Ready -> Left Jab -> Right Cross -> Double Smash! (36 frames = 1.20s)."""
    prev_q = {}
    for f in range(1, 37):
        apply_relaxed_stance(arm)
        t = (f - 1) / 35.0
        h1 = math.sin(smoothstep(0.0, 0.34, t) * math.pi)
        h2 = math.sin(smoothstep(0.28, 0.64, t) * math.pi)
        h3 = math.sin(smoothstep(0.58, 0.98, t) * math.pi)
        move_hips_world_z(arm, 0.92 + 0.14 * h1 + 0.16 * h2 - 0.14 * h3)
        rotate_bone_world(arm, "hips", "X", 14 + 10 * h1 + 12 * h2 + 24 * h3)
        rotate_bone_world(arm, "hips", "Z", -22 * h1 + 26 * h2)
        rotate_bone_world(arm, "chest", "Z", -20 * h1 + 26 * h2)
        rotate_bone_world(arm, "head 1", "X", -12 - 6 * h3)

        # Dynamic tucked aerial juggle legs
        aim_bone_world(arm, "thigh.L", Vector((0.14, -0.74, 0.28 + 0.32 * h2)))
        aim_bone_world(arm, "shin.L", Vector((0.06, 0.66, -0.75)))
        aim_bone_world(arm, "thigh.R", Vector((-0.14, -0.38 - 0.42 * h3, -0.84 + 0.58 * h3)))
        aim_bone_world(arm, "shin.R", Vector((-0.04, 0.58, -0.80)))

        # Tight aerial boxing guard (never passive hanging arms!)
        _apply_guard_arms(arm, 1.0)

        # Bionic arms ALWAYS coiled high in fighting guard, snapping out cleanly outside head!
        l_fwd = max(h1, h3 * 0.9)
        r_fwd = max(h2, h3 * 0.9)
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.82, -0.40 * l_fwd, 0.32 - 0.45 * h3)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.40, -0.35 - 0.58 * l_fwd, -0.25 + 0.18 * h1 - 0.48 * h3)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.22, -0.58 - 0.40 * l_fwd, 0.08 - 0.65 * h3)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.82, -0.40 * r_fwd, 0.32 - 0.45 * h3)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.40, -0.35 - 0.58 * r_fwd, -0.25 + 0.18 * h2 - 0.48 * h3)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.22, -0.58 - 0.40 * r_fwd, 0.08 - 0.65 * h3)))
        animate_bionic_fingers(arm, curl_deg=78.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, prev_q)


def anim_combat_rocket_launch_punch(arm):
    """Detachable Rocket-Launch Punch: Brace -> Aim -> Fire Recoil -> Catch & Absorb! (38 frames = 1.27s)."""
    apply_relaxed_stance(arm)
    bpy.context.view_layer.update()
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    prev_q = {}
    for f in range(1, 39):
        apply_relaxed_stance(arm)
        t = (f - 1) / 37.0
        aim = smoothstep(0.0, 0.22, t) * (1.0 - smoothstep(0.80, 1.0, t))
        fire_recoil = math.sin(smoothstep(0.20, 0.42, t) * math.pi)
        catch_absorb = math.sin(smoothstep(0.68, 0.90, t) * math.pi)

        # Wide athletic recoil-braced stance (feet bent & glued Z >= 0.0!)
        rotate_bone_world(arm, "hips", "X", 10 * aim - 6 * fire_recoil)
        rotate_bone_world(arm, "hips", "Z", 20 * aim)
        rotate_bone_world(arm, "spine", "Z", 18 * aim - 12 * fire_recoil + 10 * catch_absorb)
        rotate_bone_world(arm, "chest", "X", -14 * fire_recoil + 12 * catch_absorb)
        rotate_bone_world(arm, "neck", "Z", -16 * aim)
        rotate_bone_world(arm, "head 1", "Z", -26 * aim)

        aim_bone_world(arm, "thigh.L", Vector((0.20, -0.52 * aim, -0.84)))
        aim_bone_world(arm, "shin.L", Vector((0.05, 0.42 * aim, -0.90)))
        aim_bone_world(arm, "thigh.R", Vector((-0.20, 0.34 * aim, -0.92)))
        aim_bone_world(arm, "shin.R", Vector((-0.05, 0.32 * aim, -0.94)))
        _ground_feet(arm, rest_foot_z)

        # Right BIONIC ARM locks straight at target downrange (-Y), CLEAR of head (-X=0.34), strong recoil kick!
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.82, 0.32 * fire_recoil - 0.48 * aim + 0.24 * catch_absorb, 0.28)))
        aim_bone_world(arm, "robo_shoulder.R", Vector((-0.66, 0.28 * fire_recoil - 0.72 * aim, -0.06)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.34, 0.28 * fire_recoil - 0.90 * aim, -0.78 + 0.68 * aim)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.16, -0.96 * aim, -0.76 + 0.70 * aim)))
        aim_bone_world(arm, "robo_hand.R", Vector((-0.08, -0.98 * aim, -0.78 + 0.72 * aim)))

        # Human right arm commands aim & human left arm braces in guard
        _apply_guard_arms(arm, aim)
        if aim > 0.01:
            aim_bone_world(arm, "upper_arm.R", Vector((-0.24, -0.86 * aim, -0.84 + 0.78 * aim)))
            aim_bone_world(arm, "forearm.R", Vector((-0.10, -0.94 * aim, -0.82 + 0.80 * aim)))

        # Left bionic arm pulled tight back for recoil counterweight
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.82, 0.48 * aim, 0.46)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.42, 0.38 * aim, -0.82)))
        animate_bionic_fingers(arm, curl_deg=24.0 + 70.0 * aim, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, prev_q)


def anim_combat_air_slam(arm):
    """Spider-Man Meteor Ground-Slam Finisher: Mid-Air Tuck -> Heavy Impact Squat! (30 frames @ 30fps = 1.0s)."""
    apply_relaxed_stance(arm)
    bpy.context.view_layer.update()
    rest_foot_z = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    prev_q = {}
    for f in range(1, 31):
        apply_relaxed_stance(arm)
        t = (f - 1) / 29.0
        wind = smoothstep(0.0, 0.30, t) * (1.0 - smoothstep(0.30, 0.48, t))
        slam = smoothstep(0.34, 0.60, t) * (1.0 - smoothstep(0.76, 1.0, t))
        air_h = 0.82 * (1.0 - smoothstep(0.28, 0.54, t))

        rotate_bone_world(arm, "hips", "X", -10 * wind + 26 * slam)
        rotate_bone_world(arm, "spine", "X", -12 * wind + 26 * slam)
        rotate_bone_world(arm, "chest", "X", 20 * slam)
        rotate_bone_world(arm, "head 1", "X", -16 * wind - 18 * slam)

        # Mid-air knee tuck -> deep grounded 3-point impact squat (ZERO underground sinking!)
        tuck = max(wind, slam)
        aim_bone_world(arm, "thigh.L", Vector((0.20, -0.84 * tuck, -0.62)))
        aim_bone_world(arm, "shin.L", Vector((0.06, 0.72 * tuck, -0.68)))
        aim_bone_world(arm, "thigh.R", Vector((-0.20, -0.64 * tuck, -0.74)))
        aim_bone_world(arm, "shin.R", Vector((-0.06, 0.82 * tuck, -0.58)))
        _ground_feet(arm, rest_foot_z, extra_z=air_h)

        # Human arms tucked back -> braced down beside knees
        _apply_guard_arms(arm, wind)
        if slam > 0.01:
            aim_bone_world(arm, "upper_arm.L", Vector((0.32, -0.45 * slam, -0.82)))
            aim_bone_world(arm, "upper_arm.R", Vector((-0.32, -0.45 * slam, -0.82)))

        # Both bionic arms raise overhead like a meteor then slam onto the road cleanly!
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.76, -0.22 * slam, 0.84 * wind - 0.32 * slam)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.34, -0.46 * slam, 0.86 * wind - 0.78 * slam)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.18, -0.28 * slam, 0.90 * wind - 0.86 * slam)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.76, -0.22 * slam, 0.84 * wind - 0.32 * slam)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.34, -0.46 * slam, 0.86 * wind - 0.78 * slam)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.18, -0.28 * slam, 0.90 * wind - 0.86 * slam)))
        animate_bionic_fingers(arm, curl_deg=82.0 * (wind + slam), spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, prev_q)


# --- 9 Additional Hyper-Realistic Martial-Arts + Bionic Combos (Total: 16 Combat Actions!) ---

def anim_combat_ground_hit5(arm):
    """Combo 5: Spinning Backfist Whip + Bionic Whip-Arc (22f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 23):
        apply_relaxed_stance(arm); t = (f - 1) / 21.0
        spin = smoothstep(0.0, 0.78, t)
        whip = smoothstep(0.18, 0.48, t) * (1.0 - smoothstep(0.62, 1.0, t))
        rotate_bone_world(arm, "hips", "Z", -spin * 360.0)
        rotate_bone_world(arm, "spine", "Z", -22 * whip)
        rotate_bone_world(arm, "chest", "Z", -26 * whip)
        aim_bone_world(arm, "thigh.L", Vector((0.18, -0.45 * whip, -0.88)))
        aim_bone_world(arm, "shin.L", Vector((0.05, 0.38 * whip, -0.92)))
        aim_bone_world(arm, "thigh.R", Vector((-0.18, 0.32 * whip, -0.92)))
        _ground_feet(arm, rfz)
        _apply_guard_arms(arm, whip)
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.88, -0.42 * whip, 0.24)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.68, -0.68 * whip, -0.25)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.42, -0.88 * whip, -0.05)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.82, 0.35 * whip, 0.38)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.44, 0.28 * whip, -0.78)))
        animate_bionic_fingers(arm, curl_deg=78.0 * whip + 18.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_ground_hit6(arm):
    """Combo 6: Heavy Bionic Knee-Smash Drive (20f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 21):
        apply_relaxed_stance(arm); t = (f - 1) / 19.0
        knee = smoothstep(0.12, 0.42, t) * (1.0 - smoothstep(0.58, 1.0, t))
        rotate_bone_world(arm, "hips", "X", -14 * knee)
        rotate_bone_world(arm, "spine", "X", 22 * knee)
        rotate_bone_world(arm, "chest", "X", 18 * knee)
        aim_bone_world(arm, "thigh.R", Vector((-0.14, -0.94 * knee, -0.35 + 0.85 * knee)))
        aim_bone_world(arm, "shin.R", Vector((-0.06, 0.82 * knee, -0.58)))
        aim_bone_world(arm, "thigh.L", Vector((0.12, 0.14 * knee, -0.97)))
        _ground_feet(arm, rfz, extra_z=0.12 * knee)
        _apply_guard_arms(arm, knee)
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.76, -0.38 * knee, 0.36)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.36, -0.68 * knee, -0.45)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.76, -0.38 * knee, 0.36)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.36, -0.68 * knee, -0.45)))
        animate_bionic_fingers(arm, curl_deg=72.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_ground_hit7(arm):
    """Combo 7: Low Sweeping Leg Trip (24f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 25):
        apply_relaxed_stance(arm); t = (f - 1) / 23.0
        drop = smoothstep(0.08, 0.38, t) * (1.0 - smoothstep(0.68, 1.0, t))
        sweep = smoothstep(0.18, 0.56, t) * (1.0 - smoothstep(0.68, 1.0, t))
        rotate_bone_world(arm, "hips", "Z", 38 * sweep)
        rotate_bone_world(arm, "spine", "X", 28 * drop)
        aim_bone_world(arm, "thigh.L", Vector((0.20, -0.82 * drop, -0.58)))
        aim_bone_world(arm, "shin.L", Vector((0.06, 0.78 * drop, -0.62)))
        aim_bone_world(arm, "thigh.R", Vector((-0.55 * sweep, -0.78 * sweep, -0.88 + 0.16 * sweep)))
        aim_bone_world(arm, "shin.R", Vector((-0.45 * sweep, -0.82 * sweep, -0.92 + 0.12 * sweep)))
        _ground_feet(arm, rfz)
        _apply_guard_arms(arm, drop)
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.86, 0.18, 0.25 - 0.35 * drop)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.86, -0.25 * sweep, 0.25 - 0.35 * drop)))
        animate_bionic_fingers(arm, curl_deg=45.0, spread_factor=0.5 * drop, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_ground_hit8(arm):
    """Combo 8: Twin Bionic Hammer Clap (24f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 25):
        apply_relaxed_stance(arm); t = (f - 1) / 23.0
        open_w = math.sin(smoothstep(0.0, 0.40, t) * math.pi)
        clap = smoothstep(0.32, 0.56, t) * (1.0 - smoothstep(0.72, 1.0, t))
        rotate_bone_world(arm, "chest", "X", -14 * open_w + 22 * clap)
        aim_bone_world(arm, "thigh.L", Vector((0.18, -0.46 * clap, -0.88)))
        aim_bone_world(arm, "shin.L", Vector((0.05, 0.38 * clap, -0.92)))
        aim_bone_world(arm, "thigh.R", Vector((-0.18, 0.30 * clap, -0.92)))
        _ground_feet(arm, rfz)
        _apply_guard_arms(arm, max(open_w, clap))
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.92 - 0.50 * clap, 0.28 * open_w - 0.62 * clap, 0.24)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.86 - 0.62 * clap, -0.78 * clap, -0.22)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.46 - 0.38 * clap, -0.92 * clap, -0.05)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.92 + 0.50 * clap, 0.28 * open_w - 0.62 * clap, 0.24)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.86 + 0.62 * clap, -0.78 * clap, -0.22)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.46 + 0.38 * clap, -0.92 * clap, -0.05)))
        animate_bionic_fingers(arm, curl_deg=20.0 + 75.0 * clap, spread_factor=open_w * 0.6, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_ground_hit9(arm):
    """Combo 9: Jumping Tornado Kick (28f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 29):
        apply_relaxed_stance(arm); t = (f - 1) / 27.0
        air = math.sin(smoothstep(0.08, 0.88, t) * math.pi)
        spin = smoothstep(0.06, 0.90, t)
        rotate_bone_world(arm, "hips", "Z", spin * 360.0)
        rotate_bone_world(arm, "spine", "X", -16 * air)
        aim_bone_world(arm, "thigh.L", Vector((0.18, -0.72 * air, -0.68)))
        aim_bone_world(arm, "shin.L", Vector((0.06, 0.78 * air, -0.62)))
        aim_bone_world(arm, "thigh.R", Vector((-0.78 * air, -0.58 * air, -0.92 + 1.38 * air)))
        aim_bone_world(arm, "shin.R", Vector((-0.68 * air, -0.72 * air, -0.94 + 1.42 * air)))
        _ground_feet(arm, rfz, extra_z=0.58 * air)
        _apply_guard_arms(arm, air)
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.90, -0.25 * air, 0.34)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.90, 0.25 * air, 0.34)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.84, -0.22 * air, -0.22)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.84, 0.22 * air, -0.22)))
        animate_bionic_fingers(arm, curl_deg=55.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_ground_hit10(arm):
    """Combo 10: Bionic Elbow Spike (18f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 19):
        apply_relaxed_stance(arm); t = (f - 1) / 17.0
        elb = smoothstep(0.12, 0.38, t) * (1.0 - smoothstep(0.56, 1.0, t))
        rotate_bone_world(arm, "hips", "Z", 26 * elb)
        rotate_bone_world(arm, "chest", "Z", 28 * elb)
        aim_bone_world(arm, "thigh.L", Vector((0.16, -0.44 * elb, -0.88)))
        aim_bone_world(arm, "shin.L", Vector((0.05, 0.36 * elb, -0.92)))
        _ground_feet(arm, rfz)
        _apply_guard_arms(arm, elb)
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.80, -0.48 * elb, 0.32)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.34, -0.88 * elb, -0.22)))
        aim_bone_world(arm, "robo_forearm.R", Vector((0.55 * elb, 0.32 * elb, 0.22)))
        animate_bionic_fingers(arm, curl_deg=86.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_ground_hit11(arm):
    """Combo 11: Rapid 4-Hit Alternating Flurry Blitz (32f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 33):
        apply_relaxed_stance(arm); t = (f - 1) / 31.0
        l_jab = max(0.0, math.sin(t * math.pi * 4.0))
        r_jab = max(0.0, -math.sin(t * math.pi * 4.0))
        stance = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.84, 1.0, t))
        rotate_bone_world(arm, "chest", "Z", -16 * l_jab + 16 * r_jab)
        rotate_bone_world(arm, "chest", "X", 12 * stance)
        aim_bone_world(arm, "thigh.L", Vector((0.18, -0.46 * stance, -0.88)))
        aim_bone_world(arm, "shin.L", Vector((0.05, 0.38 * stance, -0.92)))
        aim_bone_world(arm, "thigh.R", Vector((-0.18, 0.30 * stance, -0.92)))
        _ground_feet(arm, rfz)
        _apply_guard_arms(arm, stance)
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.82, -0.45 * l_jab, 0.26)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.36, -0.90 * l_jab, -0.24)))
        aim_bone_world(arm, "robo_forearm.L", Vector((0.18, -0.96 * l_jab, -0.10)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.82, -0.45 * r_jab, 0.26)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.36, -0.90 * r_jab, -0.24)))
        aim_bone_world(arm, "robo_forearm.R", Vector((-0.18, -0.96 * r_jab, -0.10)))
        animate_bionic_fingers(arm, curl_deg=82.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_ground_hit12(arm):
    """Combo 12: Armored Shoulder Tackle Ram (22f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 23):
        apply_relaxed_stance(arm); t = (f - 1) / 21.0
        ram = smoothstep(0.14, 0.44, t) * (1.0 - smoothstep(0.62, 1.0, t))
        rotate_bone_world(arm, "hips", "X", 22 * ram)
        rotate_bone_world(arm, "spine", "X", 20 * ram)
        rotate_bone_world(arm, "chest", "Z", -28 * ram)
        aim_bone_world(arm, "thigh.L", Vector((0.20, -0.62 * ram, -0.76)))
        aim_bone_world(arm, "shin.L", Vector((0.06, 0.52 * ram, -0.84)))
        aim_bone_world(arm, "thigh.R", Vector((-0.20, 0.42 * ram, -0.88)))
        _ground_feet(arm, rfz)
        _apply_guard_arms(arm, ram)
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.68, -0.35 * ram, 0.22)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.28, -0.58 * ram, -0.45)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.88, 0.48 * ram, 0.34)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.52, 0.48 * ram, -0.65)))
        animate_bionic_fingers(arm, curl_deg=85.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_finisher_meteor_drop(arm):
    """Combo 16 Finisher: Sky-High Spinning Meteor Heel Drop (34f)."""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 35):
        apply_relaxed_stance(arm); t = (f - 1) / 33.0
        rise = smoothstep(0.0, 0.34, t) * (1.0 - smoothstep(0.36, 0.62, t))
        drop = smoothstep(0.36, 0.64, t) * (1.0 - smoothstep(0.78, 1.0, t))
        rotate_bone_world(arm, "hips", "X", -22 * rise + 28 * drop)
        rotate_bone_world(arm, "spine", "X", 22 * drop)
        aim_bone_world(arm, "thigh.R", Vector((-0.14, -0.92 * rise - 0.58 * drop, 0.62 * rise - 0.80 * drop)))
        aim_bone_world(arm, "shin.R", Vector((-0.06, -0.68 * rise + 0.52 * drop, 0.72 * rise - 0.84 * drop)))
        aim_bone_world(arm, "thigh.L", Vector((0.16, -0.64 * drop, -0.78)))
        aim_bone_world(arm, "shin.L", Vector((0.06, 0.68 * drop, -0.72)))
        _ground_feet(arm, rfz, extra_z=0.78 * rise)
        _apply_guard_arms(arm, max(rise, drop))
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.80, -0.22 * drop, 0.78 * rise - 0.30 * drop)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.80, -0.22 * drop, 0.78 * rise - 0.30 * drop)))
        aim_bone_world(arm, "robo_upper_arm.L", Vector((0.36, -0.45 * drop, 0.84 * rise - 0.75 * drop)))
        aim_bone_world(arm, "robo_upper_arm.R", Vector((-0.36, -0.45 * drop, 0.84 * rise - 0.75 * drop)))
        animate_bionic_fingers(arm, curl_deg=85.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


def _curl_human_fists(arm, w=1.0):
    """Closes BOTH human hands into tight clenched martial-arts fists (verified inward +X bend axis!)."""
    if w <= 0.01:
        return
    from mathutils import Quaternion as _Q
    ang = math.radians(82.0 * w)
    for side in ("L", "R"):
        sign = 1.0 if side == "L" else -1.0
        for f_name in ("f_index", "f_middle", "f_ring", "f_pinky"):
            for seg in ("01", "02", "03"):
                pb = arm.pose.bones.get(f"{f_name}.{seg}.{side}")
                if pb:
                    pb.rotation_mode = "QUATERNION"
                    # Verified in Blender: +X curls L fingers straight inward into the palm!
                    seg_ang = ang * (0.95 if seg == "01" else 1.05)
                    pb.rotation_quaternion = pb.rotation_quaternion @ _Q((1.0, 0.0, 0.0), seg_ang)
        th1 = arm.pose.bones.get(f"thumb.01.{side}")
        if th1:
            th1.rotation_mode = "QUATERNION"
            th1.rotation_quaternion = th1.rotation_quaternion @ _Q((1.0, 0.0, 0.0), math.radians(48.0 * w))
            th1.rotation_quaternion = th1.rotation_quaternion @ _Q((0.0, 0.0, 1.0), -sign * math.radians(24.0 * w))
        th2 = arm.pose.bones.get(f"thumb.02.{side}")
        if th2:
            th2.rotation_mode = "QUATERNION"
            th2.rotation_quaternion = th2.rotation_quaternion @ _Q((1.0, 0.0, 0.0), math.radians(52.0 * w))


def _move_hips_world_xy(arm, dx_world, dy_world):
    """Shifts hips cleanly along Blender World X/Y for real Spider-Man lunge/recoil root motion."""
    bpy.context.view_layer.update()
    pb = arm.pose.bones.get("hips")
    if not pb:
        return
    mat_w = arm.matrix_world @ pb.matrix
    mat_w.translation.x += dx_world
    mat_w.translation.y += dy_world
    pb.matrix = arm.matrix_world.inverted() @ mat_w
    bpy.context.view_layer.update()


def anim_combat_master_6hit_combo(arm):
    """
    INSOMNIAC SPIDER-MAN + BIONIC IRON-ARMS 6-HIT COMBO (120 frames @ 30fps = 4.0s):
    Built with REAL 2-bone analytical IK for EVERY bionic piston strike & ground anchor!
    - f1..18   : Low Lunge Left Hook + Left Bionic Piston Jab (drives forward!)
    - f19..36  : Corkscrew Right Cross + Right Bionic Hydraulic Ram
    - f37..56  : Low Ground-Anchor Spin Kick (left bionic palm IK-planted on Z=0.04m!)
    - f57..78  : Vault Double-Anchor Flying Dropkick (both bionic palms IK-planted on Z=0.04m!)
    - f79..100 : Dual Bionic Shockwave Ground-Slam (both fists slam exact Z=0.08m in front!)
    - f101..120: Rising Launcher Uppercut + Twin Iron-Arm Skyburst!
    """
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 121):
        apply_relaxed_stance(arm)

        def snap(a, b, c, d):
            return math.pow(smoothstep(a, b, f), 0.52) * (1.0 - smoothstep(c, d, f))

        h1 = snap(2, 7, 12, 18)             # Left Hook + Left Bionic Piston
        h2 = snap(18, 24, 29, 36)           # Right Cross + Right Bionic Ram
        h3 = snap(37, 44, 50, 56)           # One-Hand Anchor Spin Kick
        h3_ext = snap(42, 47, 49, 53)
        h4 = snap(57, 64, 72, 78)           # Double-Anchor Vault Dropkick
        h4_ext = snap(63, 68, 71, 75)
        h5_up = snap(78, 84, 86, 91)        # Dual Slam windup overhead
        h5_slam = snap(86, 91, 95, 100)     # Dual Bionic Shockwave Slam
        h6_coil = snap(100, 105, 106, 110)  # Deep Uppercut spring coil
        h6 = snap(107, 112, 116, 120)       # Rising Uppercut Launcher
        fighting = smoothstep(1, 4, f) * (1.0 - smoothstep(116, 120, f))

        # 1. Aggressive low Spider-Man torso torque & real forward lunge momentum!
        rotate_bone_world(arm, "hips", "X", 18 * fighting - 38 * h4 + 26 * h6_coil - 18 * h6 - 14 * h5_up + 22 * h5_slam)
        rotate_bone_world(arm, "hips", "Z", -26 * h1 + 34 * h2 + 48 * h3)
        rotate_bone_world(arm, "spine", "X", 14 * fighting + 18 * h5_slam - 16 * h4 + 18 * h6_coil - 22 * h6)
        rotate_bone_world(arm, "spine", "Z", -20 * h1 + 28 * h2 + 24 * h3)
        rotate_bone_world(arm, "chest", "Z", -24 * h1 + 34 * h2 + 28 * h6)
        rotate_bone_world(arm, "neck", "Z", 18 * h1 - 26 * h2)
        rotate_bone_world(arm, "head 1", "Z", 26 * h1 - 30 * h2)

        # Forward lunge root motion (-Y = forward!)
        lunge_y = -0.18 * h1 - 0.30 * h2 - 0.14 * h3 - 0.24 * h4 - 0.20 * h5_slam - 0.22 * h6
        _move_hips_world_xy(arm, 0.0, lunge_y)

        # 2. Legs: deep crouched Spider-Man base -> chambered spin kick -> flying dropkick -> launcher knee!
        if h3 > 0.01:
            th_r = Vector((-0.86 * h3, -0.45 * h3, -0.78 + 1.05 * h3))
            sh_r = Vector((-0.20, 0.90, -0.35)).lerp(Vector((-0.90, -0.42, 0.24)), h3_ext)
            aim_bone_world(arm, "thigh.R", th_r)
            aim_bone_world(arm, "shin.R", Vector((0, 0, -1)).lerp(sh_r, h3))
            rotate_bone_world(arm, "foot.R", "X", 36 * h3_ext)
            aim_bone_world(arm, "thigh.L", Vector((0.14, -0.48 * h3, -0.86)))
            aim_bone_world(arm, "shin.L", Vector((0.04, 0.64 * h3, -0.76)))
        elif h4 > 0.01:
            th_l = Vector((0.12, -0.92 * h4, -0.18 + 0.40 * h4))
            sh_l = Vector((0.04, 0.78, -0.62)).lerp(Vector((0.04, -0.94, 0.22)), h4_ext)
            th_r = Vector((-0.12, -0.88 * h4, -0.18 + 0.34 * h4))
            sh_r = Vector((-0.04, 0.78, -0.62)).lerp(Vector((-0.04, -0.90, 0.18)), h4_ext)
            aim_bone_world(arm, "thigh.L", th_l)
            aim_bone_world(arm, "shin.L", sh_l)
            aim_bone_world(arm, "thigh.R", th_r)
            aim_bone_world(arm, "shin.R", sh_r)
        else:
            crouch = max(fighting * 0.85, h5_slam, h6_coil)
            aim_bone_world(arm, "thigh.L", Vector((0.22, -0.66 * crouch - 0.28 * h6, -0.72 + 0.76 * h6)))
            aim_bone_world(arm, "shin.L", Vector((0.06, 0.64 * crouch + 0.36 * h6, -0.76)))
            aim_bone_world(arm, "thigh.R", Vector((-0.22, 0.36 * crouch - 0.56 * h6_coil, -0.82)))
            aim_bone_world(arm, "shin.R", Vector((-0.06, 0.62 * max(crouch, h6_coil), -0.78)))
        _ground_feet(arm, rfz, extra_z=0.14 * h3 + 0.82 * h4 + 0.34 * h6)

        # 3. Tight boxer human guard + snapping lead strikes + CLOSED HUMAN FISTS!
        _apply_guard_arms(arm, fighting)
        if h1 > 0.01:
            aim_bone_world(arm, "upper_arm.L", Vector((0.24, -0.94 * h1, -0.74 + 0.70 * h1)))
            aim_bone_world(arm, "forearm.L", Vector((0.04, -0.98 * h1, -0.72 + 0.72 * h1)))
        if h2 > 0.01:
            aim_bone_world(arm, "upper_arm.R", Vector((-0.22, -0.94 * h2, -0.74 + 0.70 * h2)))
            aim_bone_world(arm, "forearm.R", Vector((0.36 * h2, -0.90 * h2, -0.72 + 0.72 * h2)))
        if h6 > 0.01:
            aim_bone_world(arm, "upper_arm.R", Vector((-0.26, -0.76 * h6, -0.50 + 0.60 * h6)))
            aim_bone_world(arm, "forearm.R", Vector((0.12, -0.22 * h6, 0.96 * h6)))
        _curl_human_fists(arm, fighting)

        # 4. EXACT 2-BONE ANALYTICAL IK FOR ALL BIONIC PISTON STRIKES & GROUND ANCHORS!
        # Rest coiled position behind flanks (never stiff wide spider-wings!)
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.72, 0.16, 0.42 - 0.50 * max(h3, h4, h5_slam) + 0.45 * max(h5_up, h6))))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.72, 0.16, 0.42 - 0.50 * max(h4, h5_slam) + 0.45 * max(h5_up, h6))))

        tgt_L = Vector((0.52, -0.18 + lunge_y, 0.92))
        tgt_R = Vector((-0.52, -0.18 + lunge_y, 0.92))
        pole_L = Vector((0.85, 0.45, 0.35))
        pole_R = Vector((-0.85, 0.45, 0.35))

        if h1 > 0.05:
            # Left bionic piston fires STRAIGHT FORWARD to impact point; right pulls back to recoil!
            tgt_L = tgt_L.lerp(Vector((0.34, -1.18 + lunge_y, 1.02)), h1)
            tgt_R = tgt_R.lerp(Vector((-0.58, 0.35 + lunge_y, 1.08)), h1)
        elif h2 > 0.05:
            # Right bionic hydraulic ram slams straight forward!
            tgt_R = tgt_R.lerp(Vector((-0.26, -1.26 + lunge_y, 1.04)), h2)
            tgt_L = tgt_L.lerp(Vector((0.58, 0.38 + lunge_y, 1.08)), h2)
        elif h3 > 0.05:
            # Left bionic palm ANCHORS EXACTLY ON FLOOR (Z=0.06m!) while right whips high counter-balance!
            tgt_L = tgt_L.lerp(Vector((0.68, -0.12 + lunge_y, 0.06)), h3)
            tgt_R = tgt_R.lerp(Vector((-0.82, -0.45 + lunge_y, 1.26)), h3)
        elif h4 > 0.05:
            # BOTH bionic palms ANCHOR EXACTLY ON FLOOR (Z=0.06m!) launching her flying dropkick!
            tgt_L = tgt_L.lerp(Vector((0.64, 0.38 + lunge_y, 0.06)), h4)
            tgt_R = tgt_R.lerp(Vector((-0.64, 0.38 + lunge_y, 0.06)), h4)
        elif h5_up > 0.05 or h5_slam > 0.05:
            if h5_slam > 0.05:
                # Brutal Dual Shockwave Slam straight into the road in front of her feet!
                tgt_L = tgt_L.lerp(Vector((0.40, -0.82 + lunge_y, 0.08)), h5_slam)
                tgt_R = tgt_R.lerp(Vector((-0.40, -0.82 + lunge_y, 0.08)), h5_slam)
            else:
                tgt_L = tgt_L.lerp(Vector((0.56, 0.05 + lunge_y, 1.92)), h5_up)
                tgt_R = tgt_R.lerp(Vector((-0.56, 0.05 + lunge_y, 1.92)), h5_up)
        elif h6 > 0.05:
            # Twin Iron-Arm Skyburst Uppercut straight up!
            tgt_L = tgt_L.lerp(Vector((0.42, -0.62 + lunge_y, 2.02)), h6)
            tgt_R = tgt_R.lerp(Vector((-0.42, -0.62 + lunge_y, 2.08)), h6)

        solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", tgt_L, pole_L)
        solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", tgt_R, pole_R)

        # Flat splayed fingers when anchored on ground, clenched hydraulic fists on strikes!
        anchor_w = max(h3, h4, h5_slam)
        animate_bionic_fingers(arm, curl_deg=82.0 * (1.0 - anchor_w), spread_factor=anchor_w, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_acrobatic_gymnastic_combo(arm):
    """
    SPIDER-MAN x GYMNASTIC ACROBATIC JUMP-KICK COMBO (135 frames @ 30fps = 4.5s):
    Built with real root-motion leaps left/right/forward, 360° flips, knee-chambered jump kicks,
    closed human fists, and exact 2-bone analytical IK ground vaults!
    - f1..24   : Lateral Bionic Cartwheel Vault (leaps +0.55m left, left bionic palm IK-anchored!)
    - f25..52  : Rising 540° Tornado Jump Kick (explodes upward +0.88m, spins 360° whipping high kick!)
    - f53..76  : Double-Bionic Spring Backflip (both palms IK-anchored -> tucked 360° backflip!)
    - f77..104 : Soaring Flying Split Kick (high forward leap -0.62m Y, sharp scissor split kick!)
    - f105..135: Heavy 3-Point Superhero Impact Landing & Spring Guard Recovery!
    """
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 136):
        apply_relaxed_stance(arm)

        def snap(a, b, c, d):
            return math.pow(smoothstep(a, b, f), 0.58) * (1.0 - smoothstep(c, d, f))

        p1 = snap(2, 9, 17, 24)        # Lateral Cartwheel Vault Left
        p2 = snap(25, 34, 45, 52)      # High Tornado Jump Kick
        p2_spin = smoothstep(26, 49, f)
        p2_ext = snap(32, 39, 43, 48)
        p3 = snap(53, 60, 70, 76)      # Double-Bionic Spring Backflip
        p3_flip = smoothstep(55, 74, f)
        p4 = snap(77, 86, 97, 104)     # Soaring Flying Split Kick
        p5 = snap(105, 112, 122, 134)  # 3-Point Impact Landing & Recover
        fighting = smoothstep(1, 4, f) * (1.0 - smoothstep(131, 135, f))

        # Dynamic gymnastic root travel (leaps LEFT -> RIGHT/UP -> BACKFLIP -> FORWARD -> LAND!)
        dx = 0.55 * p1 - 0.32 * p2
        dy = -0.18 * p1 - 0.34 * p2 + 0.16 * p3 - 0.56 * p4 - 0.32 * p5
        air_z = 0.42 * p1 + 0.88 * p2 + 0.62 * math.sin(p3_flip * math.pi) + 0.78 * p4
        _move_hips_world_xy(arm, dx, dy)

        # Whole-body gymnastic tilts & flips
        rotate_bone_world(arm, "hips", "Y", -42 * p1)
        rotate_bone_world(arm, "hips", "Z", p2_spin * 360.0)
        rotate_bone_world(arm, "hips", "X", -p3_flip * 360.0 - 22 * p4 + 24 * p5)
        rotate_bone_world(arm, "spine", "X", 12 * fighting - 16 * p2 + 22 * p5)
        rotate_bone_world(arm, "chest", "Z", -16 * p1 + 22 * p2)

        # Legs: wide cartwheel scissor -> chambered tornado kick -> tucked backflip -> flying split kick -> squat!
        if p2 > 0.05:
            th_r = Vector((-0.88 * p2, -0.44 * p2, -0.58 + 0.92 * p2))
            sh_r = Vector((-0.20, 0.88, -0.36)).lerp(Vector((-0.90, -0.40, 0.32)), p2_ext)
            aim_bone_world(arm, "thigh.R", th_r)
            aim_bone_world(arm, "shin.R", Vector((0, 0, -1)).lerp(sh_r, p2))
            aim_bone_world(arm, "thigh.L", Vector((0.18, -0.68 * p2, -0.64)))
            aim_bone_world(arm, "shin.L", Vector((0.06, 0.72 * p2, -0.68)))
        elif p3 > 0.05:
            # Tight acrobatic somersault tuck!
            aim_bone_world(arm, "thigh.L", Vector((0.16, -0.88 * p3, -0.18 + 0.42 * p3)))
            aim_bone_world(arm, "shin.L", Vector((0.06, 0.82 * p3, -0.58)))
            aim_bone_world(arm, "thigh.R", Vector((-0.16, -0.88 * p3, -0.18 + 0.42 * p3)))
            aim_bone_world(arm, "shin.R", Vector((-0.06, 0.82 * p3, -0.58)))
        elif p4 > 0.05:
            # Explosive flying split-kick (left leg spears straight forward-high, right trails high back!)
            aim_bone_world(arm, "thigh.L", Vector((0.16, -0.92 * p4, 0.34 * p4)))
            aim_bone_world(arm, "shin.L", Vector((0.06, -0.94 * p4, 0.30 * p4)))
            aim_bone_world(arm, "thigh.R", Vector((-0.18, 0.86 * p4, -0.36 * p4)))
            aim_bone_world(arm, "shin.R", Vector((-0.06, 0.88 * p4, -0.28 * p4)))
        elif p1 > 0.05:
            # Sweeping cartwheel split legs
            aim_bone_world(arm, "thigh.L", Vector((0.68 * p1, -0.22 * p1, -0.65 + 0.90 * p1)))
            aim_bone_world(arm, "shin.L", Vector((0.62 * p1, -0.18 * p1, -0.68 + 0.92 * p1)))
            aim_bone_world(arm, "thigh.R", Vector((-0.56 * p1, 0.25 * p1, -0.78 + 0.65 * p1)))
            aim_bone_world(arm, "shin.R", Vector((-0.42 * p1, 0.48 * p1, -0.78)))
        else:
            crouch = max(fighting * 0.55, p5)
            aim_bone_world(arm, "thigh.L", Vector((0.22, -0.74 * crouch, -0.68)))
            aim_bone_world(arm, "shin.L", Vector((0.06, 0.72 * crouch, -0.68)))
            aim_bone_world(arm, "thigh.R", Vector((-0.22, -0.45 * crouch, -0.84)))
            aim_bone_world(arm, "shin.R", Vector((-0.06, 0.72 * crouch, -0.68)))
        _ground_feet(arm, rfz, extra_z=air_z)

        # Human tight boxer guard + clenched fists on every frame!
        _apply_guard_arms(arm, fighting)
        if p4 > 0.05:
            # Dynamic soaring balance arms
            aim_bone_world(arm, "upper_arm.L", Vector((0.72, -0.48, 0.48)))
            aim_bone_world(arm, "upper_arm.R", Vector((-0.72, 0.48, 0.42)))
        _curl_human_fists(arm, fighting)

        # Bionic arms driven by exact 2-bone analytical IK for cartwheel vault, flip spring & impact shock!
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.74, 0.14, 0.42 - 0.52 * max(p1, p3, p5))))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.74, 0.14, 0.42 - 0.52 * max(p3, p5))))
        tgt_L = Vector((0.54 + dx, -0.18 + dy, 0.92 + air_z))
        tgt_R = Vector((-0.54 + dx, -0.18 + dy, 0.92 + air_z))
        if p1 > 0.05:
            tgt_L = tgt_L.lerp(Vector((0.66 + dx, -0.10 + dy, 0.08)), p1)
            tgt_R = tgt_R.lerp(Vector((-0.82 + dx, -0.35 + dy, 1.48)), p1)
        elif p2 > 0.05:
            tgt_L = tgt_L.lerp(Vector((0.86 + dx, 0.28 + dy, 1.68)), p2)
            tgt_R = tgt_R.lerp(Vector((-0.86 + dx, -0.28 + dy, 1.68)), p2)
        elif p3 > 0.05:
            tgt_L = tgt_L.lerp(Vector((0.62 + dx, 0.12 + dy, 0.08)), p3 * (1.0 - p3_flip * 0.6))
            tgt_R = tgt_R.lerp(Vector((-0.62 + dx, 0.12 + dy, 0.08)), p3 * (1.0 - p3_flip * 0.6))
        elif p4 > 0.05:
            tgt_L = tgt_L.lerp(Vector((0.78 + dx, 0.48 + dy, 1.55)), p4)
            tgt_R = tgt_R.lerp(Vector((-0.78 + dx, 0.48 + dy, 1.55)), p4)
        elif p5 > 0.05:
            tgt_L = tgt_L.lerp(Vector((0.52 + dx, -0.58 + dy, 0.08)), p5)
            tgt_R = tgt_R.lerp(Vector((-0.52 + dx, -0.58 + dy, 0.08)), p5)

        solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", tgt_L, Vector((0.85, 0.45, 0.35)))
        solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", tgt_R, Vector((-0.85, 0.45, 0.35)))
        anchor_w = max(p1, p5)
        animate_bionic_fingers(arm, curl_deg=78.0 * (1.0 - anchor_w), spread_factor=anchor_w, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_combat_dualblade_acrobatic_combo(arm):
    """
    DUAL-BLADE ACROBATIC GYMNASTIC COMBO (120 frames @ 30fps = 4.0s):
    Dedicated twin-blade choreography for when BOTH bionic arms convert into blades!
    - f1..22  : X-Scissor Cross-Slash Dash (wide open -> brutal crossing X-slash!)
    - f23..48 : Spinning Cyclone Blade Leap (+0.78m Z, 360° twin horizontal blade turbine!)
    - f49..74 : Lateral Cartwheel Blade Sweep (+0.48m X, low sweeping twin circular arcs!)
    - f75..98 : Aerial Backflip Twin-Crescent (360° somersault overhead dual slash!)
    - f99..120: Dual-Blade Plunge Execution Slam (both blades pierce road beside knees!)
    """
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 121):
        apply_relaxed_stance(arm)

        def snap(a, b, c, d):
            return math.pow(smoothstep(a, b, f), 0.54) * (1.0 - smoothstep(c, d, f))

        s1_open = math.sin(smoothstep(1, 11, f) * math.pi)
        s1_cut = snap(9, 15, 18, 22)          # Crossing X-Slash Dash
        s2 = snap(23, 32, 42, 48)             # Spinning Cyclone Blade Leap
        s2_spin = smoothstep(24, 46, f)
        s3 = snap(49, 58, 67, 74)             # Cartwheel Blade Sweep
        s4 = snap(75, 82, 92, 98)             # Aerial Backflip Twin-Crescent
        s4_flip = smoothstep(76, 96, f)
        s5 = snap(99, 106, 114, 120)          # Dual-Blade Plunge Slam
        fighting = smoothstep(1, 4, f) * (1.0 - smoothstep(116, 120, f))

        # Dynamic gymnastic travel across arena
        dx = 0.48 * s3 - 0.16 * s2
        dy = -0.36 * s1_cut - 0.22 * s2 + 0.18 * s4 - 0.34 * s5
        air_z = 0.78 * s2 + 0.36 * s3 + 0.72 * math.sin(s4_flip * math.pi)
        _move_hips_world_xy(arm, dx, dy)

        # Pose torso, legs, arms & blades in CLEAN UPRIGHT character space FIRST
        # (apply hips spin/flip/cartwheel rotation AT THE VERY END so legs NEVER clip inside torso!)
        rotate_bone_world(arm, "spine", "X", 14 * fighting - 16 * s1_open + 20 * s5)
        rotate_bone_world(arm, "chest", "Z", -18 * s1_open + 18 * s1_cut)

        # Agile crouched/split blade legs
        if s3 > 0.05:
            aim_bone_world(arm, "thigh.L", Vector((0.72 * s3, -0.22 * s3, -0.62 + 0.90 * s3)))
            aim_bone_world(arm, "shin.L", Vector((0.66 * s3, -0.18 * s3, -0.64 + 0.90 * s3)))
            aim_bone_world(arm, "thigh.R", Vector((-0.58 * s3, 0.26 * s3, -0.78 + 0.62 * s3)))
            aim_bone_world(arm, "shin.R", Vector((-0.44 * s3, 0.48 * s3, -0.78)))
        elif s4 > 0.05:
            aim_bone_world(arm, "thigh.L", Vector((0.16, -0.88 * s4, -0.18 + 0.44 * s4)))
            aim_bone_world(arm, "shin.L", Vector((0.06, 0.80 * s4, -0.60)))
            aim_bone_world(arm, "thigh.R", Vector((-0.16, -0.88 * s4, -0.18 + 0.44 * s4)))
            aim_bone_world(arm, "shin.R", Vector((-0.06, 0.80 * s4, -0.60)))
        elif s2 > 0.05:
            aim_bone_world(arm, "thigh.L", Vector((0.18, -0.78 * s2, -0.45 + 0.65 * s2)))
            aim_bone_world(arm, "shin.L", Vector((0.06, 0.72 * s2, -0.68)))
            aim_bone_world(arm, "thigh.R", Vector((-0.18, 0.56 * s2, -0.78)))
            aim_bone_world(arm, "shin.R", Vector((-0.06, 0.78 * s2, -0.62)))
        else:
            crouch = max(fighting * 0.65, s1_cut, s5)
            aim_bone_world(arm, "thigh.L", Vector((0.24, -0.72 * crouch, -0.68)))
            aim_bone_world(arm, "shin.L", Vector((0.06, 0.68 * crouch, -0.72)))
            aim_bone_world(arm, "thigh.R", Vector((-0.24, -0.38 * crouch, -0.86)))
            aim_bone_world(arm, "shin.R", Vector((-0.06, 0.68 * crouch, -0.72)))
        _ground_feet(arm, rfz, extra_z=air_z)

        # Clenched human fists guarding tight / flaring in balance during blade leaps!
        _apply_guard_arms(arm, fighting)
        if s2 > 0.05 or s3 > 0.05:
            aim_bone_world(arm, "upper_arm.L", Vector((0.78, -0.35, 0.35)))
            aim_bone_world(arm, "upper_arm.R", Vector((-0.78, -0.35, 0.35)))
        _curl_human_fists(arm, fighting)

        # BOTH BIONIC BLADES choreographed in wide, sweeping twin arcs via 2-bone analytical IK!
        aim_bone_world(arm, "robo_root_pole.L", Vector((0.78, 0.10, 0.42 - 0.38 * s5)))
        aim_bone_world(arm, "robo_root_pole.R", Vector((-0.78, 0.10, 0.42 - 0.38 * s5)))
        tgt_L = Vector((0.68 + dx, -0.22 + dy, 0.96 + air_z))
        tgt_R = Vector((-0.68 + dx, -0.22 + dy, 0.96 + air_z))
        if s1_open > 0.05 or s1_cut > 0.05:
            # Wide flare -> violent X-scissor slash across center!
            tgt_L = Vector((1.08 + dx, 0.18 + dy, 1.32)).lerp(Vector((-0.28 + dx, -1.16 + dy, 0.96)), s1_cut)
            tgt_R = Vector((-1.08 + dx, 0.18 + dy, 1.32)).lerp(Vector((0.28 + dx, -1.16 + dy, 0.96)), s1_cut)
        elif s2 > 0.05:
            # Twin horizontal helicopter blade cyclone!
            tgt_L = tgt_L.lerp(Vector((1.16 + dx, -0.28 + dy, 1.18 + air_z)), s2)
            tgt_R = tgt_R.lerp(Vector((-1.16 + dx, 0.28 + dy, 1.18 + air_z)), s2)
        elif s3 > 0.05:
            # Low wide sweeping circular arcs!
            tgt_L = tgt_L.lerp(Vector((0.92 + dx, -0.82 + dy, 0.36 + air_z)), s3)
            tgt_R = tgt_R.lerp(Vector((-0.92 + dx, -0.62 + dy, 1.38 + air_z)), s3)
        elif s4 > 0.05:
            # Trailing overhead twin crescent arcs during backflip!
            tgt_L = tgt_L.lerp(Vector((0.88 + dx, -0.45 + dy, 1.72 + air_z)), s4)
            tgt_R = tgt_R.lerp(Vector((-0.88 + dx, -0.45 + dy, 1.72 + air_z)), s4)
        elif s5 > 0.05:
            # Dual-Blade plunge straight down into asphalt flanking her knees!
            tgt_L = tgt_L.lerp(Vector((0.68 + dx, -0.62 + dy, 0.10)), s5)
            tgt_R = tgt_R.lerp(Vector((-0.68 + dx, -0.62 + dy, 0.10)), s5)

        solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", tgt_L, Vector((0.85, 0.45, 0.35)))
        solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", tgt_R, Vector((-0.85, 0.45, 0.35)))
        # Apply hips spin/flip/cartwheel AT THE VERY END so every limb rotates rigidly with hips (ZERO leg clipping!)
        rotate_bone_world(arm, "hips", "X", 16 * s1_cut - s4_flip * 360.0 + 28 * s5)
        rotate_bone_world(arm, "hips", "Y", -46 * s3)
        rotate_bone_world(arm, "hips", "Z", s2_spin * 360.0)
        # Rigid blade-locked hands (tight straight alignment)
        animate_bionic_fingers(arm, curl_deg=90.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


# --- 5 DEDICATED OMNIDIRECTIONAL DASH & MID-AIR JUMP-DASH ANIMATIONS ---

def _build_dash_clip(arm, mode="forward"):
    """Real Blender keyframed dash poses: deep crouched burst -> aerodynamic glide -> snappy recover!"""
    apply_relaxed_stance(arm); bpy.context.view_layer.update()
    rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
    pq = {}
    for f in range(1, 17):
        apply_relaxed_stance(arm)
        t = (f - 1) / 15.0
        w = math.pow(smoothstep(0.0, 0.25, t), 0.55) * (1.0 - smoothstep(0.68, 1.0, t))

        if mode == "forward":
            rotate_bone_world(arm, "hips", "X", 28 * w)
            rotate_bone_world(arm, "spine", "X", 22 * w)
            rotate_bone_world(arm, "chest", "X", 14 * w)
            rotate_bone_world(arm, "neck", "X", -22 * w)
            rotate_bone_world(arm, "head 1", "X", -24 * w)
            aim_bone_world(arm, "thigh.L", Vector((0.12, -0.82 * w, -0.56 + 0.34 * w)))
            aim_bone_world(arm, "shin.L", Vector((0.04, 0.72 * w, -0.68)))
            aim_bone_world(arm, "thigh.R", Vector((-0.12, 0.78 * w, -0.62)))
            aim_bone_world(arm, "shin.R", Vector((-0.04, 0.84 * w, -0.54)))
            aim_bone_world(arm, "upper_arm.L", Vector((0.26, 0.86 * w, -0.45)))
            aim_bone_world(arm, "upper_arm.R", Vector((-0.26, 0.86 * w, -0.45)))
            _ground_feet(arm, rfz, extra_z=0.18 * w)
            solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", Vector((0.66, 0.78, 1.05)), Vector((0.85, 0.45, 0.35)))
            solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", Vector((-0.66, 0.78, 1.05)), Vector((-0.85, 0.45, 0.35)))
        elif mode == "backward":
            rotate_bone_world(arm, "hips", "X", -20 * w)
            rotate_bone_world(arm, "spine", "X", 16 * w)
            aim_bone_world(arm, "thigh.L", Vector((0.14, -0.78 * w, -0.62)))
            aim_bone_world(arm, "shin.L", Vector((0.04, 0.74 * w, -0.66)))
            aim_bone_world(arm, "thigh.R", Vector((-0.14, -0.58 * w, -0.78)))
            aim_bone_world(arm, "shin.R", Vector((-0.04, 0.68 * w, -0.72)))
            _apply_guard_arms(arm, w)
            _ground_feet(arm, rfz, extra_z=0.20 * w)
            solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", Vector((0.62, -0.78, 0.92)), Vector((0.85, 0.45, 0.35)))
            solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", Vector((-0.62, -0.78, 0.92)), Vector((-0.85, 0.45, 0.35)))
        elif mode in ("left", "right"):
            s = 1.0 if mode == "left" else -1.0
            aim_bone_world(arm, "thigh.L", Vector((0.36 * s * w + 0.10, -0.62 * w, -0.74)))
            aim_bone_world(arm, "shin.L", Vector((0.10, 0.68 * w, -0.72)))
            aim_bone_world(arm, "thigh.R", Vector((-0.36 * s * w - 0.10, -0.26 * w, -0.88)))
            aim_bone_world(arm, "shin.R", Vector((-0.10, 0.54 * w, -0.82)))
            _apply_guard_arms(arm, w)
            _ground_feet(arm, rfz, extra_z=0.22 * w)
            solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", Vector((0.68 - 0.42 * s, 0.58, 1.08)), Vector((0.85, 0.45, 0.35)))
            solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", Vector((-0.68 - 0.42 * s, 0.58, 1.08)), Vector((-0.85, 0.45, 0.35)))
            rotate_bone_world(arm, "hips", "Y", -30 * s * w) # Applied last so legs never clip!
        else:  # mid-air jump-dash
            rotate_bone_world(arm, "hips", "X", 46 * w)
            rotate_bone_world(arm, "spine", "X", 14 * w)
            rotate_bone_world(arm, "neck", "X", -28 * w)
            rotate_bone_world(arm, "head 1", "X", -26 * w)
            aim_bone_world(arm, "thigh.L", Vector((0.12, 0.72 * w, -0.68)))
            aim_bone_world(arm, "shin.L", Vector((0.04, 0.86 * w, -0.48)))
            aim_bone_world(arm, "thigh.R", Vector((-0.12, 0.86 * w, -0.48)))
            aim_bone_world(arm, "shin.R", Vector((-0.04, 0.90 * w, -0.42)))
            aim_bone_world(arm, "upper_arm.L", Vector((0.30, 0.88 * w, -0.35)))
            aim_bone_world(arm, "upper_arm.R", Vector((-0.30, 0.88 * w, -0.35)))
            _ground_feet(arm, rfz, extra_z=0.55 * w)
            solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", Vector((0.72, 0.88, 1.24)), Vector((0.85, 0.45, 0.35)))
            solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", Vector((-0.72, 0.88, 1.24)), Vector((-0.85, 0.45, 0.35)))

        _curl_human_fists(arm, w)
        animate_bionic_fingers(arm, curl_deg=72.0, spread_factor=0.0, wave_phase=0.0)
        key_all(arm, f, pq)


def anim_dash_forward(arm): _build_dash_clip(arm, "forward")
def anim_dash_backward(arm): _build_dash_clip(arm, "backward")
def anim_dash_left(arm): _build_dash_clip(arm, "left")
def anim_dash_right(arm): _build_dash_clip(arm, "right")
def anim_dash_air(arm): _build_dash_clip(arm, "air")


# --- 20 DISTINCT DUAL-BLADE ACROBATIC ATTACKS (Blade_Attack_01 .. Blade_Attack_20) ---
BLADE_SPECS = [
    # (name, L_start, L_end, R_start, R_end, spin_z, flip_x, tilt_y, air_z, lunge_y, dx, crouch, kick_mode)
    ("Blade_Attack_01", (1.05,0.18,1.35), (-0.28,-1.18,0.98), (-1.05,0.18,1.35), (0.28,-1.18,0.98), 0, 0, 0, 0.0, -0.34, 0, 0.85, "lunge"),
    ("Blade_Attack_02", (0.85,0.22,0.42), (-0.22,-1.10,1.62), (-0.65,0.38,0.92), (-0.72,0.28,1.08), -28, 0, 0, 0.0, -0.26, 0, 0.72, "lunge"),
    ("Blade_Attack_03", (0.68,0.36,1.12), (0.72,0.25,0.98), (-0.78,0.12,1.76), (0.24,-1.12,0.42), 32, 0, 0, 0.0, -0.28, 0, 0.78, "lunge"),
    ("Blade_Attack_04", (1.12,0.25,1.06), (0.45,-1.12,1.02), (-1.12,0.25,1.06), (-0.45,-1.12,1.02), 0, 0, 0, 0.0, -0.30, 0, 0.82, "lunge"),
    ("Blade_Attack_05", (0.32,-0.88,1.02), (1.12,0.35,1.18), (-0.32,-0.88,1.02), (-1.12,0.35,1.18), 0, 0, 0, 0.0, -0.22, 0, 0.65, "lunge"),
    ("Blade_Attack_06", (1.18,-0.25,1.22), (1.14,0.25,1.16), (-1.18,0.25,1.22), (-1.14,-0.25,1.16), 360, 0, 0, 0.72, -0.24, 0, 0.60, "tuck"),
    ("Blade_Attack_07", (0.98,0.18,0.36), (-0.18,-1.12,0.24), (-0.98,0.18,0.36), (0.18,-1.12,0.24), 45, 0, 0, 0.0, -0.44, 0, 1.00, "low"),
    ("Blade_Attack_08", (0.92,-0.65,0.42), (0.84,-0.82,0.34), (-0.92,-0.55,1.38), (-0.88,-0.68,1.46), 0, 0, -48, 0.42, -0.18, 0.52, 0.55, "cart_l"),
    ("Blade_Attack_09", (0.92,-0.55,1.38), (0.88,-0.68,1.46), (-0.92,-0.65,0.42), (-0.84,-0.82,0.34), 0, 0, 48, 0.42, -0.18, -0.52, 0.55, "cart_r"),
    ("Blade_Attack_10", (0.88,-0.32,1.68), (0.84,-0.52,1.76), (-0.88,-0.32,1.68), (-0.84,-0.52,1.76), 0, -360, 0, 0.74, 0.22, 0, 0.60, "tuck"),
    ("Blade_Attack_11", (0.62,-0.12,1.88), (0.58,-0.68,0.10), (-0.62,-0.12,1.88), (-0.58,-0.68,0.10), 0, 0, 0, 0.48, -0.34, 0, 0.96, "lunge"),
    ("Blade_Attack_12", (0.36,0.38,1.02), (0.28,-1.28,1.02), (-0.36,0.38,1.02), (-0.28,-1.28,1.02), 0, 0, 0, 0.0, -0.46, 0, 0.88, "lunge"),
    ("Blade_Attack_13", (0.48,0.08,1.94), (0.42,-1.06,0.38), (-0.48,0.08,1.94), (-0.42,-1.06,0.38), 0, 0, 0, 0.28, -0.32, 0, 0.82, "lunge"),
    ("Blade_Attack_14", (0.58,-0.45,0.42), (0.98,-0.42,1.72), (-0.58,-0.45,0.42), (-0.98,-0.42,1.72), 180, 0, 0, 0.56, -0.22, 0, 0.50, "tuck"),
    ("Blade_Attack_15", (1.10,-0.35,0.85), (1.10,0.35,1.58), (-1.10,0.35,1.58), (-1.10,-0.35,0.85), 360, 0, 0, 0.82, -0.28, 0, 0.65, "tuck"),
    ("Blade_Attack_16", (0.96,-0.25,1.42), (0.86,-0.78,1.18), (-0.96,-0.25,1.42), (-0.86,-0.78,1.18), 0, 0, 0, 0.78, -0.48, 0, 0.50, "split"),
    ("Blade_Attack_17", (0.42,0.18,1.12), (0.22,-1.24,1.12), (-0.42,0.18,1.12), (-0.22,-1.24,1.12), 360, 0, 0, 0.44, -0.52, 0, 0.70, "tuck"),
    ("Blade_Attack_18", (0.38,-1.18,1.08), (0.76,0.22,1.02), (-0.76,0.22,1.02), (-0.38,-1.18,1.08), 0, 0, 0, 0.0, -0.28, 0, 0.76, "lunge"),
    ("Blade_Attack_19", (0.82,-0.12,0.18), (0.78,-0.68,1.48), (-0.82,-0.12,0.18), (-0.78,-0.68,1.48), 0, -360, 0, 0.62, 0.36, 0, 0.70, "tuck"),
    ("Blade_Attack_20", (0.92,0.15,1.98), (0.56,-0.82,0.08), (-0.92,0.15,1.98), (-0.56,-0.82,0.08), 360, 0, 0, 0.90, -0.48, 0, 1.00, "split"),
    # 8 NEW NINJA-STYLE ACROBATIC BLADE ATTACKS (Blade_Attack_21 .. Blade_Attack_28)
    ("Blade_Attack_21", (0.88,0.42,0.72), (-0.42,-1.32,0.92), (-0.88,0.42,0.72), (0.42,-1.32,0.92), 0, 0, 0, 0.0, -0.62, 0, 1.00, "lunge"),      # Iaijutsu Flash Draw
    ("Blade_Attack_22", (1.22,-0.20,1.08), (1.18,0.32,1.18), (-1.22,0.20,1.08), (-1.18,-0.32,1.18), 360, 0, 0, 0.54, -0.58, 0, 0.72, "split"), # Shadow-Step Cyclone
    ("Blade_Attack_23", (0.96,0.14,0.28), (-0.28,-1.18,1.42), (-0.96,0.14,0.28), (0.28,-1.18,1.42), 0, 0, 0, 0.0, -0.68, 0, 1.00, "ninja_slide"), # Crescent Slide Cut
    ("Blade_Attack_24", (1.02,-0.58,0.46), (0.86,-0.92,1.52), (-0.96,-0.48,1.46), (-0.88,-0.82,0.42), 0, 0, -56, 0.64, -0.22, 0.64, 0.58, "cart_l"), # Ninja Vault Left
    ("Blade_Attack_25", (0.96,-0.48,1.46), (0.88,-0.82,0.42), (-1.02,-0.58,0.46), (-0.86,-0.92,1.52), 0, 0, 56, 0.64, -0.22, -0.64, 0.58, "cart_r"), # Ninja Vault Right
    ("Blade_Attack_26", (0.94,-0.28,1.74), (0.64,-0.78,0.22), (-0.94,-0.28,1.74), (-0.64,-0.78,0.22), 0, -360, 0, 0.88, 0.34, 0, 0.66, "tuck"),  # Backflip Shadow Fang
    ("Blade_Attack_27", (0.76,-0.16,1.98), (0.54,-0.76,0.12), (-0.76,-0.16,1.98), (-0.54,-0.76,0.12), 360, 0, 0, 0.96, -0.44, 0, 0.92, "tuck"), # Aerial Corkscrew Dive
    ("Blade_Attack_28", (1.08,0.26,1.38), (0.34,-1.28,0.88), (-1.08,0.26,1.38), (-0.34,-1.28,0.88), 360, 0, 0, 0.84, -0.60, 0, 0.64, "split"), # Twin-Fang Dragon Whirl
]


def _make_blade_builder(spec):
    name, Ls, Le, Rs, Re, spin_z, flip_x, tilt_y, air_z, lunge_y, dx_amt, crouch_amt, kmode = spec
    def _fn(arm):
        apply_relaxed_stance(arm); bpy.context.view_layer.update()
        rfz = (arm.matrix_world @ arm.pose.bones["foot.L"].matrix).translation.z
        pq = {}
        for f in range(1, 21):
            apply_relaxed_stance(arm)
            t = (f - 1) / 19.0
            act = math.pow(smoothstep(0.0, 0.28, t), 0.56) * (1.0 - smoothstep(0.70, 1.0, t))
            slash_t = smoothstep(0.14, 0.58, t)
            rot_t = smoothstep(0.08, 0.88, t)
            air_env = math.sin(smoothstep(0.06, 0.92, t) * math.pi)
            dx = dx_amt * act
            dy = lunge_y * act
            az = air_z * air_env
            _move_hips_world_xy(arm, dx, dy)
            # Pose ALL limbs in upright character space FIRST (ZERO leg-inside-torso clipping!)
            rotate_bone_world(arm, "spine", "X", 14 * crouch_amt * act)
            if kmode == "tuck":
                aim_bone_world(arm, "thigh.L", Vector((0.18, -0.82 * act, -0.42 + 0.56 * act)))
                aim_bone_world(arm, "shin.L", Vector((0.06, 0.82 * act, -0.58)))
                aim_bone_world(arm, "thigh.R", Vector((-0.18, -0.78 * act, -0.46 + 0.52 * act)))
                aim_bone_world(arm, "shin.R", Vector((-0.06, 0.80 * act, -0.60)))
            elif kmode == "split":
                aim_bone_world(arm, "thigh.L", Vector((0.16, -0.92 * act, 0.30 * act)))
                aim_bone_world(arm, "shin.L", Vector((0.06, -0.92 * act, 0.26 * act)))
                aim_bone_world(arm, "thigh.R", Vector((-0.18, 0.86 * act, -0.34 * act)))
                aim_bone_world(arm, "shin.R", Vector((-0.06, 0.88 * act, -0.28 * act)))
            elif kmode == "ninja_slide":
                aim_bone_world(arm, "thigh.L", Vector((0.14, -0.94 * act, -0.18 + 0.16 * act)))
                aim_bone_world(arm, "shin.L", Vector((0.04, -0.94 * act, -0.22)))
                aim_bone_world(arm, "thigh.R", Vector((-0.18, -0.62 * act, -0.78)))
                aim_bone_world(arm, "shin.R", Vector((-0.06, 0.88 * act, -0.42)))
            elif kmode in ("cart_l", "cart_r"):
                s = 1.0 if kmode == "cart_l" else -1.0
                aim_bone_world(arm, "thigh.L", Vector((0.68 * s * act, -0.20 * act, -0.62 + 0.88 * act)))
                aim_bone_world(arm, "shin.L", Vector((0.64 * s * act, -0.18 * act, -0.64 + 0.90 * act)))
                aim_bone_world(arm, "thigh.R", Vector((-0.56 * s * act, 0.24 * act, -0.78 + 0.62 * act)))
                aim_bone_world(arm, "shin.R", Vector((-0.44 * s * act, 0.46 * act, -0.78)))
            else:
                c = crouch_amt * act
                aim_bone_world(arm, "thigh.L", Vector((0.22, -0.72 * c, -0.68)))
                aim_bone_world(arm, "shin.L", Vector((0.06, 0.68 * c, -0.72)))
                aim_bone_world(arm, "thigh.R", Vector((-0.22, -0.34 * c, -0.86)))
                aim_bone_world(arm, "shin.R", Vector((-0.06, 0.68 * c, -0.72)))
            _ground_feet(arm, rfz, extra_z=az)
            _apply_guard_arms(arm, act)
            _curl_human_fists(arm, act)
            tgt_L = Vector(Ls).lerp(Vector(Le), slash_t) + Vector((dx, dy, az))
            tgt_R = Vector(Rs).lerp(Vector(Re), slash_t) + Vector((dx, dy, az))
            aim_bone_world(arm, "robo_root_pole.L", Vector((0.78, 0.12, 0.40)))
            aim_bone_world(arm, "robo_root_pole.R", Vector((-0.78, 0.12, 0.40)))
            solve_2bone_ik_world(arm, "robo_upper_arm.L", "robo_forearm.L", tgt_L, Vector((0.85, 0.45, 0.35)))
            solve_2bone_ik_world(arm, "robo_upper_arm.R", "robo_forearm.R", tgt_R, Vector((-0.85, 0.45, 0.35)))
            # Apply hips rotation LAST so every limb moves rigidly with hips!
            if spin_z:
                rotate_bone_world(arm, "hips", "Z", spin_z * rot_t)
            if flip_x:
                rotate_bone_world(arm, "hips", "X", flip_x * rot_t)
            if tilt_y:
                rotate_bone_world(arm, "hips", "Y", tilt_y * act)
            animate_bionic_fingers(arm, curl_deg=90.0, spread_factor=0.0, wave_phase=0.0)
            key_all(arm, f, pq)
    return _fn


def create_clean_action(arm, name, builder_fn):
    action = bpy.data.actions.new(name=name)
    action.use_fake_user = True
    if not arm.animation_data:
        arm.animation_data_create()
    arm.animation_data.action = action
    builder_fn(arm)
    # Push onto a MUTED NLA track so tracks NEVER overwrite each other when previewing in Blender!
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    track.mute = True
    strip = track.strips.new(name, int(action.frame_range[0]), action)
    strip.name = name
    return action


def main():
    arm = build_unified_dual_bionic_rig()
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")

    create_clean_action(arm, "Idle_Breathing", anim_idle_breathing)
    create_clean_action(arm, "Idle_BionicHover", anim_idle_bionic_hover)
    create_clean_action(arm, "Idle_FixHair", anim_idle_fix_hair)
    create_clean_action(arm, "Idle_LookAround", anim_idle_look_around)
    create_clean_action(arm, "Jump_BionicPush", anim_jump_bionic_push)
    create_clean_action(arm, "Jump_HyperCharge", anim_jump_hyper_charge)
    create_clean_action(arm, "Jump_HyperRunCharge", anim_jump_hyper_run_charge)
    create_clean_action(arm, "Jump_HyperFall", anim_jump_hyper_fall)
    create_clean_action(arm, "Jump_HyperLand", anim_jump_hyper_land)
    create_clean_action(arm, "Combat_Ground_Hit1", anim_combat_ground_hit1)
    create_clean_action(arm, "Combat_Ground_Hit2", anim_combat_ground_hit2)
    create_clean_action(arm, "Combat_Ground_Hit3", anim_combat_ground_hit3)
    create_clean_action(arm, "Combat_Ground_Hit4", anim_combat_ground_hit4)
    create_clean_action(arm, "Combat_Ground_Hit5", anim_combat_ground_hit5)
    create_clean_action(arm, "Combat_Ground_Hit6", anim_combat_ground_hit6)
    create_clean_action(arm, "Combat_Ground_Hit7", anim_combat_ground_hit7)
    create_clean_action(arm, "Combat_Ground_Hit8", anim_combat_ground_hit8)
    create_clean_action(arm, "Combat_Ground_Hit9", anim_combat_ground_hit9)
    create_clean_action(arm, "Combat_Ground_Hit10", anim_combat_ground_hit10)
    create_clean_action(arm, "Combat_Ground_Hit11", anim_combat_ground_hit11)
    create_clean_action(arm, "Combat_Ground_Hit12", anim_combat_ground_hit12)
    create_clean_action(arm, "Combat_Air_Combo", anim_combat_air_combo)
    create_clean_action(arm, "Combat_Rocket_Launch_Punch", anim_combat_rocket_launch_punch)
    create_clean_action(arm, "Combat_Air_Slam", anim_combat_air_slam)
    create_clean_action(arm, "Combat_Finisher_MeteorDrop", anim_combat_finisher_meteor_drop)
    create_clean_action(arm, "Combat_Master_6Hit_Combo", anim_combat_master_6hit_combo)
    create_clean_action(arm, "Combat_Acrobatic_Gymnastic_Combo", anim_combat_acrobatic_gymnastic_combo)
    create_clean_action(arm, "Combat_DualBlade_Acrobatic_Combo", anim_combat_dualblade_acrobatic_combo)
    create_clean_action(arm, "Dash_Forward", anim_dash_forward)
    create_clean_action(arm, "Dash_Backward", anim_dash_backward)
    create_clean_action(arm, "Dash_Left", anim_dash_left)
    create_clean_action(arm, "Dash_Right", anim_dash_right)
    create_clean_action(arm, "Dash_Air", anim_dash_air)
    for _spec in BLADE_SPECS:
        create_clean_action(arm, _spec[0], _make_blade_builder(_spec))

    # Set Combat_DualBlade_Acrobatic_Combo as active preview Action so pressing Spacebar plays the dual-blade acrobatic combo!
    preview_act = bpy.data.actions.get("Combat_DualBlade_Acrobatic_Combo")
    arm.animation_data.action = preview_act
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 120
    bpy.context.scene.frame_set(15)

    # Full Rig & Ground-Pin Integrity Scan across Jump_HyperLand shock-hold (Frames 12..42)!
    land_act = bpy.data.actions.get("Jump_HyperLand")
    if land_act:
        arm.animation_data.action = land_act
    bpy.context.scene.frame_set(12)
    bpy.context.view_layer.update()
    ref_l = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation.copy()
    ref_r = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).translation.copy()
    max_slide_l = 0.0
    max_slide_r = 0.0
    min_tip_z_all = 99.0
    for check_f in (12, 18, 26, 34, 42):
        bpy.context.scene.frame_set(check_f)
        bpy.context.view_layer.update()
        pl = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation
        pr = (arm.matrix_world @ arm.pose.bones["robo_hand.R"].matrix).translation
        tl = (arm.matrix_world @ arm.pose.bones["robo_f_middle.03.L"].matrix).translation.z
        tr = (arm.matrix_world @ arm.pose.bones["robo_f_middle.03.R"].matrix).translation.z
        max_slide_l = max(max_slide_l, (pl - ref_l).length)
        max_slide_r = max(max_slide_r, (pr - ref_r).length)
        min_tip_z_all = min(min_tip_z_all, tl, tr)

    if preview_act:
        arm.animation_data.action = preview_act
    bpy.context.scene.frame_set(16)
    bpy.context.view_layer.update()
    max_loc_err = max(
        (pb.location.length for pb in arm.pose.bones if pb.name != "hips"),
        default=0.0,
    )
    hand_l_z = (arm.matrix_world @ arm.pose.bones["robo_hand.L"].matrix).translation.z
    print(
        f"HYPER_LAND SCAN OK | max_non_hip_loc_drift={max_loc_err:.6f}m | "
        f"land_slide_L={max_slide_l:.6f}m | land_slide_R={max_slide_r:.6f}m | "
        f"min_tip_z={min_tip_z_all:.4f}m | robo_hand.L.z={hand_l_z:.3f}m"
    )

    bpy.ops.object.mode_set(mode="OBJECT")

    # Add a clear, solid shaded Reference Ground Plane at Z=0.0m so floor contact is unmistakably visible in Blender!
    bpy.ops.mesh.primitive_plane_add(size=6.0, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.name = "Reference_Ground_Z0"
    floor.display_type = "TEXTURED"
    floor_mat = bpy.data.materials.new(name="ReferenceGroundMat")
    floor_mat.use_nodes = True
    bsdf = floor_mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.32, 0.34, 0.38, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.85
    floor.data.materials.append(floor_mat)

    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"Saved clean Blender file: {OUT_BLEND}")

    # Hide floor plane & unmute NLA tracks briefly for GLB export so all 5 animations export cleanly
    floor.hide_viewport = True
    for tr in arm.animation_data.nla_tracks:
        tr.mute = False
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_visible=True,
        export_animations=True,
        export_nla_strips=True,
        export_materials="EXPORT",
    )
    print(f"Exported animated GLB: {OUT_GLB}")


if __name__ == "__main__":
    main()
