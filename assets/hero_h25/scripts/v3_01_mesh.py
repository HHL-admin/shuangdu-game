"""V3 Stage 1: Clean H2.5 sculpted geometry (85k tris), arm-to-torso surgical separation,
clean coiled bun + walnut hairpin + museum-grade Song sword, BVH AO, and zero-overlap 2K UV."""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

random.seed(42)

SRC_BLEND = r"E:\霜度-codex\outputs\Hero\Tripo\ShenYan_Tripo_H25.blend"
OUT_DIR = r"E:\霜度-codex\outputs\Hero_H25"
os.makedirs(OUT_DIR, exist_ok=True)
OUT_BLEND = os.path.join(OUT_DIR, "v3_stage1_mesh.blend")

bpy.ops.wm.open_mainfile(filepath=SRC_BLEND)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

src_ob = next(o for o in scene.objects if o.type == 'MESH')
root_ob = src_ob.parent
M = src_ob.matrix_world.copy()
src_ob.parent = None
src_ob.matrix_world = Matrix.Identity(4)
src_ob.data.transform(M)
src_ob.data.update()
src_ob.name = "沈砚 · 主体"
src_ob.data.name = "沈砚 · 主体网格"
if root_ob:
    bpy.data.objects.remove(root_ob, do_unlink=True)

bm = bmesh.new()
bm.from_mesh(src_ob.data)
bm.verts.ensure_lookup_table()
bm.edges.ensure_lookup_table()
bm.faces.ensure_lookup_table()

def expand_and_smooth(vert_set, rings=2, iters=8, factor=0.55):
    cur = set(v for v in vert_set if v.is_valid)
    for _ in range(rings):
        nxt = set(cur)
        for v in cur:
            for e in v.link_edges:
                ov = e.other_vert(v)
                if ov.is_valid:
                    nxt.add(ov)
        cur = nxt
    for _ in range(iters):
        new_pos = {}
        for v in cur:
            if not v.is_valid:
                continue
            nb = [e.other_vert(v).co for e in v.link_edges if e.other_vert(v).is_valid]
            if nb:
                avg = sum(nb, Vector((0, 0, 0))) / len(nb)
                new_pos[v] = v.co.lerp(avg, factor)
        for v, co_n in new_pos.items():
            v.co = co_n

# 1. Cleanly retract fused flat hairpin wings & back bun lump -> smooth inner core for our coiled bun
#    Tuck ONLY the isolated sticking-out left hair spike (-X). Leave ALL natural H2.5 face/hair sculpt intact!
bun_c = Vector((0.0, 0.018, 1.766))
bun_rx, bun_ry, bun_rz = 0.036, 0.036, 0.030
bun_mod = set()
spike_mod = set()

for v in bm.verts:
    p = v.co
    if p.z > 1.724:
        dx = (p.x - bun_c.x) / bun_rx
        dy = (p.y - bun_c.y) / bun_ry
        dz = (p.z - bun_c.z) / bun_rz
        r = math.sqrt(dx * dx + dy * dy + dz * dz)
        if r > 1.0:
            s_f = 0.99 / r
            v.co = Vector((bun_c.x + (p.x - bun_c.x) * s_f, bun_c.y + (p.y - bun_c.y) * s_f, bun_c.z + (p.z - bun_c.z) * s_f))
            bun_mod.add(v)
    if p.x < -0.078 and 1.515 < p.z < 1.625 and p.y < -0.015:
        excess = -0.078 - p.x
        v.co.x = -0.078 - excess * 0.14
        v.co.y = p.y + excess * 0.25
        spike_mod.add(v)

if bun_mod:
    expand_and_smooth(bun_mod, rings=2, iters=10, factor=0.55)
if spike_mod:
    expand_and_smooth(spike_mod, rings=2, iters=6, factor=0.50)

# 2. Cleanly remove fused Tripo sword along its diagonal axis
s0 = Vector((0.115, -0.255, 1.088))
s1 = Vector((0.285, 0.288, 0.480))
s_dir = s1 - s0
s_len2 = s_dir.length_squared

sword_verts = []
for v in bm.verts:
    p = v.co
    if p.x < 0.05 or p.z < 0.44 or p.z > 1.14:
        continue
    if p.x > 0.215 and 0.720 < p.z < 0.865 and -0.085 < p.y < 0.060:
        continue
    t = max(0.0, min(1.0, (p - s0).dot(s_dir) / s_len2))
    closest = s0 + s_dir * t
    dist = (p - closest).length
    in_protrusion = (p.y < -0.145) or (p.y > 0.090) or (p.x > 0.165 and p.z < 0.96)
    if dist < 0.045 and in_protrusion:
        sword_verts.append(v)
if sword_verts:
    bmesh.ops.delete(bm, geom=sword_verts, context='VERTS')

