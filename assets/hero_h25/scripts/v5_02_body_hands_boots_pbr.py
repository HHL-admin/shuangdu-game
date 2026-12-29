"""V5 Stage 2:
1. Replace both melted Tripo H2.5 hands inside leather bracer cuffs with anatomically sculpted 5-finger articulated hands (palm, thenar/hypothenar pads, knuckles, 3 phalanges per finger, fingernails; left hand cleared of scabbard).
2. Ground both boot heels smoothly onto z = 0.000 (eliminating the 2cm floating heels while keeping the Song cloth-boot upturned toe tip).
3. Clean white studio-bleed stripes on inner boots/trousers & right arm, ghost flesh smear on robe behind right hand, and brown splotch on hip pouch in shenyan_v5_basecolor.png.
"""
import bpy, bmesh, math, os, gc
import numpy as np
from mathutils import Vector, Matrix

OUT_DIR = r"E:\霜度-codex\outputs\Hero_H25"
V5_STAGE_HEAD = os.path.join(OUT_DIR, "v5_stage1_head.blend")
V5_STAGE_BODY = os.path.join(OUT_DIR, "v5_stage2_body_hands.blend")
V3_TEX_PATH   = os.path.join(OUT_DIR, "shenyan_v3_basecolor.png")
V5_TEX_PATH   = os.path.join(OUT_DIR, "shenyan_v5_basecolor.png")

bpy.ops.wm.open_mainfile(filepath=V5_STAGE_HEAD)
scene = bpy.context.scene
body_ob = bpy.data.objects["沈砚 · 主体"]

def clamp(t, lo=0.0, hi=1.0): return lo if t < lo else (hi if t > hi else t)
def smoothstep(t): t = clamp(t); return t * t * (3.0 - 2.0 * t)
def seq(a, b, n): return [a + (b - a) * i / n for i in range(n + 1)]

# =====================================================================
# 1. Boot Heel Grounding + Surgical Removal of Melted H2.5 Hands
# =====================================================================
bm = bmesh.new()
bm.from_mesh(body_ob.data)
bm.verts.ensure_lookup_table()

# 1a. Ground both boot heels flat to z = 0.000 (measured heel lift was +0.0205m at y > 0.02)
grounded_cnt = 0
for v in bm.verts:
    if v.co.z < 0.165:
        heel_w = smoothstep((v.co.y - (-0.045)) / 0.085)
        z_fade = smoothstep((0.165 - v.co.z) / 0.115)
        dz = 0.0208 * heel_w * z_fade
        if dz > 1e-5:
            v.co.z = max(0.0, v.co.z - dz)
            grounded_cnt += 1

# 1b. Surgically remove melted H2.5 hands ONLY on the arm topological branches (NEVER touching outer robe or hip pouch!)
import heapq
bm.verts.ensure_lookup_table()
nv_b = len(bm.verts)
adj_b = [[] for _ in range(nv_b)]
for e in bm.edges:
    v0, v1 = e.verts[0].index, e.verts[1].index
    l = (e.verts[0].co - e.verts[1].co).length
    adj_b[v0].append((v1, l)); adj_b[v1].append((v0, l))

def b_dijk(seeds):
    dist = np.full(nv_b, 1e9, dtype=np.float64)
    pq = []
    for s in seeds:
        dist[s] = 0.0; heapq.heappush(pq, (0.0, s))
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]: continue
        for vn, w in adj_b[u]:
            nd = d + w
            if nd < dist[vn]:
                dist[vn] = nd; heapq.heappush(pq, (nd, vn))
    return dist

r_arm_s = [v.index for v in bm.verts if v.co.x < -0.24 and 0.92 <= v.co.z <= 1.24]
l_arm_s = [v.index for v in bm.verts if v.co.x >  0.24 and 0.92 <= v.co.z <= 1.24]
tor_s   = [v.index for v in bm.verts if abs(v.co.x) < 0.14 and 0.65 <= v.co.z <= 1.38]
dr_b = b_dijk(r_arm_s); dl_b = b_dijk(l_arm_s); dt_b = b_dijk(tor_s)

hand_del = [v for v in bm.verts
            if v.co.z < 0.904 and ((dr_b[v.index] < dt_b[v.index] and dr_b[v.index] < 0.55)
                                   or (dl_b[v.index] < dt_b[v.index] and dl_b[v.index] < 0.55))]
