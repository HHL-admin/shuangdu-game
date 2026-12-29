"""V5 Stage 1: Senior AAA Character Sculpt — Anatomically Accurate East-Asian Swordsman Head,
Recessed 24mm Unified Outward-Normal Eyeballs, Crisp Sagittal Profile (02.jpg), 6cm Sculpted Ears,
C1-Smooth Hairline, True Geodesic Swept-Back Wuxia Hair & Tilted Posterior-Crown Topknot Bun."""
import bpy, bmesh, math, os, random
import numpy as np
from bisect import bisect_right
from mathutils import Vector, Matrix

random.seed(205)
R = random.uniform
pick = random.choice

OUT_DIR = r"E:\霜度-codex\outputs\Hero_H25"
V3_PBR_BLEND = os.path.join(OUT_DIR, "v3_stage2_pbr.blend")
V5_STAGE_HEAD = os.path.join(OUT_DIR, "v5_stage1_head.blend")
REF_FACE = r"E:\霜度-doubao\shuangdu-game\song-wuxia-refs\04-young-swordsman-details\01.jpg"

bpy.ops.wm.open_mainfile(filepath=V3_PBR_BLEND)
scene = bpy.context.scene

body_ob = bpy.data.objects["沈砚 · 主体"]
if "发髻 · 束发与木簪" in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects["发髻 · 束发与木簪"], do_unlink=True)

# 1. Surgically remove ALL old H2.5 head/chin/hair vertices above the scarf collar
bm = bmesh.new()
bm.from_mesh(body_ob.data)
bm.verts.ensure_lookup_table()

del_verts = []
for v in bm.verts:
    p = v.co
    if p.z > 1.540:
        del_verts.append(v)
    elif p.z > 1.494:
        dx = p.x / 0.058
        dy = (p.y - (-0.066)) / 0.080
        if dx * dx + dy * dy < 1.0:
            del_verts.append(v)

bmesh.ops.delete(bm, geom=del_verts, context='VERTS')

# Smooth & curl the H2.5 scarf collar cut-boundary (12 Laplacian smoothing passes -> ZERO jagged sawtooth teeth!)
bm.verts.ensure_lookup_table()
b_verts = [v for v in bm.verts if v.is_valid and v.is_boundary and v.co.z > 1.460]
for _ in range(12):
    new_pos = {}
    for v in b_verts:
        nbs = [e.other_vert(v).co for e in v.link_edges if e.other_vert(v).is_valid]
        if nbs:
            avg = sum(nbs, Vector()) / len(nbs)
            new_pos[v] = v.co.lerp(avg, 0.55)
    for v, p_new in new_pos.items():
        v.co = p_new
# Gently tuck the smoothed collar rim slightly down/inward inside the scarf fold
for v in b_verts:
    v.co.z -= 0.008
    v.co.x *= 0.965
    v.co.y = v.co.y * 0.965 + (-0.032) * 0.035

# Drop small disconnected leftover fragments (< 500 verts)
bm.verts.ensure_lookup_table()
visited = set(); comps = []
for v in bm.verts:
    if not v.is_valid or v.index in visited:
        continue
    c_list = []; st = [v]
    while st:
        cur = st.pop()
        if cur.index in visited:
            continue
        visited.add(cur.index); c_list.append(cur)
        for e in cur.link_edges:
            ov = e.other_vert(cur)
            if ov.is_valid and ov.index not in visited:
                st.append(ov)
    comps.append(c_list)
comps.sort(key=len, reverse=True)
if len(comps) > 1:
    bmesh.ops.delete(bm, geom=[v for comp in comps[1:] for v in comp if len(comp) < 500 and v.is_valid], context='VERTS')

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(body_ob.data)
bm.free()
body_ob.data.update()

# 2. Load & De-Light Doubao 01.jpg Portrait (intrinsic low-freq symmetrization -> balanced natural skin albedo)
img_p = bpy.data.images.load(REF_FACE, check_existing=True)
pw, ph = img_p.size
pbuf = np.empty(pw * ph * 4, dtype=np.float32)
img_p.pixels.foreach_get(pbuf)
p_srgb = pbuf.reshape(ph, pw, 4)[:, :, :3].copy()
bpy.data.images.remove(img_p)

def blur2d(arr, rad=36, passes=3):
    out = arr.copy()
    for _ in range(passes):
        pad_x = np.pad(out, ((0, 0), (rad, rad), (0, 0)), mode='edge')
        cs_x = np.cumsum(pad_x, axis=1)
        out = (cs_x[:, 2 * rad:, :] - cs_x[:, :-2 * rad, :]) / (2.0 * rad)
        pad_y = np.pad(out, ((rad, rad), (0, 0), (0, 0)), mode='edge')
        cs_y = np.cumsum(pad_y, axis=0)
        out = (cs_y[2 * rad:, :, :] - cs_y[:-2 * rad, :, :]) / (2.0 * rad)
    return out

low_illum = blur2d(p_srgb, rad=34, passes=3)
low_sym = 0.5 * (low_illum + low_illum[:, ::-1, :])
ratio = (low_sym + 0.08) / (low_illum + 0.08)
ratio = 1.0 + 0.85 * (ratio - 1.0)
p_delit = np.clip(p_srgb * np.clip(ratio, 0.72, 1.44), 0.0, 1.0)

def sample_portrait(u, v):
    x = np.clip(u, 0.0, 1.0) * (pw - 1)
    y = np.clip(v, 0.0, 1.0) * (ph - 1)
    x0 = int(x); y0 = int(y)
    x1 = min(x0 + 1, pw - 1); y1 = min(y0 + 1, ph - 1)
    fx = x - x0; fy = y - y0
    return ((p_delit[y0, x0] * (1 - fx) + p_delit[y0, x1] * fx) * (1 - fy) +
            (p_delit[y1, x0] * (1 - fx) + p_delit[y1, x1] * fx) * fy)

cheek_pts = [sample_portrait(u, v) for u, v in ((0.38, 0.50), (0.41, 0.53), (0.59, 0.50), (0.62, 0.53))]
base_skin_srgb = np.mean(cheek_pts, axis=0) * np.array([1.02, 1.00, 0.98], dtype=np.float32)
base_skin_lin = tuple(float(c) ** 2.2 for c in np.clip(base_skin_srgb, 0.0, 1.0)) + (1.0,)

def hex_lin(h):
    return tuple((int(h[i:i+2], 16) / 255.0) ** 2.2 for i in (0, 2, 4)) + (1.0,)