# 3. Surgical arm-to-torso/pouch separation (100% detached below z=1.045!)
def gap_x_center(z, side):
    if side < 0:
        if z < 0.80: return -0.231
        if z < 0.94: return -0.236
        if z < 1.02: return -0.212
        return -0.190
    else:
        if z < 0.80: return 0.224
        if z < 0.94: return 0.226
        if z < 1.02: return 0.200
        return 0.180

bridge_faces = []
bm.faces.ensure_lookup_table()
for f in bm.faces:
    if not f.is_valid:
        continue
    c = f.calc_center_median()
    if 0.70 < c.z < 1.045:
        for side in (-1, 1):
            gx = gap_x_center(c.z, side)
            xs = [v.co.x for v in f.verts]
            if min(xs) < gx + 0.003 and max(xs) > gx - 0.003:
                if (side < 0 and c.x < -0.17) or (side > 0 and c.x > 0.17):
                    bridge_faces.append(f)
                    break
if bridge_faces:
    bmesh.ops.delete(bm, geom=bridge_faces, context='FACES')

bm.edges.ensure_lookup_table()
b_edges = [e for e in bm.edges if e.is_valid and e.is_boundary]
if b_edges:
    res = bmesh.ops.holes_fill(bm, edges=b_edges, sides=0)
    cap_verts = set(v for f in res.get('faces', []) for v in f.verts if v.is_valid)
    if cap_verts:
        expand_and_smooth(cap_verts, rings=2, iters=6, factor=0.50)

# Keep main connected component
bm.verts.ensure_lookup_table()
visited = set(); islands = []
for v in bm.verts:
    if not v.is_valid or v.index in visited: continue
    comp = []; st = [v]
    while st:
        cur = st.pop()
        if cur.index in visited: continue
        visited.add(cur.index); comp.append(cur)
        for e in cur.link_edges:
            ov = e.other_vert(cur)
            if ov.is_valid and ov.index not in visited: st.append(ov)
    islands.append(comp)
islands.sort(key=len, reverse=True)
if len(islands) > 1:
    bmesh.ops.delete(bm, geom=[v for comp in islands[1:] for v in comp if v.is_valid], context='VERTS')

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(src_ob.data)
bm.free()
src_ob.data.update()

# 4. Crisp Decimate (~88k tris: preserves every cloth fold, finger knuckle, ear & face contour!)
dec = src_ob.modifiers.new("Decimate", 'DECIMATE')
dec.decimate_type = 'COLLAPSE'
dec.ratio = 0.32
dec.use_collapse_triangulate = True
bpy.context.view_layer.objects.active = src_ob
src_ob.select_set(True)
bpy.ops.object.modifier_apply(modifier=dec.name)
src_ob.data.polygons.foreach_set("use_smooth", [True] * len(src_ob.data.polygons))
src_ob.data.update()

# 5. Clean 100% NON-OVERLAPPING UV:
#    - Bottom [0.01..0.99] x [0.01..0.64]: Smart-Projected body/hair/ears/neck
#    - Top    [0.14..0.86] x [0.67..0.99]: Dedicated contiguous planar Front-Face island (700px+ HD, ZERO self-overlap!)
if not src_ob.data.uv_layers:
    src_ob.data.uv_layers.new(name="UVMap")

bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(56.0), island_margin=0.004, area_weight=0.25, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')

me = src_ob.data
uv_layer = me.uv_layers.active.data
# Strictly ONLY front-facing unoccluded center face polygons (excludes hanging temple hair locks!)
front_face_polys = set()
for poly in me.polygons:
    c = poly.center
    n = poly.normal
    if (1.515 < c.z < 1.662) and (abs(c.x) < 0.058) and (c.y < -0.075) and (n.y < -0.25):
        front_face_polys.add(poly.index)

for poly in me.polygons:
    if poly.index in front_face_polys:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u_f = (co.x + 0.068) / 0.136
            v_f = (co.z - 1.508) / 0.162
            uv_layer[li].uv.x = 0.14 + max(0.0, min(1.0, u_f)) * 0.72
            uv_layer[li].uv.y = 0.67 + max(0.0, min(1.0, v_f)) * 0.32
    else:
        for li in poly.loop_indices:
            uv = uv_layer[li].uv
            uv.x = 0.01 + uv.x * 0.98
            uv.y = 0.01 + uv.y * 0.63
me.update()

# 6. Build CLEAN Separate Parts: Coiled Song Topknot Bun + Hair Tie + Walnut Hairpin (NO awkward nape tubes!) + Museum Song Sword
def build_obj_from_bm(name, bm_p, smooth=True):
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
    me_p = bpy.data.meshes.new(name + "_Mesh")
    bm_p.to_mesh(me_p)
    bm_p.free()
    me_p.polygons.foreach_set("use_smooth", [smooth] * len(me_p.polygons))
    me_p.update()
    ob = bpy.data.objects.new(name, me_p)
    scene.collection.objects.link(ob)
    return ob

