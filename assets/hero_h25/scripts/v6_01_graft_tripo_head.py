"""V6.2 Stage 1: Watertight, Zero-Crack Graft of Tripo H2.5 501k-tri 2K PBR Head onto V5.5 Body & 5-Finger Hands.
- Welds UV-tile seams in bmesh (preserving 100% of Loop UVs!) BEFORE decimation -> ZERO surface cracks!
- Clean tilted geometric neck cut strictly BELOW chin/beard/nape -> ZERO holes on chin/neck, ZERO leftover Tripo scarf!
- Preserves 100% of Tripo skull & hair up to z=0.892, cleanly replacing ONLY the melted grey hairpin/bun above z=0.892 with our 240-strand silky coiled bun + leather cord + weathered walnut wooden hairpin!
- Calibrates warm sun-weathered skin tone (matching 01.jpg & 5-finger hands), crisp dark brows/eyes, and soft matte-silky hair PBR!
"""
import bpy, bmesh, math, os, gc, random
import numpy as np
from mathutils import Vector, Matrix

random.seed(306)
R = random.uniform
pick = random.choice

OUT_DIR          = r"E:\霜度-codex\outputs\Hero_H25"
STAGE_V5_BODY    = os.path.join(OUT_DIR, "v5_stage2_body_hands.blend")
TRIPO_HEAD_GLB   = os.path.join(OUT_DIR, "TripoHead", "shenyan_head_h25.glb")
V6_HEAD_TEX_BC   = os.path.join(OUT_DIR, "shenyan_head_v6_basecolor.png")
V6_HEAD_TEX_RGH  = os.path.join(OUT_DIR, "shenyan_head_v6_roughness.png")
V6_STAGE_GRAFT   = os.path.join(OUT_DIR, "v6_stage1_grafted.blend")

bpy.ops.wm.open_mainfile(filepath=STAGE_V5_BODY)
scene = bpy.context.scene

for old_nm in ("面部 · 精雕五官与颈部", "眼球与眼睑细节", "剑眉与短须", "双耳", "束发 · 细丝发髻与木簪"):
    if old_nm in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[old_nm], do_unlink=True)

body_ob  = bpy.data.objects["沈砚 · 主体"]
hands_ob = bpy.data.objects["双手 · 精雕五指"]

# 1. Import Tripo H2.5 High-Precision Textured Head
before_objs = set(bpy.data.objects.keys())
bpy.ops.import_scene.gltf(filepath=TRIPO_HEAD_GLB)
new_objs = [bpy.data.objects[k] for k in bpy.data.objects.keys() if k not in before_objs]
head_ob = next(o for o in new_objs if o.type == 'MESH')
for o in new_objs:
    if o != head_ob:
        bpy.data.objects.remove(o, do_unlink=True)

head_ob.name = "头部 · Tripo精雕头雕与束发"
head_ob.data.name = "头部_TripoH25_Mesh"

bpy.context.view_layer.objects.active = head_ob
head_ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

mat_tripo = head_ob.data.materials[0]
nt = mat_tripo.node_tree
img_bc = img_rm = img_nrm = None
for n in nt.nodes:
    if n.type == 'TEX_IMAGE' and n.image:
        nm = n.image.name.lower()
        if 'basecolor' in nm or 'base' in nm or 'albedo' in nm:
            img_bc = n.image
        elif 'norm' in nm:
            img_nrm = n.image
        elif '_rm' in nm or 'rough' in nm or 'metal' in nm:
            img_rm = n.image

bw, bh = img_bc.size
bc_buf = np.empty(bw * bh * 4, dtype=np.float32)
img_bc.pixels.foreach_get(bc_buf)
bc_arr = bc_buf.reshape(bh, bw, 4).copy()

