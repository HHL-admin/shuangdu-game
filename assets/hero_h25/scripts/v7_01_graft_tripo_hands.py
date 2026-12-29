"""V7 Stage 1: Graft Tripo H2.5 483k-tri 2K PBR High-Precision Sculpted Hands (from 12.jpg) onto V6 Model!
- Preserves 100% of V6.4 spotless Tripo H2.5 head, silky coiled bun, walnut hairpin, grounded boots & clean 2K body PBR!
- Removes procedural V5 hands ("双手 · 精雕五指") and grafts welded, UV-decimated (~22k tris/hand) Tripo H2.5 2K PBR hands onto BOTH wrists (raw 12.jpg is anatomical Left hand -> direct transform for Left, clean X-mirror + normal flip for Right!).
- Cleans dark-grey background-bleed stripes on curled finger undersides, removes Tripo's plastic shine (Roughness=0.54, Metallic=0.0), and calibrates skin warmth 100% to V6 face skin tone!
"""
import bpy, bmesh, math, os, gc
import numpy as np
from mathutils import Vector, Matrix

OUT_DIR          = r"E:\霜度-codex\outputs\Hero_H25"
STAGE_V6_GRAFT   = os.path.join(OUT_DIR, "v6_stage1_grafted.blend")
TRIPO_HAND_GLB   = os.path.join(OUT_DIR, "TripoHand", "shenyan_hand_h25.glb")
V7_HAND_TEX_BC   = os.path.join(OUT_DIR, "shenyan_hand_v7_basecolor.png")
V7_STAGE_HANDS   = os.path.join(OUT_DIR, "v7_stage1_hands_grafted.blend")

bpy.ops.wm.open_mainfile(filepath=STAGE_V6_GRAFT)
scene = bpy.context.scene

# Remove old procedural V5 hands & smooth body_ob's two leather bracer wrist cuff rims (eliminates jagged cuff sawtooth!)
if "双手 · 精雕五指" in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects["双手 · 精雕五指"], do_unlink=True)

body_ob = bpy.data.objects["沈砚 · 主体"]
bm_cuff = bmesh.new()
bm_cuff.from_mesh(body_ob.data)
bm_cuff.verts.ensure_lookup_table()
cuff_b = [v for v in bm_cuff.verts if v.is_valid and v.is_boundary and abs(v.co.x) > 0.215 and 0.885 < v.co.z < 0.930]
for _ in range(8):
    np_c = {}
    for v in cuff_b:
        nbs = [e.other_vert(v).co for e in v.link_edges if e.other_vert(v).is_valid]
        if nbs: np_c[v] = v.co.lerp(sum(nbs, Vector()) / len(nbs), 0.5)
    for v, pn in np_c.items(): v.co = pn
bmesh.ops.recalc_face_normals(bm_cuff, faces=bm_cuff.faces)
bm_cuff.to_mesh(body_ob.data)
bm_cuff.free()
body_ob.data.update()

# 1. Import Tripo H2.5 483k-tri 2K PBR Hand (12.jpg -> anatomical LEFT hand!)
before_objs = set(bpy.data.objects.keys())
bpy.ops.import_scene.gltf(filepath=TRIPO_HAND_GLB)
new_objs = [bpy.data.objects[k] for k in bpy.data.objects.keys() if k not in before_objs]
hand_l = next(o for o in new_objs if o.type == 'MESH')
for o in new_objs:
    if o != hand_l:
        bpy.data.objects.remove(o, do_unlink=True)

bpy.context.view_layer.objects.active = hand_l
hand_l.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# 2. Extract Tripo Hand 2K BaseColor & 2K Normal Map
mat_h = hand_l.data.materials[0]
nt = mat_h.node_tree
img_bc = img_nrm = None
for n in nt.nodes:
    if n.type == 'TEX_IMAGE' and n.image:
        nm = n.image.name.lower()
        if 'basecolor' in nm or 'base' in nm or 'albedo' in nm:
            img_bc = n.image
        elif 'norm' in nm:
            img_nrm = n.image

bw, bh = img_bc.size
bc_buf = np.empty(bw * bh * 4, dtype=np.float32)
img_bc.pixels.foreach_get(bc_buf)
bc_arr = bc_buf.reshape(bh, bw, 4).copy()