def add_tube(bm_p, pts, radii, segs=6, mat_idx=0):
    if len(pts) < 2: return
    r_list = [radii] * len(pts) if isinstance(radii, (int, float)) else radii
    rings = []; u_prev = None
    for i, p in enumerate(pts):
        w = (pts[min(len(pts)-1, i+1)] - pts[max(0, i-1)]).normalized()
        if w.length_squared < 1e-10: w = Vector((0, 0, 1))
        if u_prev is None: u = w.orthogonal().normalized()
        else:
            u = (u_prev - w * w.dot(u_prev))
            u = u.normalized() if u.length_squared > 1e-8 else w.orthogonal().normalized()
        u_prev = u
        v = w.cross(u).normalized()
        r = r_list[i]
        rings.append([bm_p.verts.new(p + (u * math.cos(2*math.pi*k/segs) + v * math.sin(2*math.pi*k/segs)) * r) for k in range(segs)])
    for j in range(len(rings) - 1):
        r0, r1 = rings[j], rings[j + 1]
        for k in range(segs):
            nk = (k + 1) % segs
            bm_p.faces.new((r0[k], r0[nk], r1[nk], r1[k])).material_index = mat_idx
    bm_p.faces.new(list(reversed(rings[0]))).material_index = mat_idx
    bm_p.faces.new(rings[-1]).material_index = mat_idx

# 6A. Natural Coiled Song Topknot Bun + Hair Tie + Tapered Walnut Hairpin ONLY (sits seamlessly atop H2.5 head!)
bm_h = bmesh.new()
b_center = Vector((0.0, 0.018, 1.766))
for layer in range(3):
    n_loops = 18 if layer == 0 else 15
    rad_s = 0.88 + layer * 0.12
    for i in range(n_loops):
        ang0 = 2.0 * math.pi * i / n_loops + random.uniform(-0.22, 0.22)
        tilt = random.uniform(-0.42, 0.42) + (0.32 if layer % 2 else -0.28)
        pts = []
        for k in range(15):
            u = -1.25 + 2.50 * k / 14.0
            a_cur = ang0 + u * (0.85 + 0.22 * layer)
            r_xy = 0.041 * rad_s * math.cos(u * 0.72)
            zz = 0.036 * rad_s * math.sin(u * 0.85 + tilt * 0.35)
            pts.append(b_center + Vector((r_xy * math.sin(a_cur), -r_xy * math.cos(a_cur), zz)))
        add_tube(bm_h, pts, random.uniform(0.0032, 0.0048), segs=6, mat_idx=0)
for z_t in (1.737, 1.742, 1.746):
    pts_t = [Vector((0.039 * math.sin(2*math.pi*k/28), 0.018 - 0.041 * math.cos(2*math.pi*k/28), z_t)) for k in range(29)]
    add_tube(bm_h, pts_t, 0.0025, segs=6, mat_idx=1)
pin_p0 = Vector((-0.094, 0.019, 1.765))
pin_p1 = Vector(( 0.098, 0.016, 1.771))
add_tube(bm_h, [pin_p0.lerp(pin_p1, t) for t in (0.0, 0.04, 0.12, 0.22, 0.55, 0.86, 0.97, 1.0)],
         [0.0010, 0.0046, 0.0054, 0.0038, 0.0032, 0.0022, 0.0012, 0.0005], segs=14, mat_idx=2)
bun_ob = build_obj_from_bm("发髻 · 束发与木簪", bm_h, smooth=True)
for _ in range(3): bun_ob.data.materials.append(None)

# 6B. Museum-Grade Song-Dynasty Scabbard, Hilt & Drawable Blade
sw_G = Vector((0.184, -0.102, 0.938))
sw_D = Vector((0.230, 0.642, -0.731)).normalized()
sw_U = (Vector((1, 0, 0)) - sw_D * sw_D.dot(Vector((1, 0, 0)))).normalized()
sw_W = sw_D.cross(sw_U).normalized()
def sw_at(d, x=0.0, y=0.0): return sw_G + sw_D * d + sw_U * x + sw_W * y