def make_mat(name, col_lin, rough=0.56, metal=0.0, sss=0.0, coat=0.0, spec=0.35, bump_s=0.0, bump_str=0.0, bump_d=0.0002, vcol_name=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = col_lin
    nt = m.node_tree; nt.nodes.clear(); link = nt.links.new
    out_n = nt.nodes.new("ShaderNodeOutputMaterial"); out_n.location = (520, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled"); bsdf.location = (200, 0)
    bsdf.inputs["Base Color"].default_value = col_lin
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Specular IOR Level"].default_value = spec
    if sss > 0:
        bsdf.inputs["Subsurface Weight"].default_value = sss
        bsdf.inputs["Subsurface Scale"].default_value = 0.0020
    if coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.03
    link(bsdf.outputs["BSDF"], out_n.inputs["Surface"])
    if vcol_name:
        vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = vcol_name; vc.location = (-160, 180)
        link(vc.outputs["Color"], bsdf.inputs["Base Color"])
    if bump_str > 0:
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-560, -180)
        ns = nt.nodes.new("ShaderNodeTexNoise"); ns.location = (-340, -180)
        ns.inputs["Scale"].default_value = bump_s; ns.inputs["Detail"].default_value = 4.0
        bp = nt.nodes.new("ShaderNodeBump"); bp.location = (-60, -180)
        bp.inputs["Strength"].default_value = bump_str; bp.inputs["Distance"].default_value = bump_d
        link(tc.outputs["Object"], ns.inputs["Vector"])
        link(ns.outputs["Fac"], bp.inputs["Height"])
        link(bp.outputs["Normal"], bsdf.inputs["Normal"])
    return m

m_face   = make_mat("沈砚 · 精雕面容", base_skin_lin, rough=0.54, sss=0.14, spec=0.28, bump_s=1400, bump_str=0.18, bump_d=0.00012, vcol_name="SkinTone")
m_skin   = make_mat("沈砚 · 耳颈肤色", base_skin_lin, rough=0.56, sss=0.14, spec=0.28, bump_s=1200, bump_str=0.15, bump_d=0.00012)
m_ear_in = make_mat("耳甲暗部", tuple(c * 0.68 for c in base_skin_lin[:3]) + (1.0,), rough=0.62, sss=0.10, spec=0.24)
m_lid    = make_mat("眼睑缘", tuple(c * 0.78 for c in base_skin_lin[:3]) + (1.0,), rough=0.48, sss=0.08, spec=0.30)
m_tear   = make_mat("泪阜", hex_lin("8A4E43"), rough=0.28, coat=0.45, spec=0.40)
m_line   = make_mat("唇缝鼻孔", hex_lin("3A1D1A"), rough=0.78, spec=0.15)
# Per-pixel procedural radial eye shader (infinite crispness, ZERO vertex-color faceting, deep East-Asian iris!)
def make_eye_shader(name, ec, ey, ez, er):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); link = nt.links.new
    out_n = nt.nodes.new("ShaderNodeOutputMaterial"); out_n.location = (900, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled"); bsdf.location = (620, 0)
    bsdf.inputs["Roughness"].default_value = 0.055
    bsdf.inputs["Specular IOR Level"].default_value = 0.42
    bsdf.inputs["Coat Weight"].default_value = 0.35
    bsdf.inputs["Coat Roughness"].default_value = 0.025
    bsdf.inputs["Subsurface Weight"].default_value = 0.04
    link(bsdf.outputs["BSDF"], out_n.inputs["Surface"])

    # Compute radial distance from eye front axis (|x| - EC, z - (EZ+0.0002)) using Object coords
    tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-780, 120)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); sep.location = (-580, 120)
    link(tc.outputs["Object"], sep.inputs["Vector"])

    # |x| - EC
    abs_x = nt.nodes.new("ShaderNodeMath"); abs_x.operation = 'ABSOLUTE'; abs_x.location = (-380, 260)
    link(sep.outputs["X"], abs_x.inputs[0])
    dx = nt.nodes.new("ShaderNodeMath"); dx.operation = 'SUBTRACT'; dx.location = (-200, 260)
    dx.inputs[1].default_value = ec
    link(abs_x.outputs["Value"], dx.inputs[0])
    dx2 = nt.nodes.new("ShaderNodeMath"); dx2.operation = 'MULTIPLY'; dx2.location = (-20, 260)
    link(dx.outputs["Value"], dx2.inputs[0]); link(dx.outputs["Value"], dx2.inputs[1])

    # z - (EZ + 0.0002)
    dz = nt.nodes.new("ShaderNodeMath"); dz.operation = 'SUBTRACT'; dz.location = (-200, 60)
    dz.inputs[1].default_value = ez + 0.0002
    link(sep.outputs["Z"], dz.inputs[0])
    dz2 = nt.nodes.new("ShaderNodeMath"); dz2.operation = 'MULTIPLY'; dz2.location = (-20, 60)
    link(dz.outputs["Value"], dz2.inputs[0]); link(dz.outputs["Value"], dz2.inputs[1])

    # r = sqrt(dx2 + dz2)
    r2 = nt.nodes.new("ShaderNodeMath"); r2.operation = 'ADD'; r2.location = (140, 160)
    link(dx2.outputs["Value"], r2.inputs[0]); link(dz2.outputs["Value"], r2.inputs[1])
    r_val = nt.nodes.new("ShaderNodeMath"); r_val.operation = 'SQRT'; r_val.location = (280, 160)
    link(r2.outputs["Value"], r_val.inputs[0])

    # Normalize r / 0.010 -> [0..1] for ColorRamp
    r_norm = nt.nodes.new("ShaderNodeMath"); r_norm.operation = 'DIVIDE'; r_norm.location = (280, -20)
    r_norm.inputs[1].default_value = 0.010
    link(r_val.outputs["Value"], r_norm.inputs[0])

    ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (420, 120)
    cr = ramp.color_ramp
    cr.interpolation = 'LINEAR'
    # Crisp jet-black pupil (0..0.24), deep soulful East-Asian dark espresso-black iris (0.26..0.60), dark limbal ring (0.61..0.66), natural warm sclera (0.69..1.0)
    cr.elements[0].position = 0.24; cr.elements[0].color = (0.002, 0.002, 0.003, 1.0)
    cr.elements[1].position = 0.27; cr.elements[1].color = (0.020, 0.009, 0.005, 1.0)
    e2 = cr.elements.new(0.48); e2.color = (0.034, 0.015, 0.008, 1.0)
    e3 = cr.elements.new(0.59); e3.color = (0.014, 0.007, 0.005, 1.0)
    e4 = cr.elements.new(0.65); e4.color = (0.006, 0.005, 0.006, 1.0)
    e5 = cr.elements.new(0.69); e5.color = (0.45, 0.41, 0.38, 1.0)
    e6 = cr.elements.new(0.95); e6.color = (0.55, 0.46, 0.42, 1.0)
    link(r_norm.outputs["Value"], ramp.inputs["Fac"])
    link(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m

m_eye_v  = make_eye_shader("沈砚 · 写实眼球", 0.0315, -0.0620 - 0.042, 1.6290, 0.0122)
m_hair1  = make_mat("乌发主色", hex_lin("100F12"), rough=0.44, spec=0.38, bump_s=800, bump_str=0.16, bump_d=0.00025)
m_hair2  = make_mat("青丝柔光", hex_lin("1A1719"), rough=0.40, spec=0.42)
m_hair3  = make_mat("细碎发梢", hex_lin("141316"), rough=0.48, spec=0.34)
m_beard  = make_mat("短须剑眉", hex_lin("1B1717"), rough=0.72, spec=0.20)
m_tie    = make_mat("束发乌皮", hex_lin("261713"), rough=0.46, spec=0.30)
m_wood   = make_mat("深褐木簪", hex_lin("633C20"), rough=0.42, spec=0.32, bump_s=320, bump_str=0.20, bump_d=0.0003)

Y_OFF = -0.042

def clamp(t, lo=0.0, hi=1.0): return lo if t < lo else (hi if t > hi else t)
def smoothstep(t): t = clamp(t); return t * t * (3.0 - 2.0 * t)
def gauss(x): return math.exp(-x * x)
def seq(a, b, n): return [a + (b - a) * i / n for i in range(n + 1)]

def catmull_smooth(ps, n):
    P = [tuple(p) for p in ps]
    for j in range(len(P) - 1):
        a = P[max(0, j - 1)]; d = P[min(j + 2, len(P) - 1)]
        for t in seq(0, 1, n)[:-1]:
            yield tuple(u + (v - u)*t*t*(3 - 2*t) + 0.5*(v - h)*t*(1 - t)**2 - 0.5*(k - u)*t*t*(1 - t)
                        for h, u, v, k in zip(a, P[j], P[j + 1], d))
    yield P[-1]

def new_part(name, verts, faces, mat_list, poly_mi, smooth=True):
    me_p = bpy.data.meshes.new(name + "_Mesh")
    me_p.from_pydata(verts, [], faces)
    me_p.update()
    for m in mat_list:
        me_p.materials.append(m)
    me_p.polygons.foreach_set("material_index", poly_mi)
    me_p.polygons.foreach_set("use_smooth", [smooth] * len(me_p.polygons))
    me_p.update()
    ob = bpy.data.objects.new(name, me_p)
    scene.collection.objects.link(ob)
    return ob

class PartBuilder:
    def __init__(self):
        self.vs = []; self.fs = []; self.mats = []; self.mi = []
    def add_face(self, idx, m):
        if m not in self.mats: self.mats.append(m)
        self.fs.append(idx); self.mi.append(self.mats.index(m))
    def grid(self, rows, m, loop=True, cap=False, flip=False):
        n = len(rows[0]); base = len(self.vs)
        for j, row in enumerate(rows):
            k = len(self.vs); self.vs.extend(row)
            if j:
                for i in range(n if loop else n - 1):
                    a = k + i; d = k + (i + 1) % n
                    quad = [a - n, d - n, d, a][::-1 if flip else 1]
                    self.add_face(quad, m(i, j) if callable(m) else m)
        if cap:
            self.add_face(list(reversed(range(base, base + n))), m)
            self.add_face(list(range(k, k + n)), m)
    def tube(self, ps, r, m, N=6, steps=1, aspect=1.0, ref=None):
        path = [Vector(q) for q in ps]
        radii = [r] * len(path) if isinstance(r, (int, float)) else list(r)
        if steps > 1:
            A = list(catmull_smooth([(*v, t) for v, t in zip(path, radii)], steps))
            path = [Vector(q[:3]) for q in A]; radii = [q[3] for q in A]
        rows = []; a = None
        for i, p in enumerate(path):
            w = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
            if w.length_squared < 1e-10: w = Vector((0, 0, 1))
            a = (ref if ref is not None else w.orthogonal()) if i == 0 else a
            a = (a - w * w.dot(a))
            a = a.normalized() if a.length_squared > 1e-8 else w.orthogonal().normalized()
            d = w.cross(a).normalized()
            rows.append([p + (a * math.cos(t * math.tau / N) + d * math.sin(t * math.tau / N) * aspect) * radii[i] for t in range(N)])
        self.grid(rows, m, True, True)
    def ell(self, c, w, d, h, m, n=24, k=14, rot=None):
        cx, cy, cz = c
        rows = []
        for a in seq(-1.568, 1.568, k):
            row = []
            for i in range(n):
                p = Vector((w * math.cos(a) * math.sin(i * math.tau / n),
                            -d * math.cos(a) * math.cos(i * math.tau / n),
                            h * math.sin(a)))
                if rot is not None:
                    p = rot @ p
                row.append((cx + p.x, cy + p.y, cz + p.z))
            rows.append(row)
        self.grid(rows, m, True, True)
    def build(self, name, smooth=True):
        return new_part(name, self.vs, self.fs, self.mats, self.mi, smooth=smooth)

# 3. Anatomically Accurate East-Asian Swordsman Craniofacial Profile (calibrated to 01.jpg & 02.jpg!)
#    Smooth continuous submental-to-neck transition (ZERO sharp horizontal double-chin crease!)
#    (z, half_width_r, y_center_local, front_back_depth_d)
profile = [
    (1.442, 0.068,  0.014, 0.064),  # lower neck base sealing inside scarf
    (1.468, 0.058,  0.016, 0.056),  # mid-lower neck
    (1.490, 0.051,  0.017, 0.052),  # mid-upper neck / Adam's apple level
    (1.506, 0.048,  0.010, 0.056),  # hyoid / smooth submental curve into jaw underside!
    (1.520, 0.046, -0.009, 0.068),  # firm rounded masculine chin & jawline!
    (1.538, 0.054, -0.008, 0.074),  # lower jaw / mentolabial & gonion plane
    (1.556, 0.059, -0.003, 0.080),  # mouth / masseter angle plane
    (1.576, 0.064,  0.002, 0.085),  # mid cheek / subnasale
    (1.602, 0.0715, 0.007, 0.091),  # prominent East-Asian zygomatic cheekbones
    (1.628, 0.0725, 0.009, 0.095),  # orbital / temple plane
    (1.650, 0.0710, 0.010, 0.097),  # heroic brow / lower forehead
    (1.680, 0.0685, 0.012, 0.094),  # upper forehead
    (1.708, 0.0595, 0.017, 0.084),  # upper parietal / crown
    (1.732, 0.0395, 0.021, 0.059),
    (1.748, 0.005,  0.022, 0.006),
]
table = list(catmull_smooth(profile, 22))
zs = [p[0] for p in table]

def cross(z):
    k = max(0, min(len(zs) - 2, bisect_right(zs, z) - 1))
    t = clamp((z - zs[k]) / max(1e-6, zs[k + 1] - zs[k]))
    return [a * (1 - t) + d * t for a, d in zip(table[k][1:], table[k + 1][1:])]

def sculpt_relief(x, z):
    t = abs(x)
    g = lambda X0, Z0, W, H: gauss((t - X0) / W) * gauss((z - Z0) / H)
    # Clean straight East-Asian nasal bridge (matches 02.jpg!) + subtle nasion indent + softly rounded tip
    nose = (-0.0032 * g(0.0, 1.632, 0.0085, 0.0095) +  # crisp nasion root indent
            0.0105 * g(0.0, 1.604, 0.0080, 0.022) +    # straight clean nasal bridge
            0.0150 * g(0.0, 1.5855, 0.0096, 0.0125) +  # softly rounded noble tip
            0.0096 * g(0.0112, 1.582, 0.0055, 0.0062) - # alar wings
            0.0046 * g(0.0078, 1.577, 0.0030, 0.0024))  # nostril recesses
    # Full, well-defined East-Asian male lips (matches 02.jpg sagittal projection!), philtrum & firm chin
    mouth = (0.0022 * g(0.0034, 1.569, 0.0024, 0.0062) - # philtral columns
             0.0018 * g(0.0,    1.569, 0.0022, 0.0058) + # philtral dimple
             0.0092 * g(0.0032, 1.5605, 0.0160, 0.0042) + # full upper lip & Cupid's bow
             0.0085 * g(0.0,    1.5515, 0.0148, 0.0042) - # full lower lip
             0.0034 * g(0.0,    1.5558, 0.0185, 0.0014) - # crisp lip closure line
             0.0020 * g(0.0205, 1.5555, 0.0045, 0.0040) - # subtle mouth corner tuck
             0.0048 * g(0.0,    1.5405, 0.0165, 0.0048) + # labiomental sulcus
             0.0085 * g(0.0,    1.5230, 0.0185, 0.0105) - # firm rounded chin button
             0.0045 * g(0.0,    1.5030, 0.0320, 0.0110))  # smooth submental hollow under chin (NO horizontal shelf!)
    # True sculptural male facial planes: brow ridge, deep orbit, zygomatic arch, temporal hollow, lean buccal hollow & crisp jawline!
    structure = (0.0080 * g(0.028, 1.644, 0.025, 0.0072) - # strong masculine brow ridge
                 0.0078 * g(0.031, 1.629, 0.019, 0.0085) - # deep orbital socket
                 0.0038 * g(0.017, 1.628, 0.0045, 0.0045) + # medial canthus recess
                 0.0072 * g(0.044, 1.607, 0.024, 0.0125) - # prominent malar cheekbone highlight plane
                 0.0032 * g(0.054, 1.638, 0.014, 0.0140) - # subtle temporal hollow above zygomatic arch
                 0.0072 * g(0.044, 1.570, 0.016, 0.0180) + # lean masculine sub-malar buccal hollow (breaks flat cylinder cheek!)
                 0.0048 * g(0.046, 1.544, 0.018, 0.0120) - # crisp mandibular jawline / masseter plane
                 0.0018 * g(0.024, 1.572, 0.006, 0.0110) + # subtle nasolabial transition
                 0.0024 * g(0.0,   1.488, 0.010, 0.0085))  # subtle Adam's apple on neck
    return nose + mouth + structure

# Anatomically accurate 24.4mm eyeball deeply recessed inside the orbital socket!
EC = 0.0315
EZ = 1.6290
EY = -0.0620 + Y_OFF
ER = 0.0122

def lid_curve(x):
    u = (abs(x) - EC) / 0.0124
    k = max(0.0, 1.0 - u * u) ** 0.75
    # Focused, bright East-Asian wuxia almond gaze (matching 01.jpg openness — zero squint!)
    tilt = 0.0014 * u
    lo = EZ + tilt - 0.0028 * k
    hi = EZ + tilt + 0.0046 * k
    return lo, hi, u

def face_y(x, z, a=None):
    r, y_loc, d = cross(z)
    y = y_loc + Y_OFF
    if a is not None:
        c = max(0.0, math.cos(a))
        u = min(0.9999, abs(math.sin(a)))
    else:
        u = min(0.9999, abs(x) / max(1e-5, r))
        c = math.sqrt(1.0 - u * u)
    y -= d * c + c * sculpt_relief(x, z) + 0.0022 * u * u * c
    lo, hi, k = lid_curve(x)
    # Taut anatomical eyelid wrap ONLY tightly around the palpebral aperture (ZERO swollen lower eye-bag dome!)
    if abs(k) < 1.35 and abs(z - EZ) < 0.0165:
        q = ER * ER - (abs(x) - EC) ** 2 - (z - EZ) ** 2
        if q > 0.0:
            eyeball_front = EY - math.sqrt(q)
            h = max(lo - z, z - hi, 0.0)
            # Tight upper lid wrap + flat taut lower lid (lower lid decays faster so zero frog-bag!)
            decay = 0.0034 if z >= EZ else 0.0022
            wrap = gauss(h / decay) * clamp((1.12 - abs(k)) * 7.0)
            # Ensure skin never clips inside the eyeball while keeping outer transition smooth and flat
            min_clear = eyeball_front - 0.00055
            if y > min_clear:
                t_clear = smoothstep((q) / 0.000045)
                y = y * (1.0 - t_clear) + min_clear * t_clear
            # Subtle upper eyelid fold (单眼皮/微内双) & crisp lid rim
            lid_thick = 0.0011 * math.sin(min(1.0, h / 0.0038) * math.pi) if z >= EZ else 0.00045 * math.sin(min(1.0, h / 0.0026) * math.pi)
            y = y * (1.0 - wrap) + wrap * (eyeball_front - 0.00040 - lid_thick)
    return y

# C1-Smooth Continuous Hairline (ZERO discontinuous step jumps -> ZERO rectilinear black notches!)
def hairline_z(a):
    aa = abs(a)
    # Key control angles (radians from front a=0 to back a=pi)
    pts = [
        (0.00, 1.684),  # center forehead
        (0.45, 1.688),  # subtle masculine M-arch corner
        (0.88, 1.674),  # upper temple
        (1.18, 1.646),  # front-of-ear temple drop
        (1.48, 1.640),  # smooth arch over ear top
        (1.82, 1.592),  # curving down behind ear
        (2.25, 1.542),  # lower occiput
        (3.15, 1.522),  # clean nape
    ]
    for i in range(len(pts) - 1):
        a0, z0 = pts[i]; a1, z1 = pts[i + 1]
        if aa <= a1:
            t = smoothstep((aa - a0) / (a1 - a0))
            return z0 * (1.0 - t) + z1 * t
    return 1.522

angles = seq(-math.pi, -1.26, 40)[:-1] + seq(-1.26, 1.26, 240)[:-1] + seq(1.26, math.pi, 40)[:-1]
z_samples = seq(1.442, 1.508, 34)[:-1] + seq(1.508, 1.564, 68)[:-1] + seq(1.564, 1.656, 132)[:-1] + seq(1.656, 1.748, 60)

rows = []; colors = []; holes = []
for z in z_samples:
    r, y_loc, d = cross(z)
    y_c = y_loc + Y_OFF
    row = []
    for a in angles:
        aa = abs(a)
        # Side-face radial anatomical sculpting (cheekbone arch, lean sub-malar hollow, crisp jaw angle, SCM neck muscles!)
        zyg_arch = 0.0032 * gauss((aa - 1.15) / 0.32) * gauss((z - 1.608) / 0.014)
        temp_hol = -0.0024 * gauss((aa - 1.02) / 0.25) * gauss((z - 1.642) / 0.018)
        buc_hol  = -0.0035 * gauss((aa - 0.92) / 0.28) * gauss((z - 1.568) / 0.020)
        jaw_ang  = 0.0042 * gauss((aa - 1.22) / 0.26) * gauss((z - 1.542) / 0.014)
        sub_tuck = -0.0048 * gauss((aa - 1.05) / 0.45) * gauss((z - 1.514) / 0.015)
        scm_musc = 0.0024 * gauss((aa - 0.78) / 0.24) * gauss((z - 1.482) / 0.026)
        r_sculpt = r + zyg_arch + temp_hol + buc_hol + jaw_ang + sub_tuck + scm_musc
        x = r_sculpt * math.sin(a); c = math.cos(a)
        yy = face_y(x, z, a) if c > 0 else y_c - d * c - 0.012 * gauss((z - 1.558) / 0.024) * c * c
        # Smooth continuous side-jawline & submental curve (ZERO hard seam between head & neck!)
        row.append((x, yy, z))
        lo, hi, k = lid_curve(x)
        holes.append(c > 0 and z > 1.58 and abs(k) < 1.0 and lo < z < hi)

        # Sample de-lit portrait aligned precisely to eyes (EZ=1.629), nose (1.586), mouth (1.556)
        u_p = 0.500 + x / 0.382
        v_p = 0.618 + (z - EZ) / 0.386
        src_srgb = sample_portrait(u_p, v_p)
        src_lin = [float(val) ** 2.2 for val in src_srgb]

        b_ang = clamp((c - 0.34) / 0.42)
        b_bot = clamp((z - 1.515) / 0.016)
        b_top = clamp((1.668 - z) / 0.016)
        b_edg = clamp((r - abs(x)) / 0.016)
        blend = b_ang * b_bot * b_top * b_edg
        blend *= 1.0 - 0.96 * gauss(k / 1.15) * gauss((z - EZ) / 0.0052)
        blend = smoothstep(blend)

        # Smooth continuous scalp darkening ONLY strictly above C1 hairline_z(a) + 6mm!
        hl_z = hairline_z(a)
        scalp_dark = 1.0 - 0.94 * smoothstep((z - (hl_z + 0.006)) / 0.010)
        # Subtle lower neck collar shadow
        neck_ao = 0.76 + 0.24 * smoothstep((z - 1.445) / 0.055)
        lip_boost = 0.12 * gauss(x / 0.018) * gauss((z - 1.556) / 0.007) * max(0.0, c)
        c_final = [((1.0 - blend) * base_c + blend * (0.90 * s_c + 0.10 * base_c)) * scalp_dark * neck_ao
                   for s_c, base_c in zip(src_lin, base_skin_lin[:3])]
        c_final[0] *= (1.0 + lip_boost * 0.45)
        c_final[1] *= (1.0 - lip_boost * 0.35)
        c_final[2] *= (1.0 - lip_boost * 0.35)
        colors.append((*c_final, 1.0))
    rows.append(row)

n_ang = len(angles)
all_rows = rows
all_holes = holes
all_colors = colors

pb_face = PartBuilder()
for j, row in enumerate(all_rows):
    pb_face.vs.extend(row)
    if j:
        for i in range(n_ang):
            a = j * n_ang + i; e = j * n_ang + (i + 1) % n_ang
            ids = (a - n_ang, e - n_ang, e, a)
            if sum(all_holes[q] for q in ids) < 2:
                pb_face.add_face(ids, m_face)

used = sorted({v for tri in pb_face.fs for v in tri})
remap = {v: i for i, v in enumerate(used)}
pb_face.fs = [[remap[v] for v in tri] for tri in pb_face.fs]
pb_face.vs = [pb_face.vs[v] for v in used]
used_colors = [all_colors[v] for v in used]

head_ob = pb_face.build("面部 · 精雕五官与颈部", smooth=True)
ca = head_ob.data.color_attributes.new(name="SkinTone", type='FLOAT_COLOR', domain='POINT')
ca.data.foreach_set("color", np.asarray(used_colors, dtype=np.float32).ravel())

# 4. Unified Outward-Normal 24mm Eyeballs (Vertex-Colored Iris/Limbus/Pupil -> ZERO white zombie eyes!)
pb_eyes = PartBuilder()
eye_vcols = []

for side in (-1, 1):
    xc = side * EC
    # High-density eyeball sphere (56x36) with outward normals & vertex-colored dark East-Asian iris
    e_rows = []
    for a_lat in seq(-1.568, 1.568, 36):
        row = []
        for i_lon in range(56):
            lon = i_lon * math.tau / 56.0
            px = xc + ER * math.cos(a_lat) * math.sin(lon)
            py = EY - ER * math.cos(a_lat) * math.cos(lon)
            pz = EZ + ER * math.sin(a_lat)
            row.append((px, py, pz))
            # Compute iris/pupil/sclera color on front hemisphere (y < EY)
            dx = px - xc
            dz = pz - (EZ + 0.0003)
            r_e = math.hypot(dx, dz)
            if py < EY:
                if r_e < 0.0023:
                    col = (0.004, 0.004, 0.005)  # crisp jet-black pupil
                elif r_e < 0.0055:
                    # Deep East-Asian dark brown iris with subtle radial striation & upper-lid shadow
                    ang_e = math.atan2(dz, dx)
                    fib = 0.85 + 0.30 * (0.5 + 0.5 * math.sin(ang_e * 28.0 + r_e * 900.0))
                    t_r = (r_e - 0.0023) / (0.0055 - 0.0023)
                    shade = (0.65 + 0.35 * (1.0 - t_r)) * (0.68 if dz > 0.0012 else 1.0)
                    col = (0.068 * fib * shade, 0.034 * fib * shade, 0.018 * fib * shade)
                elif r_e < 0.0063:
                    col = (0.012, 0.010, 0.011)  # dark limbal ring
                else:
                    # Warm natural sclera with upper-lid ambient shadow & corner pinkness (NEVER glowing white!)
                    t_c = smoothstep((r_e - 0.0063) / 0.0045)
                    lid_ao = 0.72 + 0.28 * smoothstep((0.0038 - dz) / 0.0040)
                    col = ((0.54 + 0.06 * t_c) * lid_ao, (0.48 - 0.04 * t_c) * lid_ao, (0.44 - 0.05 * t_c) * lid_ao)
            else:
                col = (0.45, 0.40, 0.37)
            eye_vcols.append((*col, 1.0))
        e_rows.append(row)
    pb_eyes.grid(e_rows, m_eye_v, True, True)

# Eyelid rims, subtle dark upper lash line, tear caruncles, nostril & lip closure accents
def add_eye_accent_tube(ps, rads, mat, N=8):
    v0 = len(pb_eyes.vs)
    pb_eyes.tube(ps, rads, mat, N)
    eye_vcols.extend([(1.0, 1.0, 1.0, 1.0)] * (len(pb_eyes.vs) - v0))

def add_eye_accent_ell(c, w, d, h, mat, n=12, k=8):
    v0 = len(pb_eyes.vs)
    pb_eyes.ell(c, w, d, h, mat, n, k)
    eye_vcols.extend([(1.0, 1.0, 1.0, 1.0)] * (len(pb_eyes.vs) - v0))

for side in (-1, 1):
    for up in (0, 1):
        ps = []
        for x_l in seq(EC - 0.0124, EC + 0.0124, 44):
            z_l = lid_curve(x_l)[up]
            ps.append((side * x_l, face_y(x_l, z_l) - 0.00015, z_l))
        add_eye_accent_tube(ps, [0.00048 + math.sin(math.pi * j / 44) * (0.00032 if up else 0.00018) for j in range(45)], m_lid, 8)
        if up:
            add_eye_accent_tube([Vector(q) + Vector((0, -0.00060, -0.00022)) for q in ps], 0.00028, m_beard, 6)
    x_tc = EC - 0.0115; z_tc = lid_curve(x_tc)[0]
    add_eye_accent_ell((side * x_tc, face_y(x_tc, z_tc) - 0.00035, z_tc), 0.0013, 0.0008, 0.0008, m_tear, 12, 8)
    n_pts = [(side * (0.0085 + 0.0038 * t), face_y(0.0085 + 0.0038 * t, 1.577 + 0.0010 * math.cos(t * math.pi / 2)) - 0.00022,
              1.577 + 0.0010 * math.cos(t * math.pi / 2) + 0.0003 * t) for t in seq(-1, 1, 12)]
    add_eye_accent_tube(n_pts, [0.00014 + 0.00055 * math.sin(math.pi * j / 12) for j in range(13)], m_line, 6)

lip_pts = [(x_m, face_y(x_m, 1.5558 + 0.0007 * math.sin(math.pi * abs(x_m) / 0.019)) - 0.00012,
            1.5558 + 0.0007 * math.sin(math.pi * abs(x_m) / 0.019)) for x_m in seq(-0.019, 0.019, 44)]
add_eye_accent_tube(lip_pts, [0.00014 + 0.00028 * math.sin(math.pi * j / 44) for j in range(45)], m_line, 6)

eyes_ob = pb_eyes.build("眼球与眼睑细节", smooth=True)
eca = eyes_ob.data.color_attributes.new(name="EyeCol", type='FLOAT_COLOR', domain='POINT')
eca.data.foreach_set("color", np.asarray(eye_vcols[:len(eyes_ob.data.vertices)], dtype=np.float32).ravel())

# 5. Natural Feathered 3D Sword-Brows (剑眉), Mustache & Short Chin Goatee (matching 01.jpg & 02.jpg)
pb_facial = PartBuilder()
for side in (-1, 1):
    for i in range(340):
        t = R(0.0, 1.0)
        x_b = side * (0.011 + t * 0.042)
        # Wider feathered brow head tapering cleanly toward outer tail
        spread = (0.0034 * (1.0 - 0.55 * t))
        z_b = 1.6435 + 0.0044 * math.sin(t * 2.15) + 0.0016 * t + R(-spread, spread)
        p0 = Vector((x_b, face_y(abs(x_b), z_b) - 0.00010, z_b))
        p1 = p0 + Vector((side * 0.0038, -0.00040, 0.0020 * (1.0 - t) - 0.0018 * t))
        p1.y = face_y(abs(p1.x), p1.z) - 0.00045
        pb_facial.tube([p0, p1], [R(0.00014, 0.00024), 0.00003], pick((m_beard, m_hair1, m_hair3)), 4)

for i in range(1250):
    if i < 480:
        x_f = R(-0.024, 0.024)
        if abs(x_f) < 0.0018 and R(0, 1) < 0.5: continue
        z_f = 1.567 - 0.0060 * (abs(x_f) / 0.024) ** 1.15 + R(-0.0020, 0.0024)
        hlen = R(0.0015, 0.0038)
    else:
        x_f = R(-0.025, 0.025)
        if R(0, 1) > (1.0 - abs(x_f) / 0.031): continue
        z_f = 1.520 + 0.0052 * (x_f / 0.025) ** 2 + R(-0.0040, 0.0052)
        hlen = R(0.0022, 0.0062)
    if abs(x_f) > cross(z_f)[0] * 0.88: continue
    q0 = Vector((x_f, face_y(abs(x_f), z_f), z_f))
    q1 = q0 + Vector((x_f * 0.05, -0.0009, -hlen))
    pb_facial.tube([q0, q1], [R(0.00009, 0.00017), 0.00003], pick((m_beard, m_hair1, m_hair3)), 4)
facial_ob = pb_facial.build("剑眉与短须", smooth=True)

# 6. Single-Shell Continuous Anatomically Sculpted 6cm 3D Ears (ZERO floating pill ellipsoids! Matches 02.jpg!)
pb_ears = PartBuilder()
ear_tilt = Matrix.Rotation(math.radians(-14.0), 3, 'X')
for side in (-1, 1):
    # Single continuous displaced parametric pinna shell (40 x 26)
    e_rows = []
    for j_v in range(27):
        v_e = -1.0 + 2.0 * (j_v / 26.0)  # -1 (lobule bottom) .. +1 (helix top)
        row = []
        for i_u in range(40):
            ang_u = i_u * math.tau / 40.0
            ca = math.cos(ang_u); sa = math.sin(ang_u)  # ca>0 = lateral/outer ear face, ca<0 = back of ear
            # Organic ear silhouette: wider at upper helix, gently tapered at lower earlobe
            w_ear = 0.0175 * (0.82 + 0.26 * smoothstep((v_e + 0.4) / 1.2)) * math.sqrt(max(0.02, 1.0 - v_e * v_e * 0.96))
            z_e = 0.0305 * v_e
            y_e = w_ear * sa + 0.0025 * (v_e ** 2)
            # Base thickness & lateral projection (flares gently backward away from skull!)
            dx_base = 0.0055 + 0.0050 * smoothstep((y_e + 0.012) / 0.028)
            dx_surf = dx_base + 0.0052 * ca * math.sqrt(max(0.02, 1.0 - v_e * v_e * 0.92))
            if ca > 0.0:
                # Crisp sculpted outer ear anatomy (helix roll, antihelix Y-fold, deep concha hollow, tragus & natural lobule)
                r_perim = math.hypot(sa * 0.92, v_e * 0.96)
                helix_rim = 0.0068 * gauss((r_perim - 0.84) / 0.12) * smoothstep((sa + 0.50) / 0.7) * smoothstep((v_e + 0.62) / 0.55)
                scapha_gr = -0.0035 * gauss((r_perim - 0.67) / 0.09) * smoothstep((sa + 0.25) / 0.5) * smoothstep((v_e + 0.45) / 0.5)
                antihelix = 0.0052 * gauss((r_perim - 0.50) / 0.11) * smoothstep((sa + 0.10) / 0.5) * smoothstep((0.58 - abs(v_e - 0.08)) / 0.42)
                concha = -0.0095 * gauss((sa + 0.20) / 0.28) * gauss((v_e + 0.04) / 0.30)
                tragus = 0.0048 * gauss((sa + 0.72) / 0.18) * gauss((v_e + 0.12) / 0.16)
                lobe = 0.0028 * gauss((sa + 0.10) / 0.42) * gauss((v_e + 0.78) / 0.22)
                dx_surf += (helix_rim + scapha_gr + antihelix + concha + tragus + lobe) * ca
            p_t = ear_tilt @ Vector((0.0, y_e, z_e))
            # Root front of ear smoothly into side of skull (x = 0.067)
            pt_w = Vector((side * (0.0665 + dx_surf + 0.18 * p_t.y), Y_OFF + 0.018 + p_t.y, 1.609 + p_t.z))
            row.append(tuple(pt_w))
        e_rows.append(row)
    pb_ears.grid(e_rows, m_skin, True, True)
ears_ob = pb_ears.build("双耳", smooth=True)

# 7. TRUE GEODESIC SWEPT-BACK WUXIA HAIR & POSTERIOR-CROWN TOPKNOT BUN (matching 01.jpg, 02.jpg, 02-side.jpg!)
#    Key fix: strands sweep BACKWARD AND UPWARD along the skull into the posterior-crown bun (NO vertical wire-bowl!)
pb_hair = PartBuilder()

BUN_ROT = Matrix.Rotation(math.radians(-24.0), 3, 'X')  # Tilted backward 24 deg like 02-side.jpg!
TOP_C   = Vector((0.0, Y_OFF + 0.044, 1.744))          # Gather root flush on crown (ZERO bare gap under bun!)
BUN_C   = Vector((0.0, Y_OFF + 0.056, 1.762))          # Posterior-crown topknot center

def hair_geodesic_pt(a_start, t, lift_mm=0.0):
    """Sweeps smoothly from hairline_z(a_start) at t=0 BACKWARD & UPWARD into TOP_C at t=1!
    On the temples & sides, azimuth pulls smoothly backward toward the posterior crown so hair
    genuinely flows BACK over the ears like real tied-back hair (02.jpg), NOT vertically down!"""
    zb = hairline_z(a_start)
    # Pull azimuth smoothly backward toward back-crown as t increases (strongest on front/sides!)
    sign_a = 1.0 if a_start >= 0 else -1.0
    aa = abs(a_start)
    # Strands from forehead/temples sweep gracefully backward toward the posterior crown
    pull = 0.32 * math.sin(aa) * (t ** 1.15)
    a_cur = sign_a * min(math.pi, aa + pull)
    c = math.cos(a_cur); s = math.sin(a_cur)

    # Height rises along skull contour toward posterior-crown gather point
    z_raw = zb + (TOP_C.z - zb) * (t ** 0.88)
    z = min(1.746, max(1.515, z_raw))
    r_sk, y_loc, d_sk = cross(z)

    # Natural hair volume: sleek & close on temples, soft natural fullness at crown & back
    thick = 0.0014 + 0.0055 * math.sin(math.pi * (t ** 0.70)) + lift_mm
    back_vol = 0.0065 * max(0.0, -c) * math.sin(math.pi * min(1.0, t * 1.05 + 0.12))
    rx_hull = r_sk + thick
    ry_hull = d_sk + thick + back_vol

    # Smooth gather into posterior bun base (radius ~0.034m centered at TOP_C)
    gather = smoothstep((t - 0.82) / 0.18)
    px_hull = rx_hull * s
    py_hull = (Y_OFF + y_loc) - ry_hull * c
    # Target point on bun collar ring (tilted by BUN_ROT)
    ring_local = BUN_ROT @ Vector((0.034 * math.sin(a_start), -0.034 * math.cos(a_start), 0.0))
    px_bun = TOP_C.x + ring_local.x
    py_bun = TOP_C.y + ring_local.y
    pz_bun = TOP_C.z + ring_local.z

    px = px_hull * (1.0 - gather) + px_bun * gather
    py = py_hull * (1.0 - gather) + py_bun * gather
    pz = z_raw   * (1.0 - gather) + pz_bun * gather

    # Safety clamp: never poke inside skull mesh
    r_cur, y_cur, d_cur = cross(min(1.746, max(1.510, pz)))
    dx_n = px / max(1e-5, r_cur + 0.0014)
    dy_n = (py - (Y_OFF + y_cur)) / max(1e-5, d_cur + 0.0014)
    rad_n = math.hypot(dx_n, dy_n)
    if rad_n < 1.0 and pz < 1.740:
        px /= max(1e-5, rad_n)
        py = (Y_OFF + y_cur) + (py - (Y_OFF + y_cur)) / max(1e-5, rad_n)
    return Vector((px, py, pz))

# Underlying smooth dark hair cap starting at t=0.075 (feathered hairline!)
pb_hair.grid([[hair_geodesic_pt(a, t, -0.0004) for a in seq(-math.pi, math.pi, 168)[:-1]]
              for t in seq(0.075, 0.995, 26)], m_hair1)

# 900 Ultra-Fine Swept-Back Geodesic Hair Strands (flowing BACKWARD over temples & ears into bun!)
for i in range(900):
    a = R(-math.pi, math.pi) if i < 660 else R(-1.25, 1.25)
    c_a = math.cos(a)
    swirl = R(-0.08, 0.08)
    root_t = R(-0.012, 0.048) if c_a > 0.10 else R(-0.006, 0.020)
    lift_r = R(0.0005, 0.0022)
    pts = []
    for k in range(14):
        t = max(0.0, root_t + (0.995 - root_t) * (k / 13.0))
        a_cur = a + swirl * math.sin(math.pi * t)
        skin_touch = -0.0012 * (1.0 - k / 3.0) if k < 3 else 0.0
        pts.append(hair_geodesic_pt(a_cur, t, lift_r * math.sin(math.pi * t) + skin_touch))
    r_st = R(0.00022, 0.00064)
    radii = [0.00004, r_st * 0.58] + [r_st] * 10 + [r_st * 0.55, 0.00008]
    pb_hair.tube(pts, radii, pick((m_hair1, m_hair1, m_hair2, m_hair3)), 5)

# Tilted Posterior-Crown Song Topknot Bun (280 silky coiled strands + leather wrap + walnut hairpin)
pb_hair.ell(BUN_C, 0.039, 0.038, 0.027, m_hair1, 36, 24, rot=BUN_ROT)
for i in range(280):
    a0 = (i / 280.0) * math.tau + R(-0.06, 0.06)
    hank = 0.0020 * math.sin(a0 * 5.0)
    twist = R(0.95, 1.32)
    rad_j = R(0.99, 1.04)
    ps = []
    for t in seq(-1.18, 1.22, 20):
        u = a0 + t * twist
        p_loc = Vector((
            (0.040 * rad_j + hank) * math.sin(u) * math.cos(t * 0.90),
            -(0.039 * rad_j + hank) * math.cos(u) * math.cos(t * 0.90),
            0.028 * rad_j * math.sin(t),
        ))
        ps.append(BUN_C + (BUN_ROT @ p_loc))
    r_b = R(0.00038, 0.00078)
    pb_hair.tube(ps, [0.00010] + [r_b] * 19 + [0.00010], pick((m_hair1, m_hair1, m_hair2, m_hair3)), 5)

# Snug dark cord wrap at tilted bun base
for dz_tie in (-0.002, 0.0005, 0.003):
    tie_ring = [TOP_C + (BUN_ROT @ Vector((0.036 * math.sin(t * math.tau / 40), -0.036 * math.cos(t * math.tau / 40), dz_tie)))
                for t in range(41)]
    pb_hair.tube(tie_ring, 0.0015, m_tie, 6)

# Slender Weathered Dark-Walnut Hairpin piercing cleanly through tilted bun
pb_hair.tube(
    [BUN_C + Vector((-0.092,  0.004, -0.004)),
     BUN_C + Vector((-0.076,  0.003, -0.003)),
     BUN_C + Vector((-0.054,  0.002, -0.002)),
     BUN_C + Vector(( 0.096, -0.006,  0.008))],
    [0.0032, 0.0038, 0.0029, 0.0009], m_wood, 12, steps=2
)

# Skin-Hugging Feathered Sideburns tucked RIGHT against the front of the ear (ZERO bare skin gap, ZERO barcode lines!)
for side in (-1, 1):
    for i in range(95):
        u_sb = R(0.0, 1.0)
        # Positioned tightly in front of the ear tragus (1.24..1.45 rad) tapering smoothly downward
        a_sb = side * (1.24 + u_sb * 0.21)
        z_top = hairline_z(a_sb) + 0.010
        z_bot = 1.592 + 0.018 * (1.0 - u_sb) ** 1.3 + R(-0.007, 0.005)
        P_sb = []
        for k in range(6):
            frac = k / 5.0
            zk = z_top * (1.0 - frac) + z_bot * frac
            r_k, y_k, d_k = cross(zk)
            ak = a_sb + side * (0.05 * frac + R(-0.01, 0.01))
            aa_k = abs(ak)
            # Match sculpted cheek/zygomatic arch radius + 1.1mm so sideburn tapers smoothly to a feathery point (NEVER clipped into a square!)
            r_sc = r_k + 0.0032 * gauss((aa_k - 1.15) / 0.32) * gauss((zk - 1.608) / 0.014) - 0.0024 * gauss((aa_k - 1.02) / 0.25) * gauss((zk - 1.642) / 0.018)
            xk = (r_sc + 0.0011) * math.sin(ak)
            yk = (Y_OFF + y_k) - (d_k + 0.0011) * math.cos(ak)
            P_sb.append(Vector((xk, yk, zk)))
        r_sb = R(0.00014, 0.00030)
        pb_hair.tube(P_sb, [r_sb * 0.7, r_sb, r_sb * 0.85, r_sb * 0.6, r_sb * 0.3, 0.00003], pick((m_hair1, m_hair3)), 4, steps=2)

    # Delicate airy wuxia temple & forehead wisps (soft curved flyaways like 01.jpg & 02.jpg)
    for j in range(26):
        a_w = side * R(0.42, 1.18)
        len_w = R(0.045, 0.095)
        out_w = R(0.002, 0.007)
        P_w = []
        p_root = hair_geodesic_pt(a_w, 0.08, 0.0008)
        for k in range(7):
            f = k / 6.0
            zk = p_root.z - len_w * (f ** 1.15)
            r_k, y_k, d_k = cross(max(1.515, zk))
            ak = a_w + side * (0.18 * f + 0.08 * math.sin(f * math.pi))
            xk = (r_k + 0.002 + out_w * math.sin(f * math.pi * 0.85)) * math.sin(ak)
            yk = (Y_OFF + y_k) - (d_k + 0.002 + out_w * math.sin(f * math.pi * 0.85)) * math.cos(ak)
            P_w.append(Vector((xk, yk, zk)))
        r_w = R(0.00014, 0.00028)
        pb_hair.tube(P_w, [r_w * 0.8, r_w, r_w * 0.9, r_w * 0.7, r_w * 0.5, r_w * 0.25, 0.00002], pick((m_hair2, m_hair3)), 4, steps=2)

# Soft Wispy Nape Baby-Hairs below back hairline (matches 02.jpg!)
for i in range(75):
    a_n = R(-math.pi, -1.75) if i % 2 == 0 else R(1.75, math.pi)
    p0 = hair_geodesic_pt(a_n, 0.05, 0.0003)
    len_n = R(0.012, 0.032)
    P_n = []
    for k in range(5):
        f = k / 4.0
        zk = p0.z - len_n * f
        r_k, y_k, d_k = cross(max(1.508, zk))
        splay = R(0.001, 0.005) * (f ** 1.4)
        xk = (r_k + 0.0015 + splay) * math.sin(a_n)
        yk = (Y_OFF + y_k) - (d_k + 0.0015 + splay) * math.cos(a_n)
        P_n.append(Vector((xk, yk, zk)))
    r_n = R(0.00014, 0.00026)
    pb_hair.tube(P_n, [r_n, r_n * 0.8, r_n * 0.55, r_n * 0.25, 0.00002], pick((m_hair1, m_hair3)), 4)

hair_ob = pb_hair.build("束发 · 细丝发髻与木簪", smooth=True)

import gc; gc.collect()
bpy.ops.wm.save_as_mainfile(filepath=V5_STAGE_HEAD, compress=False)
print("V5_HEAD_HAIR_OK:", len(head_ob.data.polygons), len(eyes_ob.data.polygons), len(hair_ob.data.polygons))