bmesh.ops.delete(bm, geom=hand_del, context='VERTS')

# Drop any tiny disconnected hand scraps (< 300 verts)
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
if len(comps) > 1:
    bmesh.ops.delete(bm, geom=[v for comp in comps[1:] for v in comp if len(comp) < 300 and v.is_valid], context='VERTS')

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(body_ob.data)
bm.free()
body_ob.data.update()
print(f"Boot heel verts grounded: {grounded_cnt}, melted hand verts removed: {len(hand_del)}")

# =====================================================================
# 2. Clean White Studio-Bleed Stripes & Ghost Skin Smears in BaseColor
# =====================================================================
img_v3 = bpy.data.images.load(V3_TEX_PATH, check_existing=False)
tw, th = img_v3.size
tbuf = np.empty(tw * th * 4, dtype=np.float32)
img_v3.pixels.foreach_get(tbuf)
tex = tbuf.reshape(th, tw, 4).copy()
bpy.data.images.remove(img_v3)

# Build per-pixel anatomical masks from UV coordinates of body_ob triangles
me = body_ob.data
uv_layer = me.uv_layers.active.data
verts_co = np.array([[v.co.x, v.co.y, v.co.z] for v in me.vertices], dtype=np.float32)

# Rasterize triangle bounding boxes into coarse masks (fast & covers UV bleed gutters cleanly!)
mask_boots_pants = np.zeros((th, tw), dtype=bool)
mask_arms_bracer = np.zeros((th, tw), dtype=bool)
mask_robe_ghost  = np.zeros((th, tw), dtype=bool)
mask_pouch       = np.zeros((th, tw), dtype=bool)

for poly in me.polygons:
    vi = poly.vertices
    c = verts_co[list(vi)].mean(axis=0)
    cx, cy, cz = float(c[0]), float(c[1]), float(c[2])
    is_bp = (cz < 0.72)
    is_ab = (abs(cx) > 0.185 and 0.85 < cz < 1.38)
    is_rg = (-0.25 < cx < -0.09 and 0.65 < cz < 0.90)
    is_po = (-0.215 < cx < -0.115 and cy < -0.015 and 0.84 < cz < 1.02)
    if not (is_bp or is_ab or is_rg or is_po):
        continue
    us = [uv_layer[li].uv.x for li in poly.loop_indices]
    vs = [uv_layer[li].uv.y for li in poly.loop_indices]
    u0 = max(0, int(min(us) * tw) - 3); u1 = min(tw - 1, int(max(us) * tw) + 3)
    v0 = max(0, int(min(vs) * th) - 3); v1 = min(th - 1, int(max(vs) * th) + 3)
    if is_bp: mask_boots_pants[v0:v1+1, u0:u1+1] = True
    if is_ab: mask_arms_bracer[v0:v1+1, u0:u1+1] = True
    if is_rg: mask_robe_ghost[v0:v1+1, u0:u1+1] = True
    if is_po: mask_pouch[v0:v1+1, u0:u1+1] = True

R_c, G_c, B_c = tex[:, :, 0], tex[:, :, 1], tex[:, :, 2]
lum = 0.299 * R_c + 0.587 * G_c + 0.114 * B_c
sat = np.maximum(np.maximum(R_c, G_c), B_c) - np.minimum(np.minimum(R_c, G_c), B_c)

# 2a. Remove bright white studio-background bleed stripes on inner boots/trousers & inner arms!
white_bp = mask_boots_pants & (lum > 0.44) & (sat < 0.14)
tex[white_bp, 0] = 0.135; tex[white_bp, 1] = 0.142; tex[white_bp, 2] = 0.148
white_ab = mask_arms_bracer & (lum > 0.48) & (sat < 0.14)
tex[white_ab, 0] = 0.165; tex[white_ab, 1] = 0.175; tex[white_ab, 2] = 0.178

# 2b. Remove ghost warm flesh-colored horizontal smear on outer robe behind right hand!
skin_rg = mask_robe_ghost & (R_c > G_c * 1.16) & (R_c > 0.34) & (B_c < R_c * 0.78)
tex[skin_rg, 0] = 0.235; tex[skin_rg, 1] = 0.212; tex[skin_rg, 2] = 0.188