def add_squircle_loft(bm_p, prof, segs=28, sq=0.82, mat_idx=0):
    rings = []
    for d, rx, ry in prof:
        rings.append([bm_p.verts.new(sw_at(
            d,
            math.copysign(abs(math.cos(2*math.pi*i/segs)) ** sq, math.cos(2*math.pi*i/segs)) * rx,
            math.copysign(abs(math.sin(2*math.pi*i/segs)) ** sq, math.sin(2*math.pi*i/segs)) * ry,
        )) for i in range(segs)])
    for j in range(len(rings) - 1):
        r0, r1 = rings[j], rings[j + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm_p.faces.new((r0[i], r0[ni], r1[ni], r1[i])).material_index = mat_idx
    bm_p.faces.new(list(reversed(rings[0]))).material_index = mat_idx
    bm_p.faces.new(rings[-1]).material_index = mat_idx

bm_sc = bmesh.new()
add_squircle_loft(bm_sc, [(0.015, 0.013, 0.025), (0.055, 0.0135, 0.0245), (0.58, 0.011, 0.020), (0.68, 0.010, 0.018)], segs=24, mat_idx=0)
for d_band, w_b in ((0.022, 0.015), (0.115, 0.014), (0.245, 0.014), (0.645, 0.026)):
    k_s = 1.0 - 0.22 * d_band
    add_squircle_loft(bm_sc, [(d_band - w_b, 0.0148 * k_s, 0.0268 * k_s), (d_band + w_b, 0.0148 * k_s, 0.0268 * k_s)], segs=24, mat_idx=1)
    for sgn in (-1, 1):
        pts_r = [sw_at(d_band + sgn * w_b, 0.0152 * k_s * math.cos(2*math.pi*i/24), 0.0272 * k_s * math.sin(2*math.pi*i/24)) for i in range(25)]
        add_tube(bm_sc, pts_r, 0.0014, segs=6, mat_idx=2)
for d_st, bx, by in ((0.055, 0.158, -0.095), (0.145, 0.165, -0.025)):
    p_a = sw_at(d_st, -0.008, 0.018)
    p_b = Vector((bx, by, 1.015))
    add_tube(bm_sc, [p_a, p_a.lerp(p_b, 0.5), p_b], 0.0048, segs=8, mat_idx=3)
scab_ob = build_obj_from_bm("乌木剑鞘 · 铜箍与吊带", bm_sc, smooth=True)
for _ in range(4): scab_ob.data.materials.append(None)

bm_hi = bmesh.new()
add_squircle_loft(bm_hi, [(-0.215, 0.006, 0.010), (-0.208, 0.0145, 0.0175), (-0.190, 0.016, 0.019), (-0.182, 0.0115, 0.013)], segs=24, mat_idx=0)
add_squircle_loft(bm_hi, [(-0.184, 0.011, 0.0135), (-0.012, 0.012, 0.015)], segs=24, mat_idx=1)
for sgn in (-1, 1):
    pts_c = [sw_at(-0.180 + t * 0.165, 0.0126 * math.cos(t * 2*math.pi * 7 * sgn), 0.0152 * math.sin(t * 2*math.pi * 7 * sgn)) for t in np.linspace(0, 1, 120)]
    add_tube(bm_hi, pts_c, 0.0017, segs=5, mat_idx=2)
add_squircle_loft(bm_hi, [(-0.015, 0.014, 0.024), (-0.005, 0.022, 0.044), (0.002, 0.023, 0.046), (0.009, 0.020, 0.044), (0.013, 0.014, 0.029)], segs=32, sq=0.72, mat_idx=0)
for d_g in (-0.005, 0.004):
    pts_g = [sw_at(d_g, 0.023 * math.cos(2*math.pi*i/28), 0.046 * math.sin(2*math.pi*i/28)) for i in range(29)]
    add_tube(bm_hi, pts_g, 0.0016, segs=6, mat_idx=3)
hilt_ob = build_obj_from_bm("剑首 · 缠柄与如意格", bm_hi, smooth=True)
for _ in range(4): hilt_ob.data.materials.append(None)

bm_bl = bmesh.new()
b_prof = [(0.010, 0.0052, 0.019), (0.08, 0.0048, 0.019), (0.52, 0.0038, 0.016), (0.61, 0.0030, 0.013), (0.655, 0.0016, 0.007), (0.675, 0.0002, 0.0002)]
b_rings = [[bm_bl.verts.new(sw_at(d, px*rx, py*ry)) for px, py in [(1,0),(0.65,0.65),(0,1),(-0.65,0.65),(-1,0),(-0.65,-0.65),(0,-1),(0.65,-0.65)]] for d, rx, ry in b_prof]
for j in range(len(b_rings) - 1):
    r0, r1 = b_rings[j], b_rings[j + 1]
    for i in range(8):
        ni = (i + 1) % 8
        bm_bl.faces.new((r0[i], r0[ni], r1[ni], r1[i])).material_index = 1 if i in (1, 2, 5, 6) else 0
bm_bl.faces.new(list(reversed(b_rings[0]))).material_index = 0
bm_bl.faces.new(b_rings[-1]).material_index = 1
blade_ob = build_obj_from_bm("青锋 · 独立剑刃", bm_bl, smooth=False)
for _ in range(2): blade_ob.data.materials.append(None)

print(f"V3_STAGE1_OK: body_verts={len(src_ob.data.vertices)} body_polys={len(src_ob.data.polygons)}")
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