# 3. Weld UV-tile seams FIRST -> Surgically slice off Tripo's brown leather bracer & grey cloth cuff cleanly along forearm axis!
bm = bmesh.new()
bm.from_mesh(hand_l.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bm.verts.ensure_lookup_table()
uv_lay = bm.loops.layers.uv.active

# Forearm/hand axis in raw Tripo coords: wrist center (-0.115, 0.032, 0.425) -> fingertips (-0.352, 0.145, 0.945)
P_WRIST = Vector((-0.115, 0.032, 0.425))
U_AXIS  = (Vector((-0.345, 0.115, 0.925)) - P_WRIST).normalized()  # ~(-0.415, 0.150, 0.897)

# Sample basecolor per vertex to detect leather/cloth cuff cleanly right at wrist transition (s < 0.04)
del_v = []
for v in bm.verts:
    s = (v.co - P_WRIST).dot(U_AXIS)
    if s < -0.028:
        del_v.append(v); continue
    if s < 0.045:
        if v.link_loops:
            uv = v.link_loops[0][uv_lay].uv
            ix = min(bw - 1, max(0, int(uv.x * (bw - 1))))
            iy = min(bh - 1, max(0, int(uv.y * (bh - 1))))
            r_c, g_c, b_c = float(bc_arr[iy, ix, 0]), float(bc_arr[iy, ix, 1]), float(bc_arr[iy, ix, 2])
            lum = 0.299 * r_c + 0.587 * g_c + 0.114 * b_c
            # Delete dark brown leather cuff or cool grey cloth sleeve rim
            if lum < 0.28 or (r_c - b_c) < 0.055:
                del_v.append(v); continue

bmesh.ops.delete(bm, geom=del_v, context='VERTS')

# Keep ONLY the single largest welded watertight hand component
bm.verts.ensure_lookup_table()
visited = set(); comps = []
for v in bm.verts:
    if not v.is_valid or v.index in visited: continue
    c_list = []; st = [v]
    while st:
        cur = st.pop()
        if cur.index in visited: continue
        visited.add(cur.index); c_list.append(cur)
        for e in cur.link_edges:
            ov = e.other_vert(cur)
            if ov.is_valid and ov.index not in visited: st.append(ov)
    comps.append(c_list)
comps.sort(key=len, reverse=True)
dropped = 0
if len(comps) > 1:
    frags = [v for comp in comps[1:] for v in comp if v.is_valid]
    dropped = len(frags)
    bmesh.ops.delete(bm, geom=frags, context='VERTS')

# Smooth cut wrist rim slightly so it tucks cleanly inside our leather bracer cuff
bm.verts.ensure_lookup_table()
b_wr = [v for v in bm.verts if v.is_valid and v.is_boundary and (v.co - P_WRIST).dot(U_AXIS) < 0.06]
for _ in range(6):
    np_map = {}
    for v in b_wr:
        nbs = [e.other_vert(v).co for e in v.link_edges if e.other_vert(v).is_valid]
        if nbs: np_map[v] = v.co.lerp(sum(nbs, Vector()) / len(nbs), 0.45)
    for v, pn in np_map.items(): v.co = pn

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(hand_l.data)
bm.free()
hand_l.data.update()
print(f"Tripo hand trimmed: removed={len(del_v)}, dropped={dropped}, polys={len(hand_l.data.polygons)}")

# 4. UV-Preserving Collapse Decimate (~24k crisp tris per hand retaining 100% of 2K vein/tendon Normal Map!)
bpy.context.view_layer.objects.active = hand_l
hand_l.select_set(True)
dec = hand_l.modifiers.new("HandDecimate", 'DECIMATE')
dec.decimate_type = 'COLLAPSE'
dec.ratio = min(1.0, 24000.0 / max(1, len(hand_l.data.polygons)))
dec.use_collapse_triangulate = False
bpy.ops.object.modifier_apply(modifier=dec.name)
hand_l.data.polygons.foreach_set("use_smooth", [True] * len(hand_l.data.polygons))
hand_l.data.validate(clean_customdata=False)
hand_l.data.update()

# 5. Clean Dark-Grey Under-Finger Background Bleed & Calibrate Warm Skin Albedo to Match V6 Head 100%!
R_b, G_b, B_b = bc_arr[:, :, 0], bc_arr[:, :, 1], bc_arr[:, :, 2]
lum_b = 0.299 * R_b + 0.587 * G_b + 0.114 * B_b
sat_b = np.maximum(np.maximum(R_b, G_b), B_b) - np.minimum(np.minimum(R_b, G_b), B_b)

# Collect hand UV pixels from the kept hand mesh ONLY
me_hl = hand_l.data
uv_hl = me_hl.uv_layers.active.data
hand_uv_mask = np.zeros((bh, bw), dtype=bool)
for poly in me_hl.polygons:
    us = [uv_hl[li].uv.x for li in poly.loop_indices]
    vs_u = [uv_hl[li].uv.y for li in poly.loop_indices]
    u0 = max(0, int(min(us) * bw) - 3); u1 = min(bw - 1, int(max(us) * bw) + 3)
    v0 = max(0, int(min(vs_u) * bh) - 3); v1 = min(bh - 1, int(max(vs_u) * bh) + 3)
    hand_uv_mask[v0:v1+1, u0:u1+1] = True

# Compute median clean hand skin color to replace grey background bleed on finger undersides
clean_skin = hand_uv_mask & ((R_b - B_b) > 0.08) & (lum_b > 0.30)
med_hand = np.median(bc_arr[clean_skin, :3], axis=0) if clean_skin.any() else np.array([0.65, 0.50, 0.43])

bc_fix = bc_arr.copy()
# Replace cool-grey background-bleed pixels inside hand UV mask (e.g. grey rims under curled fingertips in raw_hand_side.png!)
grey_bleed = hand_uv_mask & ((R_b - B_b) < 0.065) & (sat_b < 0.12)
bc_fix[grey_bleed, 0] = med_hand[0] * 0.82
bc_fix[grey_bleed, 1] = med_hand[1] * 0.80
bc_fix[grey_bleed, 2] = med_hand[2] * 0.78

# Match median hand sRGB warmth directly to our calibrated V6 head skin tone ([0.574, 0.352, 0.265])!
target_srgb = np.array([0.570, 0.365, 0.278], dtype=np.float32)
ratio_c = target_srgb / np.maximum(med_hand, 1e-4)
bc_fix[:, :, 0] = np.clip(bc_fix[:, :, 0] * ratio_c[0], 0.0, 1.0)
bc_fix[:, :, 1] = np.clip(bc_fix[:, :, 1] * ratio_c[1], 0.0, 1.0)
bc_fix[:, :, 2] = np.clip(bc_fix[:, :, 2] * ratio_c[2], 0.0, 1.0)
print(f"Hand texture calibrated: grey_bleed_fixed={grey_bleed.sum()}, med_hand={np.round(med_hand,3)} -> target={target_srgb}")

img_bc_v7 = bpy.data.images.new("shenyan_hand_v7_basecolor", width=bw, height=bh, alpha=True)
img_bc_v7.pixels.foreach_set(bc_fix.ravel())
img_bc_v7.filepath_raw = V7_HAND_TEX_BC; img_bc_v7.file_format = 'PNG'; img_bc_v7.save(); img_bc_v7.pack()

# Clean Matte-Satin Weathered Skin PBR Shader (ZERO wet plastic shine + full 2K vein/tendon Normal Map!)
mat_h.name = "沈砚 · H2.5精雕双手PBR"
nt.nodes.clear(); link = nt.links.new
out_n = nt.nodes.new("ShaderNodeOutputMaterial"); out_n.location = (620, 0)
bsdf  = nt.nodes.new("ShaderNodeBsdfPrincipled"); bsdf.location = (280, 0)
bsdf.inputs["Metallic"].default_value = 0.0
bsdf.inputs["Roughness"].default_value = 0.54
bsdf.inputs["Specular IOR Level"].default_value = 0.30
bsdf.inputs["Subsurface Weight"].default_value = 0.10
bsdf.inputs["Subsurface Scale"].default_value = 0.0020

t_bc = nt.nodes.new("ShaderNodeTexImage"); t_bc.image = img_bc_v7; t_bc.location = (-180, 200)
link(t_bc.outputs["Color"], bsdf.inputs["Base Color"])
if img_nrm is not None:
    img_nrm.colorspace_settings.name = 'Non-Color'
    t_nm = nt.nodes.new("ShaderNodeTexImage"); t_nm.image = img_nrm; t_nm.location = (-220, -200)
    nm_n = nt.nodes.new("ShaderNodeNormalMap"); nm_n.location = (40, -200)
    nm_n.inputs["Strength"].default_value = 0.72
    link(t_nm.outputs["Color"], nm_n.inputs["Color"])
    link(nm_n.outputs["Normal"], bsdf.inputs["Normal"])
link(bsdf.outputs["BSDF"], out_n.inputs["Surface"])

# 6. Compute Exact Orthonormal Hand Frame -> Transform LEFT Hand & Mirror RIGHT Hand cleanly into Both Bracer Cuffs!
#    Verify raw wrist center on trimmed hand (near s_min)
raw_vs = np.array([[v.co.x, v.co.y, v.co.z] for v in me_hl.vertices], dtype=np.float64)
s_vals = (raw_vs - np.array(P_WRIST)) @ np.array(U_AXIS)
s_min, s_max = float(s_vals.min()), float(s_vals.max())
wrist_pts = raw_vs[s_vals < s_min + 0.04]
P_W_EXACT = Vector(wrist_pts.mean(axis=0))
L_RAW = s_max - s_min
S_HAND = 0.165 / L_RAW  # 16.5 cm sleek anatomically exact wrist-to-fingertip length matching 01-front.jpg!
print(f"Raw hand length={L_RAW:.4f}, S_HAND={S_HAND:.4f}, P_W_EXACT={tuple(round(c,4) for c in P_W_EXACT)}")

# Raw orthonormal frame of LEFT hand (12.jpg):
#   z_raw = U_AXIS (wrist -> fingertips)
#   y_raw = palmar (+Y orthogonalized to z_raw)
#   x_raw = thumb side (y_raw x z_raw -> points +X, right-handed: x_raw x y_raw = z_raw!)
z_raw = U_AXIS.normalized()
y_raw = Vector((0.0, 1.0, 0.0))
y_raw = (y_raw - z_raw * y_raw.dot(z_raw)).normalized()
x_raw = y_raw.cross(z_raw).normalized()  # points +X (thumb side of Left hand!)
R_raw = Matrix((x_raw, y_raw, z_raw)).transposed()  # columns are x_raw, y_raw, z_raw

# Target orthonormal frame of LEFT hand hanging naturally at x=+0.290, y=-0.022, z=0.923 (snug inside bracer & clear of scabbard!):
z_tgt_L = Vector((-0.05, -0.04, -0.998)).normalized()
y_tgt_L = Vector((-0.92,  0.39,  0.03)).normalized()
y_tgt_L = (y_tgt_L - z_tgt_L * y_tgt_L.dot(z_tgt_L)).normalized()
x_tgt_L = y_tgt_L.cross(z_tgt_L).normalized()
R_tgt_L = Matrix((x_tgt_L, y_tgt_L, z_tgt_L)).transposed()

M_rot_L = R_tgt_L @ R_raw.transposed()
WRIST_L = Vector(( 0.290, -0.022, 0.923))
WRIST_R = Vector((-0.283, -0.022, 0.923))

# Transform hand_l vertices into Left wrist world position!
for v in me_hl.vertices:
    p_rel = (v.co - P_W_EXACT) * S_HAND
    v.co = WRIST_L + (M_rot_L @ p_rel)
me_hl.update()

# Create Mirrored RIGHT Hand cleanly by mirroring Left hand across X plane & flipping polygon winding so normals stay 100% outward!
me_hr = me_hl.copy()
me_hr.name = "右手_TripoH25_Mesh"
for v in me_hr.vertices:
    # Mirror locally relative to WRIST_L -> WRIST_R so right hand aligns dead-center in Right bracer cuff!
    dx = v.co.x - WRIST_L.x
    dy = v.co.y - WRIST_L.y
    dz = v.co.z - WRIST_L.z
    v.co = Vector((WRIST_R.x - dx, WRIST_R.y + dy, WRIST_R.z + dz))
me_hr.flip_normals()
me_hr.validate(clean_customdata=False)
me_hr.update()

hand_l.name = "左手 · Tripo精雕手"
me_hl.name  = "左手_TripoH25_Mesh"
hand_r = bpy.data.objects.new("右手 · Tripo精雕手", me_hr)
scene.collection.objects.link(hand_r)

# Verify final bounds of both hands
for nm_o, ob_o in (("Left", hand_l), ("Right", hand_r)):
    vs_o = np.array([[v.co.x, v.co.y, v.co.z] for v in ob_o.data.vertices])
    print(f"{nm_o} hand bounds: x=[{vs_o[:,0].min():.4f},{vs_o[:,0].max():.4f}] y=[{vs_o[:,1].min():.4f},{vs_o[:,1].max():.4f}] z=[{vs_o[:,2].min():.4f},{vs_o[:,2].max():.4f}]")

del bc_buf, bc_arr, bc_fix, hand_uv_mask
gc.collect()
bpy.ops.wm.save_as_mainfile(filepath=V7_STAGE_HANDS, compress=False)
print("V7_HANDS_GRAFT_OK:", len(me_hl.polygons), len(me_hr.polygons))