# 2c. Clean reddish-brown leather bleed splotch on grey hip pouch!
brown_po = mask_pouch & ((R_c - B_c) > 0.085) & (R_c > 0.20)
tex[brown_po, 0] = 0.305; tex[brown_po, 1] = 0.290; tex[brown_po, 2] = 0.268

print(f"Texture cleanup pixels fixed: boots/pants={white_bp.sum()}, arms={white_ab.sum()}, robe_ghost={skin_rg.sum()}, pouch={brown_po.sum()}")

# Save shenyan_v5_basecolor.png and swap into body material!
out_img = bpy.data.images.new("shenyan_v5_basecolor", width=tw, height=th, alpha=True)
out_img.pixels.foreach_set(tex.ravel())
out_img.filepath_raw = V5_TEX_PATH
out_img.file_format = 'PNG'
out_img.save()
out_img.pack()

for mat in body_ob.data.materials:
    if mat and mat.use_nodes:
        for node in mat.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image and ('basecolor' in node.image.name.lower() or 'v3' in node.image.name.lower()):
                if 'rough' not in node.image.name.lower() and 'metal' not in node.image.name.lower():
                    node.image = out_img
                    print("Swapped body basecolor texture -> shenyan_v5_basecolor.png")

del tex, tbuf, mask_boots_pants, mask_arms_bracer, mask_robe_ghost, mask_pouch
gc.collect()

# =====================================================================
# 3. Sculpt Anatomically Accurate Articulated 5-Finger Hands (双手 · 精雕五指)
# =====================================================================
# Match warm skin tone from head material
head_skin_col = (0.39, 0.22, 0.14, 1.0)
if "沈砚 · 耳颈肤色" in bpy.data.materials:
    head_skin_col = tuple(bpy.data.materials["沈砚 · 耳颈肤色"].diffuse_color)

def make_hand_mat(name, col, rough=0.52, sss=0.14, coat=0.0, vcol=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = col
    nt = m.node_tree; nt.nodes.clear(); link = nt.links.new
    out_n = nt.nodes.new("ShaderNodeOutputMaterial"); out_n.location = (520, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled"); bsdf.location = (200, 0)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Specular IOR Level"].default_value = 0.30
    if sss > 0:
        bsdf.inputs["Subsurface Weight"].default_value = sss
        bsdf.inputs["Subsurface Scale"].default_value = 0.0022
    if coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.08
    link(bsdf.outputs["BSDF"], out_n.inputs["Surface"])
    if vcol:
        vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = vcol; vc.location = (-160, 180)
        link(vc.outputs["Color"], bsdf.inputs["Base Color"])
    tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-560, -180)
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.location = (-340, -180)
    ns.inputs["Scale"].default_value = 950.0; ns.inputs["Detail"].default_value = 4.0
    bp = nt.nodes.new("ShaderNodeBump"); bp.location = (-60, -180)
    bp.inputs["Strength"].default_value = 0.14; bp.inputs["Distance"].default_value = 0.00014
    link(tc.outputs["Object"], ns.inputs["Vector"])
    link(ns.outputs["Fac"], bp.inputs["Height"])
    link(bp.outputs["Normal"], bsdf.inputs["Normal"])
    return m

m_hand_skin = make_hand_mat("沈砚 · 写实手肤", head_skin_col, rough=0.52, sss=0.14, vcol="HandTone")
m_hand_nail = make_hand_mat("沈砚 · 指甲", (head_skin_col[0]*1.16, head_skin_col[1]*1.14, head_skin_col[2]*1.12, 1.0), rough=0.22, sss=0.05, coat=0.45)

class HandBuilder:
    def __init__(self):
        self.vs = []; self.fs = []; self.mats = []; self.mi = []; self.cols = []
    def add_face(self, idx, m):
        if m not in self.mats: self.mats.append(m)
        self.fs.append(idx); self.mi.append(self.mats.index(m))
    def loft(self, rings, ring_cols, m, cap_start=True, cap_end=True):
        n = len(rings[0]); base = len(self.vs)
        for j, (row, cols) in enumerate(zip(rings, ring_cols)):
            k = len(self.vs); self.vs.extend(row); self.cols.extend(cols)
            if j:
                for i in range(n):
                    a = k + i; d = k + (i + 1) % n
                    self.add_face([a - n, d - n, d, a], m)
        if cap_start:
            c_idx = len(self.vs)
            c_pt = sum((Vector(p) for p in rings[0]), Vector()) / n
            self.vs.append(tuple(c_pt)); self.cols.append(ring_cols[0][0])
            for i in range(n):
                self.add_face([base + (i + 1) % n, base + i, c_idx], m)
        if cap_end:
            c_idx = len(self.vs)
            c_pt = sum((Vector(p) for p in rings[-1]), Vector()) / n
            self.vs.append(tuple(c_pt)); self.cols.append(ring_cols[-1][0])
            last = len(self.vs) - 1 - n
            for i in range(n):
                self.add_face([last + i, last + (i + 1) % n, c_idx], m)