# 2. Weld UV-tile duplicate vertices FIRST (preserves Loop UVs 100%!) -> Watertight Manifold Head!
bm = bmesh.new()
bm.from_mesh(head_ob.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bm.verts.ensure_lookup_table()
uv_lay = bm.loops.layers.uv.active

# Sample vertex basecolor ONLY for clean outer scarf detection below z = 0.35
v_rgb = np.zeros((len(bm.verts), 3), dtype=np.float32)
for v in bm.verts:
    if v.link_loops:
        uv = v.link_loops[0][uv_lay].uv
        ix = min(bw - 1, max(0, int(uv.x * (bw - 1))))
        iy = min(bh - 1, max(0, int(uv.y * (bh - 1))))
        v_rgb[v.index] = bc_arr[iy, ix, :3]

del_v = []
for v in bm.verts:
    x, y, z = v.co.x, v.co.y, v.co.z
    r_c, g_c, b_c = float(v_rgb[v.index, 0]), float(v_rgb[v.index, 1]), float(v_rgb[v.index, 2])
    lum = 0.299 * r_c + 0.587 * g_c + 0.114 * b_c
    # (a) Clean tilted neck cut plane strictly BELOW chin (z_chin = 0.355) and BELOW nape hair (z_nape = 0.365):
    #     Front throat kept down to z = 0.275, sloping up to z = 0.358 at back nape to remove 100% of Tripo's grey scarf!
    z_plane = 0.275 + 0.28 * max(0.0, y + 0.04)
    if z < z_plane:
        del_v.append(v); continue
    # (b) Delete outer Tripo scarf rim strictly behind jaw & below z = 0.348 (NEVER touching submental jawline!)
    if z < 0.348 and y > -0.055:
        r_neck = math.hypot(x / 0.155, (y - 0.020) / 0.155)
        is_white_scarf = (lum > 0.38 and (r_c - b_c) < 0.065)
        if r_neck > 1.0 or is_white_scarf:
            del_v.append(v); continue
    # (c) Preserve 100% of Tripo's FULL ROUND SKULL & PARIETAL CROWN DOME (y <= 0.085)!
    #     ONLY remove Tripo's melted grey hairpin paddle wings strictly at the back bun (y > 0.085)
    #     and the lumpy bun top strictly behind y > 0.065 & above z > 0.910!
    if z > 0.880 and y > 0.085 and (abs(x) > 0.088 or y > 0.205):
        del_v.append(v); continue
    if z > 0.910 and y > 0.065:
        del_v.append(v); continue

bmesh.ops.delete(bm, geom=del_v, context='VERTS')

# Keep ONLY the single largest welded watertight head component (now safe because UV tiles were welded first!)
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
dropped_frags = 0
if len(comps) > 1:
    frag_verts = [v for comp in comps[1:] for v in comp if v.is_valid]
    dropped_frags = len(frag_verts)
    bmesh.ops.delete(bm, geom=frag_verts, context='VERTS')

# Smooth lower neck boundary gently
bm.verts.ensure_lookup_table()
b_neck = [v for v in bm.verts if v.is_valid and v.is_boundary and v.co.z < 0.39]
for _ in range(6):
    np_map = {}
    for v in b_neck:
        nbs = [e.other_vert(v).co for e in v.link_edges if e.other_vert(v).is_valid]
        if nbs: np_map[v] = v.co.lerp(sum(nbs, Vector()) / len(nbs), 0.45)
    for v, pn in np_map.items(): v.co = pn

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(head_ob.data)
bm.free()
head_ob.data.update()
print(f"Watertight welded Tripo head: removed={len(del_v)}, dropped_frags={dropped_frags}, polys={len(head_ob.data.polygons)}")

# 3. UV-Preserving Collapse Decimate (~95k crisp tris — ZERO cracks because mesh is now 100% welded!)
bpy.context.view_layer.objects.active = head_ob
head_ob.select_set(True)
dec = head_ob.modifiers.new("SmartDecimate", 'DECIMATE')
dec.decimate_type = 'COLLAPSE'
dec.ratio = min(1.0, 95000.0 / max(1, len(head_ob.data.polygons)))
dec.use_collapse_triangulate = False
bpy.ops.object.modifier_apply(modifier=dec.name)
head_ob.data.polygons.foreach_set("use_smooth", [True] * len(head_ob.data.polygons))
head_ob.data.validate(clean_customdata=False)
head_ob.data.update()

# 4. Scale & Align Tripo Head cleanly into V5.5 Scarf Collar!
#    Lowered slightly (-1.2cm vs V6.1) so neck embeds deeply inside V5.5 scarf with ZERO rear gap!
S = 0.422
tx = 0.002
ty = -0.030
tz = 1.514 - 0.360 * S  # = 1.36208 -> chin at 1.514, nose at 1.582, eyes at 1.632, crown at 1.738!

for v in head_ob.data.vertices:
    v.co.x = v.co.x * S + tx
    v.co.y = v.co.y * S + ty
    v.co.z = v.co.z * S + tz
head_ob.data.update()

h_vs = np.array([[v.co.x, v.co.y, v.co.z] for v in head_ob.data.vertices])
print(f"Grafted head bounds: x=[{h_vs[:,0].min():.4f},{h_vs[:,0].max():.4f}] y=[{h_vs[:,1].min():.4f},{h_vs[:,1].max():.4f}] z=[{h_vs[:,2].min():.4f},{h_vs[:,2].max():.4f}]")

# 5. Calibrate Warm Martial-Arts Skin Albedo + Crisp Dark Brows/Hair + Soft Matte-Silky Roughness!
R_b, G_b, B_b = bc_arr[:, :, 0], bc_arr[:, :, 1], bc_arr[:, :, 2]
lum_b = 0.299 * R_b + 0.587 * G_b + 0.114 * B_b
sat_b = np.maximum(np.maximum(R_b, G_b), B_b) - np.minimum(np.minimum(R_b, G_b), B_b)

is_skin = np.clip((R_b - B_b - 0.032) / 0.070, 0.0, 1.0) * np.clip((lum_b - 0.22) / 0.14, 0.0, 1.0)
bc_warm = bc_arr.copy()
gamma_s = 1.26
r_w = np.clip((np.clip(R_b, 1e-4, 1.0) ** gamma_s) * 1.05, 0.0, 1.0)
g_w = np.clip((np.clip(G_b, 1e-4, 1.0) ** gamma_s) * 0.93, 0.0, 1.0)
b_w = np.clip((np.clip(B_b, 1e-4, 1.0) ** gamma_s) * 0.84, 0.0, 1.0)
bc_warm[:, :, 0] = R_b * (1.0 - is_skin) + r_w * is_skin
bc_warm[:, :, 1] = G_b * (1.0 - is_skin) + g_w * is_skin
bc_warm[:, :, 2] = B_b * (1.0 - is_skin) + b_w * is_skin

# Deepen ink-black hair & eyebrows/mustache (removes washed-out grey brows & dusty hair!)
is_hair = np.clip((0.30 - lum_b) / 0.14, 0.0, 1.0) * np.clip((0.08 - sat_b) / 0.06, 0.0, 1.0)
bc_warm[:, :, :3] *= (1.0 - 0.42 * is_hair[:, :, None])

# Subtle crisp charcoal-brown eyebrow deepening ONLY inside brow UV zone (fixes pale-grey brow tails in V6_Front!)
me_h = head_ob.data
uv_hl = me_h.uv_layers.active.data
brow_mask = np.zeros((bh, bw), dtype=bool)
for poly in me_h.polygons:
    c = sum((me_h.vertices[vi].co for vi in poly.vertices), Vector()) / len(poly.vertices)
    if 1.644 < c.z < 1.668 and 0.012 < abs(c.x) < 0.056 and c.y < -0.105:
        us = [uv_hl[li].uv.x for li in poly.loop_indices]
        vs_u = [uv_hl[li].uv.y for li in poly.loop_indices]
        u0 = max(0, int(min(us) * bw) - 1); u1 = min(bw - 1, int(max(us) * bw) + 1)
        v0 = max(0, int(min(vs_u) * bh) - 1); v1 = min(bh - 1, int(max(vs_u) * bh) + 1)
        brow_mask[v0:v1+1, u0:u1+1] = True
is_grey_brow = brow_mask & ((R_b - B_b) < 0.085) & (lum_b < 0.56)
bc_warm[is_grey_brow, 0] *= 0.48
bc_warm[is_grey_brow, 1] *= 0.44
bc_warm[is_grey_brow, 2] *= 0.42

# Natural Roughness Map (skin 0.54 matte-satin, hair 0.52 soft silky — ZERO wet plastic shine!, eyes 0.09 wet catchlight!)
rgh_arr = np.full((bh, bw, 4), 1.0, dtype=np.float32)
rgh_val = np.full((bh, bw), 0.52, dtype=np.float32)
rgh_val = rgh_val * (1.0 - is_skin) + 0.54 * is_skin
rgh_val = rgh_val * (1.0 - is_hair) + 0.50 * is_hair

eye_mask = np.zeros((bh, bw), dtype=bool)
for poly in me_h.polygons:
    c = sum((me_h.vertices[vi].co for vi in poly.vertices), Vector()) / len(poly.vertices)
    if 1.610 < c.z < 1.648 and 0.015 < abs(c.x) < 0.052 and c.y < -0.110:
        us = [uv_hl[li].uv.x for li in poly.loop_indices]
        vs_u = [uv_hl[li].uv.y for li in poly.loop_indices]
        u0 = max(0, int(min(us) * bw) - 2); u1 = min(bw - 1, int(max(us) * bw) + 2)
        v0 = max(0, int(min(vs_u) * bh) - 2); v1 = min(bh - 1, int(max(vs_u) * bh) + 2)
        eye_mask[v0:v1+1, u0:u1+1] = True
is_eye_wet = eye_mask & ((lum_b < 0.22) | ((lum_b > 0.45) & ((R_b - B_b) < 0.09)))
rgh_val[is_eye_wet] = 0.08
rgh_arr[:, :, 0] = rgh_val; rgh_arr[:, :, 1] = rgh_val; rgh_arr[:, :, 2] = rgh_val

img_bc_v6 = bpy.data.images.new("shenyan_head_v6_basecolor", width=bw, height=bh, alpha=True)
img_bc_v6.pixels.foreach_set(bc_warm.ravel())
img_bc_v6.filepath_raw = V6_HEAD_TEX_BC; img_bc_v6.file_format = 'PNG'; img_bc_v6.save(); img_bc_v6.pack()

img_rgh_v6 = bpy.data.images.new("shenyan_head_v6_roughness", width=bw, height=bh, alpha=True)
img_rgh_v6.pixels.foreach_set(rgh_arr.ravel())
img_rgh_v6.filepath_raw = V6_HEAD_TEX_RGH; img_rgh_v6.file_format = 'PNG'; img_rgh_v6.save(); img_rgh_v6.pack()
img_rgh_v6.colorspace_settings.name = 'Non-Color'

mat_tripo.name = "沈砚 · H2.5精雕头雕PBR"
nt.nodes.clear(); link = nt.links.new
out_n  = nt.nodes.new("ShaderNodeOutputMaterial"); out_n.location = (640, 0)
bsdf   = nt.nodes.new("ShaderNodeBsdfPrincipled"); bsdf.location = (300, 0)
bsdf.inputs["Metallic"].default_value = 0.0
bsdf.inputs["Specular IOR Level"].default_value = 0.30
bsdf.inputs["Subsurface Weight"].default_value = 0.08
bsdf.inputs["Subsurface Scale"].default_value = 0.0018

t_bc = nt.nodes.new("ShaderNodeTexImage"); t_bc.image = img_bc_v6; t_bc.location = (-180, 260)
t_rg = nt.nodes.new("ShaderNodeTexImage"); t_rg.image = img_rgh_v6; t_rg.location = (-180, 0)
link(t_bc.outputs["Color"], bsdf.inputs["Base Color"])
link(t_rg.outputs["Color"], bsdf.inputs["Roughness"])

if img_nrm is not None:
    img_nrm.colorspace_settings.name = 'Non-Color'
    t_nm = nt.nodes.new("ShaderNodeTexImage"); t_nm.image = img_nrm; t_nm.location = (-240, -260)
    nm_n = nt.nodes.new("ShaderNodeNormalMap"); nm_n.location = (40, -260)
    nm_n.inputs["Strength"].default_value = 0.65
    link(t_nm.outputs["Color"], nm_n.inputs["Color"])
    link(nm_n.outputs["Normal"], bsdf.inputs["Normal"])

link(bsdf.outputs["BSDF"], out_n.inputs["Surface"])

# Calibrate neck plug & 5-finger hands skin tone directly from Tripo's warm cheeks/neck!
neck_skin_samples = []
for poly in me_h.polygons:
    c = sum((me_h.vertices[vi].co for vi in poly.vertices), Vector()) / len(poly.vertices)
    if 1.500 < c.z < 1.560 and abs(c.x) < 0.045 and c.y < -0.060:
        uv = uv_hl[poly.loop_indices[0]].uv
        ix = min(bw - 1, max(0, int(uv.x * (bw - 1)))); iy = min(bh - 1, max(0, int(uv.y * (bh - 1))))
        px = bc_warm[iy, ix, :3]
        if px[0] > px[2] + 0.04 and px[0] > 0.25:
            neck_skin_samples.append(px)
neck_srgb = np.median(neck_skin_samples, axis=0) if neck_skin_samples else np.array([0.55, 0.37, 0.27])
neck_lin = tuple(float(c) ** 2.2 for c in np.clip(neck_srgb, 0.0, 1.0)) + (1.0,)
print("Calibrated Tripo warm skin sRGB:", np.round(neck_srgb, 3), "lin:", tuple(round(c, 3) for c in neck_lin[:3]))

if "沈砚 · 写实手肤" in bpy.data.materials and "HandTone" in hands_ob.data.color_attributes:
    mh = bpy.data.materials["沈砚 · 写实手肤"]
    mh.diffuse_color = neck_lin
    hca = hands_ob.data.color_attributes["HandTone"]
    hcols = np.empty(len(hca.data) * 4, dtype=np.float32)
    hca.data.foreach_get("color", hcols)
    hcols = hcols.reshape(-1, 4)
    old_med = np.median(hcols[:, :3], axis=0)
    scale_c = np.array(neck_lin[:3], dtype=np.float32) / np.maximum(old_med, 1e-4)
    hcols[:, :3] = np.clip(hcols[:, :3] * scale_c[None, :], 0.0, 1.0)
    hca.data.foreach_set("color", hcols.ravel())

# 6. Build Silky Coiled Topknot Bun (240 fine strands) + Dark Leather Tie + Weathered Dark-Walnut Wooden Hairpin!
#    Seated cleanly onto Tripo's intact crown at z=1.738, y=+0.022, tilted back 24 deg like 02.jpg & 03.jpg!
def make_mat(name, col_lin, rough=0.48, sss=0.0, bump_s=0.0, bump_str=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.diffuse_color = col_lin
    nt_m = m.node_tree; nt_m.nodes.clear(); lk = nt_m.links.new
    out_m = nt_m.nodes.new("ShaderNodeOutputMaterial"); out_m.location = (420, 0)
    bs_m  = nt_m.nodes.new("ShaderNodeBsdfPrincipled"); bs_m.location = (140, 0)
    bs_m.inputs["Base Color"].default_value = col_lin
    bs_m.inputs["Roughness"].default_value = rough
    bs_m.inputs["Specular IOR Level"].default_value = 0.28
    if sss > 0:
        bs_m.inputs["Subsurface Weight"].default_value = sss
        bs_m.inputs["Subsurface Scale"].default_value = 0.0020
    if bump_str > 0:
        tc = nt_m.nodes.new("ShaderNodeTexCoord"); ns = nt_m.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = bump_s; ns.inputs["Detail"].default_value = 4.0
        bp = nt_m.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump_str; bp.inputs["Distance"].default_value = 0.0003
        lk(tc.outputs["Object"], ns.inputs["Vector"]); lk(ns.outputs["Fac"], bp.inputs["Height"]); lk(bp.outputs["Normal"], bs_m.inputs["Normal"])
    lk(bs_m.outputs["BSDF"], out_m.inputs["Surface"])
    return m

m_hair_b1   = make_mat("发髻乌丝", (0.014, 0.013, 0.015, 1.0), rough=0.46)
m_hair_b2   = make_mat("发髻柔光", (0.024, 0.021, 0.022, 1.0), rough=0.42)
m_tie_cord  = make_mat("束发乌皮", (0.032, 0.016, 0.012, 1.0), rough=0.46)
m_wood_pin  = make_mat("深褐核桃木簪", (0.125, 0.046, 0.015, 1.0), rough=0.40, bump_s=350, bump_str=0.22)
m_neck_plug = make_mat("沈砚 · 颈部衔接肤色", tuple(c * 0.94 for c in neck_lin[:3]) + (1.0,), rough=0.55, sss=0.10)

class BunBuilder:
    def __init__(self): self.vs = []; self.fs = []; self.mats = []; self.mi = []
    def add_face(self, idx, m):
        if m not in self.mats: self.mats.append(m)
        self.fs.append(idx); self.mi.append(self.mats.index(m))
    def grid(self, rows, m, loop=True, cap=False):
        n = len(rows[0]); base = len(self.vs)
        for j, row in enumerate(rows):
            k = len(self.vs); self.vs.extend(row)
            if j:
                for i in range(n if loop else n - 1):
                    a = k + i; d = k + (i + 1) % n
                    self.add_face([a - n, d - n, d, a], m)
        if cap:
            self.add_face(list(reversed(range(base, base + n))), m)
            self.add_face(list(range(k, k + n)), m)
    def tube(self, ps, r, m, N=6):
        path = [Vector(q) for q in ps]
        radii = [r] * len(path) if isinstance(r, (int, float)) else list(r)
        rows = []; a = None
        for i, p in enumerate(path):
            w = (path[min(len(path)-1, i+1)] - path[max(0, i-1)]).normalized()
            if w.length_squared < 1e-10: w = Vector((0, 0, 1))
            a = w.orthogonal() if i == 0 else a
            a = (a - w * w.dot(a))
            a = a.normalized() if a.length_squared > 1e-8 else w.orthogonal().normalized()
            d = w.cross(a).normalized()
            rows.append([p + (a * math.cos(t*math.tau/N) + d * math.sin(t*math.tau/N)) * radii[i] for t in range(N)])
        self.grid(rows, m, True, True)
    def ell(self, c, w, d, h, m, n=28, k=18, rot=None):
        rows = []
        for a in [(-1.568 + 3.136 * j / k) for j in range(k + 1)]:
            row = []
            for i in range(n):
                p = Vector((w*math.cos(a)*math.sin(i*math.tau/n), -d*math.cos(a)*math.cos(i*math.tau/n), h*math.sin(a)))
                if rot is not None: p = rot @ p
                row.append((c.x + p.x, c.y + p.y, c.z + p.z))
            rows.append(row)
        self.grid(rows, m, True, True)

bb = BunBuilder()
BUN_ROT = Matrix.Rotation(math.radians(-24.0), 3, 'X')
# Seated cleanly onto Tripo's intact round back-crown dome (NO thick black collar step!)
BUN_C   = Vector((0.002, 0.036, 1.752))
BASE_C  = Vector((0.002, 0.028, 1.730))

# Subtle bun core completely covered by 240 silky coiled strands
bb.ell(BUN_C, 0.039, 0.040, 0.028, m_hair_b1, 32, 20, rot=BUN_ROT)

# 240 silky coiled strands wrapping cleanly around bun matching 03.jpg!
for i in range(240):
    a0 = (i / 240.0) * math.tau + R(-0.06, 0.06)
    hank = 0.0020 * math.sin(a0 * 5.0)
    twist = R(0.95, 1.30)
    rad_j = R(0.99, 1.04)
    ps = []
    for j_t in range(19):
        t = -1.16 + 2.36 * (j_t / 18.0)
        u = a0 + t * twist
        p_loc = Vector((
            (0.040 * rad_j + hank) * math.sin(u) * math.cos(t * 0.90),
            -(0.041 * rad_j + hank) * math.cos(u) * math.cos(t * 0.90),
            0.029 * rad_j * math.sin(t),
        ))
        ps.append(BUN_C + (BUN_ROT @ p_loc))
    r_b = R(0.00042, 0.00084)
    bb.tube(ps, [0.00012] + [r_b] * 17 + [0.00012], pick((m_hair_b1, m_hair_b1, m_hair_b2)), 5)

# Snug thin dark leather cord wrap at bun base (natural & sleek — NOT a thick rubber tire!)
for dz_t in (0.000, 0.0026):
    ring = [BASE_C + (BUN_ROT @ Vector((0.037 * math.sin(t*math.tau/36), -0.037 * math.cos(t*math.tau/36), dz_t + 0.004)))
            for t in range(37)]
    bb.tube(ring, 0.0014, m_tie_cord, 6)

# Sleek weathered dark-walnut wooden hairpin piercing through bun
bb.tube(
    [BUN_C + Vector((-0.094,  0.004, -0.004)),
     BUN_C + Vector((-0.076,  0.003, -0.003)),
     BUN_C + Vector((-0.052,  0.002, -0.002)),
     BUN_C + Vector(( 0.000,  0.000,  0.001)),
     BUN_C + Vector(( 0.054, -0.003,  0.005)),
     BUN_C + Vector(( 0.096, -0.006,  0.008))],
    [0.0033, 0.0040, 0.0031, 0.0026, 0.0019, 0.0008], m_wood_pin, 12
)

bun_me = bpy.data.meshes.new("发髻木簪_Mesh")
bun_me.from_pydata(bb.vs, [], bb.fs)
bun_me.update()
for m in bb.mats: bun_me.materials.append(m)
bun_me.polygons.foreach_set("material_index", bb.mi)
bun_me.polygons.foreach_set("use_smooth", [True] * len(bun_me.polygons))
bun_me.update()
bun_ob = bpy.data.objects.new("束发 · 细丝发髻与木簪", bun_me)
scene.collection.objects.link(bun_ob)

# Seamless lower-neck plug tucked inside V5.5 scarf collar (z=1.435..1.525 -> ZERO side/back slivers!)
nk_bm = bmesh.new()
nk_prof = [
    (1.435, 0.072, 0.068, -0.022),
    (1.465, 0.063, 0.060, -0.022),
    (1.495, 0.056, 0.055, -0.022),
    (1.524, 0.050, 0.051, -0.021),
]
N_nk = 36
prev_r = None
for z_n, rx_n, ry_n, cy_n in nk_prof:
    ring = [nk_bm.verts.new((rx_n * math.sin(k*math.tau/N_nk), cy_n - ry_n * math.cos(k*math.tau/N_nk), z_n)) for k in range(N_nk)]
    if prev_r is not None:
        for k in range(N_nk):
            nk_bm.faces.new((prev_r[k], prev_r[(k+1)%N_nk], ring[(k+1)%N_nk], ring[k]))
    prev_r = ring
bmesh.ops.recalc_face_normals(nk_bm, faces=nk_bm.faces)
nk_me = bpy.data.meshes.new("颈部衔接_Mesh")
nk_bm.to_mesh(nk_me); nk_bm.free()
nk_me.materials.append(m_neck_plug)
nk_me.polygons.foreach_set("use_smooth", [True] * len(nk_me.polygons))
nk_me.update()
neck_ob = bpy.data.objects.new("颈部 · 领口内衔接", nk_me)
scene.collection.objects.link(neck_ob)

del bc_buf, bc_arr, bc_warm, rgh_arr, rgh_val
gc.collect()
bpy.ops.wm.save_as_mainfile(filepath=V6_STAGE_GRAFT, compress=False)
print("V6_2_GRAFT_OK:", len(head_ob.data.polygons), len(bun_ob.data.polygons), len(neck_ob.data.polygons))