hb = HandBuilder()

def skin_shade(red_boost=0.0, dark=1.0):
    r = clamp(head_skin_col[0] * (1.0 + red_boost * 0.28) * dark, 0.0, 1.0)
    g = clamp(head_skin_col[1] * (1.0 - red_boost * 0.08) * dark, 0.0, 1.0)
    b = clamp(head_skin_col[2] * (1.0 - red_boost * 0.12) * dark, 0.0, 1.0)
    return (r, g, b, 1.0)

def build_hand(side):
    """side = -1 for Right hand (x < 0), +1 for Left hand (x > 0).
    Local hand frame:
      +U = outward (dorsal side of hand, +side * X)
      +V = forward (thumb side, -Y)
      +W = down along hand (-Z)
    """
    # Anchor right inside leather bracer cuff (left hand shifted +8mm outward to clear scabbard cleanly!)
    cx = -0.283 if side < 0 else 0.294
    cy = -0.022 if side < 0 else -0.024
    cz = 0.918

    # Subtle natural wrist angle (palm slightly turned +12 deg inward-back so hand reads fuller from Front.png like 01-front.jpg!)
    rot_hand = Matrix.Rotation(math.radians(side * 14.0), 3, 'Z')
    def to_world(u, v, w):
        p_loc = rot_hand @ Vector((side * u, -v, -w))
        return Vector((cx + p_loc.x, cy + p_loc.y, cz + p_loc.z))

    # 1. Sculpted Wrist -> Palm Loft (rounded distal knuckle arch -> ZERO flat boxy step at finger roots!)
    n_seg = 28
    palm_rings = []; palm_cols = []
    palm_prof = [
        (0.000, 0.023, 0.021, 0.028, 0.028,  0.000,  0.000),  # tucked cleanly inside bracer cuff
        (0.016, 0.021, 0.020, 0.028, 0.027,  0.000,  0.000),  # wrist joint
        (0.032, 0.019, 0.023, 0.036, 0.031, -0.001,  0.002),  # carpal / upper thenar
        (0.054, 0.018, 0.026, 0.044, 0.037, -0.002,  0.004),  # mid palm + fleshy thenar pad
        (0.074, 0.016, 0.021, 0.045, 0.038, -0.004,  0.003),  # lower palm
        (0.088, 0.013, 0.013, 0.042, 0.036, -0.006,  0.002),  # MCP knuckle line
        (0.095, 0.008, 0.008, 0.036, 0.031, -0.008,  0.001),  # smoothly rounded distal knuckle web
    ]
    for w_d, tu_d, tu_p, wv_f, wv_b, u_sh, v_sh in palm_prof:
        ring = []; rcols = []
        for i in range(n_seg):
            ang = i * math.tau / n_seg
            ca = math.cos(ang); sa = math.sin(ang)
            u_r = (tu_d if ca >= 0 else tu_p) * ca
            v_r = (wv_f if sa >= 0 else wv_b) * sa
            # Sculpt anatomical palm hollow (concave palmar center) + thenar pad bulge (forward-palmar) + 4 dorsal knuckle domes
            if ca < -0.25 and 0.035 < w_d < 0.085:
                # Palmar hollow + fleshy thenar pad on thumb side (sa > 0.25)
                if sa > 0.25:
                    u_r -= 0.0045 * math.sin((sa - 0.25) / 0.75 * math.pi)
                else:
                    u_r += 0.0030 * (-ca) * (1.0 - abs(sa))
            if ca > 0.35 and 0.080 < w_d < 0.098:
                # 4 dorsal MCP knuckle ridges!
                knuck = 0.0028 * (0.5 + 0.5 * math.cos((sa + 0.1) * math.pi * 4.0)) * math.exp(-((w_d - 0.091) / 0.008) ** 2)
                u_r += knuck
            pt = to_world(u_r + u_sh, v_r + v_sh, w_d)
            ring.append(tuple(pt))
            # Subtle warm redness at knuckles & palm, shadow at wrist cuff
            dark = 0.76 + 0.24 * smoothstep(w_d / 0.025)
            red = 0.55 if (ca > 0.3 and 0.082 < w_d < 0.098) else (0.30 if ca < -0.3 else 0.0)
            rcols.append(skin_shade(red, dark))
        palm_rings.append(ring); palm_cols.append(rcols)
    hb.loft(palm_rings, palm_cols, m_hand_skin, cap_start=True, cap_end=True)

    # 2. Four Articulated Fingers (Index, Middle, Ring, Little) with MCP/PIP/DIP joints & 3D fingernails!
    #    (v_offset, length_total, base_radius, curl_angles_deg)
    fingers = [
        ( 0.030, 0.076, 0.0094, (14.0, 28.0, 22.0)),  # Index (食指)
        ( 0.010, 0.084, 0.0098, (18.0, 34.0, 26.0)),  # Middle (中指)
        (-0.010, 0.077, 0.0092, (22.0, 38.0, 28.0)),  # Ring (无名指)
        (-0.028, 0.060, 0.0080, (26.0, 42.0, 30.0)),  # Little (小指)
    ]
    for v_off, L_tot, r0, (a1, a2, a3) in fingers:
        seg_lens = [L_tot * 0.44, L_tot * 0.32, L_tot * 0.24]
        # Start finger roots 9mm INSIDE palm knuckle arch for seamless organic merge!
        cur_p = to_world(-0.005, v_off, 0.082)
        # Direction vectors in world space: start pointing down (-Z) and slightly inward (-side*X)
        dir_vec = Vector((-side * 0.14, 0.0, -0.99)).normalized()
        inward_axis = Vector((0.0, 1.0, 0.0))  # curling fingers toward palm (around Y axis!)
        curl_sign = side  # for right hand (side=-1), curling toward +X rotates around -Y; for left (side=+1), around +Y

        f_rings = []; f_cols = []
        nail_pts = []
        n_f = 14
        joint_ts = [0.0, 0.18, 0.40, 0.44, 0.48, 0.68, 0.76, 0.80, 0.92, 1.00]
        # Build articulated centerline with smooth bends at PIP & DIP joints
        p_pts = [cur_p]
        dirs = [dir_vec]
        p_cur = cur_p.copy()
        d_cur = dir_vec.copy()
        for seg_idx, (sl, ang_d) in enumerate(zip(seg_lens, (a1, a2, a3))):
            rot_m = Matrix.Rotation(math.radians(curl_sign * ang_d), 3, 'Y')
            d_cur = (rot_m @ d_cur).normalized()
            # 3 sub-steps per phalanx for smooth joint contour & knuckle bulge
            for sub in (0.33, 0.67, 1.0):
                p_cur = p_cur + d_cur * (sl / 3.0)
                p_pts.append(p_cur.copy())
                dirs.append(d_cur.copy())

        for idx_p, (pp, dd) in enumerate(zip(p_pts, dirs)):
            frac = idx_p / (len(p_pts) - 1)
            # Anatomical finger taper + subtle knuckle swell at PIP (idx 3) and DIP (idx 6)
            r_cur = r0 * (1.0 - 0.32 * frac)
            if idx_p in (3, 6): r_cur *= 1.07
            if idx_p == len(p_pts) - 1: r_cur *= 0.68
            # Orthonormal cross-section frame
            v_ax = Vector((0.0, -1.0, 0.0))  # finger side-to-side (anterior-posterior in world)
            u_ax = dd.cross(v_ax).normalized()
            if u_ax.dot(Vector((side, 0, 0))) < 0: u_ax = -u_ax
            ring = []; rcols = []
            for k in range(n_f):
                th = k * math.tau / n_f
                # Slightly wider side-to-side (v_ax) than dorsal-palmar (u_ax)
                pt_f = pp + u_ax * (r_cur * 0.92 * math.cos(th)) + v_ax * (r_cur * 1.04 * math.sin(th))
                ring.append(tuple(pt_f))
                is_knuck = (idx_p in (0, 3, 6) and math.cos(th) > 0.3)
                is_tip = (frac > 0.85)
                rcols.append(skin_shade(0.45 if (is_knuck or is_tip) else 0.0, 0.92 if idx_p == 0 else 1.0))
            f_rings.append(ring); f_cols.append(rcols)
            if idx_p in (7, 8, 9):
                nail_pts.append((pp, u_ax, v_ax, r_cur))
        hb.loft(f_rings, f_cols, m_hand_skin, cap_start=True, cap_end=True)

        # Subtle curved 3D fingernail plate on distal dorsal phalanx!
        n_rings = []; n_cols = []
        for idx_n, (pp, u_ax, v_ax, r_cur) in enumerate(nail_pts):
            n_r = []
            w_sc = 0.68 if idx_n == 1 else 0.54
            for k in range(8):
                th = -0.75 + 1.50 * (k / 7.0)
                pt_n = pp + u_ax * (r_cur * 0.96 * math.cos(th)) + v_ax * (r_cur * w_sc * math.sin(th))
                n_r.append(tuple(pt_n))
            n_rings.append(n_r); n_cols.append([(1, 1, 1, 1)] * 8)
        # Add open quad strips for fingernail
        base_n = len(hb.vs)
        for j_n, (row_n, col_n) in enumerate(zip(n_rings, n_cols)):
            k_n = len(hb.vs); hb.vs.extend(row_n); hb.cols.extend(col_n)
            if j_n:
                for i_n in range(7):
                    hb.add_face([k_n + i_n - 8, k_n + i_n + 1 - 8, k_n + i_n + 1, k_n + i_n], m_hand_nail)

    # 3. Articulated Opposable Thumb (大拇指) deeply rooted inside thenar pad -> ZERO seam!
    t_start = to_world(-0.004, 0.024, 0.040)
    t_dir = Vector((-side * 0.20, -0.66, -0.72)).normalized()
    t_pts = [t_start]; t_dirs = [t_dir]
    tp = t_start.copy(); td = t_dir.copy()
    for sl, ang_d in ((0.038, 16.0), (0.030, 22.0)):
        rot_t = Matrix.Rotation(math.radians(side * ang_d), 3, 'Z')
        td = (rot_t @ td).normalized()
        for sub in (0.33, 0.67, 1.0):
            tp = tp + td * (sl / 3.0)
            t_pts.append(tp.copy()); t_dirs.append(td.copy())
    t_rings = []; t_cols = []
    for idx_t, (pp, dd) in enumerate(zip(t_pts, t_dirs)):
        frac = idx_t / (len(t_pts) - 1)
        r_t = 0.0155 * (1.0 - 0.42 * frac)
        if idx_t == 3: r_t *= 1.06
        if idx_t == len(t_pts) - 1: r_t *= 0.68
        u_ax = dd.cross(Vector((0.0, 0.0, 1.0))).normalized()
        v_ax = dd.cross(u_ax).normalized()
        ring = []; rcols = []
        for k in range(14):
            th = k * math.tau / 14
            pt_t = pp + u_ax * (r_t * 1.05 * math.cos(th)) + v_ax * (r_t * 0.92 * math.sin(th))
            ring.append(tuple(pt_t))
            rcols.append(skin_shade(0.35 if frac > 0.7 else 0.0, 0.94 if idx_t == 0 else 1.0))
        t_rings.append(ring); t_cols.append(rcols)
    hb.loft(t_rings, t_cols, m_hand_skin, cap_start=True, cap_end=True)

build_hand(-1)  # Right hand
build_hand( 1)  # Left hand

me_h = bpy.data.meshes.new("双手_Mesh")
me_h.from_pydata(hb.vs, [], hb.fs)
me_h.update()
for m in hb.mats:
    me_h.materials.append(m)
me_h.polygons.foreach_set("material_index", hb.mi)
me_h.polygons.foreach_set("use_smooth", [True] * len(me_h.polygons))
hca = me_h.color_attributes.new(name="HandTone", type='FLOAT_COLOR', domain='POINT')
hca.data.foreach_set("color", np.asarray(hb.cols, dtype=np.float32).ravel())
me_h.update()

hands_ob = bpy.data.objects.new("双手 · 精雕五指", me_h)
scene.collection.objects.link(hands_ob)

gc.collect()
bpy.ops.wm.save_as_mainfile(filepath=V5_STAGE_BODY, compress=False)
print("V5_BODY_HANDS_OK:", len(hands_ob.data.vertices), len(hands_ob.data.polygons))
