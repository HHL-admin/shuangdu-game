"""V4 Stage 1: Replace Tripo H2.5's blobby helmet-hair & potato face with an anatomically sculpted
Song swordsman head, real 3D eyeballs/eyelids, symmetrical de-lit portrait skin, sculpted ears,
and 900+ ultra-fine swept-back wuxia hair strands & compact fine-strand topknot bun."""
import bpy, bmesh, math, os, random
import numpy as np
from bisect import bisect_right
from mathutils import Vector

random.seed(108)
R = random.uniform
pick = random.choice

OUT_DIR = r"E:\霜度-codex\outputs\Hero_H25"
V3_PBR_BLEND = os.path.join(OUT_DIR, "v3_stage2_pbr.blend")
V4_STAGE_BLEND = os.path.join(OUT_DIR, "v4_stage_head.blend")
REF_FACE = r"E:\霜度-doubao\shuangdu-game\song-wuxia-refs\04-young-swordsman-details\01.jpg"

bpy.ops.wm.open_mainfile(filepath=V3_PBR_BLEND)
scene = bpy.context.scene

body_ob = bpy.data.objects["沈砚 · 主体"]
# Remove old V3 spaghetti bun object
if "发髻 · 束发与木簪" in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects["发髻 · 束发与木簪"], do_unlink=True)

# 1. Surgically remove ALL old blobby H2.5 head/chin/hair vertices above the scarf collar!
#    Also keep the inner scarf collar tight (rx=0.052) so our flared neck seals 100% water-tight with ZERO gap!
bm = bmesh.new()
bm.from_mesh(body_ob.data)
bm.verts.ensure_lookup_table()

del_verts = []
for v in bm.verts:
    p = v.co
    if p.z > 1.540:
        del_verts.append(v)
    elif p.z > 1.494:
        # Strictly inside H2.5 neck/chin core (centered at x=0, y=-0.068), leaving 100% of scarf & V-collar intact!
        dx = p.x / 0.058
        dy = (p.y - (-0.066)) / 0.080
        if dx * dx + dy * dy < 1.0:
            del_verts.append(v)

bmesh.ops.delete(bm, geom=del_verts, context='VERTS')

# Drop any small disconnected leftover fragments (< 500 verts, e.g. old chin tip)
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
    bmesh.ops.delete(bm, geom=[v for comp in comps[1:] for v in comp if len(comp) < 500 and v.is_valid], context='VERTS')

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(body_ob.data)
bm.free()
body_ob.data.update()

# 2. Load & De-Light Doubao 01.jpg Portrait (removes the harsh one-sided dark nose/cheek shadow while keeping 100% of pores, brows, mustache, goatee!)
img_p = bpy.data.images.load(REF_FACE, check_existing=True)
pw, ph = img_p.size
pbuf = np.empty(pw * ph * 4, dtype=np.float32)
img_p.pixels.foreach_get(pbuf)
p_srgb = pbuf.reshape(ph, pw, 4)[:, :, :3].copy()  # row 0 = bottom
bpy.data.images.remove(img_p)

# Separable box/Gaussian blur helper in pure NumPy for intrinsic illumination de-lighting
def blur2d(arr, rad=36, passes=3):
    out = arr.copy()
    for _ in range(passes):
        # Horizontal cumulative-sum box blur
        pad_x = np.pad(out, ((0, 0), (rad, rad), (0, 0)), mode='edge')
        cs_x = np.cumsum(pad_x, axis=1)
        out = (cs_x[:, 2 * rad:, :] - cs_x[:, :-2 * rad, :]) / (2.0 * rad)
        # Vertical cumulative-sum box blur
        pad_y = np.pad(out, ((rad, rad), (0, 0), (0, 0)), mode='edge')
        cs_y = np.cumsum(pad_y, axis=0)
        out = (cs_y[2 * rad:, :, :] - cs_y[:-2 * rad, :, :]) / (2.0 * rad)
    return out

low_illum = blur2d(p_srgb, rad=34, passes=3)
low_sym = 0.5 * (low_illum + low_illum[:, ::-1, :])
# Equalize left/right directional shadow gently (strength 0.82) so nose/cheeks have clean balanced studio albedo!
ratio = (low_sym + 0.08) / (low_illum + 0.08)
ratio = 1.0 + 0.82 * (ratio - 1.0)
p_delit = np.clip(p_srgb * np.clip(ratio, 0.72, 1.42), 0.0, 1.0)

def sample_portrait(u, v):
    """u in [0,1] left->right, v in [0,1] bottom->top."""
    x = np.clip(u, 0.0, 1.0) * (pw - 1)
    y = np.clip(v, 0.0, 1.0) * (ph - 1)
    x0 = int(x); y0 = int(y)
    x1 = min(x0 + 1, pw - 1); y1 = min(y0 + 1, ph - 1)
    fx = x - x0; fy = y - y0
    return ((p_delit[y0, x0] * (1 - fx) + p_delit[y0, x1] * fx) * (1 - fy) +
            (p_delit[y1, x0] * (1 - fx) + p_delit[y1, x1] * fx) * fy)

# Calibrate base warm skin linear RGB directly from de-lit cheeks!
cheek_pts = [sample_portrait(u, v) for u, v in ((0.38, 0.50), (0.41, 0.53), (0.59, 0.50), (0.62, 0.53))]
base_skin_srgb = np.mean(cheek_pts, axis=0) * np.array([1.01, 0.99, 0.97], dtype=np.float32)
base_skin_lin = tuple(float(c) ** 2.2 for c in np.clip(base_skin_srgb, 0.0, 1.0)) + (1.0,)

def hex_lin(h):
    return tuple((int(h[i:i+2], 16) / 255.0) ** 2.2 for i in (0, 2, 4)) + (1.0,)

def make_mat(name, col_lin, rough=0.58, metal=0.0, sss=0.0, coat=0.0, bump_s=0.0, bump_str=0.0, bump_d=0.0002, vcol_name=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = col_lin
    nt = m.node_tree; nt.nodes.clear(); link = nt.links.new
    out_n = nt.nodes.new("ShaderNodeOutputMaterial"); out_n.location = (520, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled"); bsdf.location = (200, 0)
    bsdf.inputs["Base Color"].default_value = col_lin
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if sss > 0:
        bsdf.inputs["Subsurface Weight"].default_value = sss
        bsdf.inputs["Subsurface Scale"].default_value = 0.0022
        bsdf.inputs["Specular IOR Level"].default_value = 0.28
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

m_face   = make_mat("沈砚 · 精雕面容", base_skin_lin, rough=0.56, sss=0.12, bump_s=1300, bump_str=0.20, bump_d=0.00013, vcol_name="SkinTone")
m_skin   = make_mat("沈砚 · 耳颈肤色", base_skin_lin, rough=0.58, sss=0.12, bump_s=1200, bump_str=0.18, bump_d=0.00013)
m_ear_in = make_mat("耳甲暗部", tuple(c * 0.72 for c in base_skin_lin[:3]) + (1.0,), rough=0.62, sss=0.10)
m_lid    = make_mat("眼睑缘", tuple(c * 0.80 for c in base_skin_lin[:3]) + (1.0,), rough=0.52, sss=0.08)
m_tear   = make_mat("泪阜", hex_lin("8A4E43"), rough=0.28, coat=0.6)
m_line   = make_mat("唇缝鼻孔", hex_lin("3A1D1A"), rough=0.78)
m_sclera = make_mat("巩膜", hex_lin("C9BFB5"), rough=0.14, sss=0.06, coat=1.0)
m_limbus = make_mat("虹膜暗缘", hex_lin("19110E"), rough=0.10, coat=1.0)
m_iris   = make_mat("深褐虹膜", hex_lin("382115"), rough=0.10, coat=1.0)
m_pupil  = make_mat("瞳孔", hex_lin("060505"), rough=0.04, coat=1.0)
m_hair1  = make_mat("乌发主色", hex_lin("111012"), rough=0.50, bump_s=750, bump_str=0.18, bump_d=0.0003)
m_hair2  = make_mat("青丝柔光", hex_lin("1B1819"), rough=0.48)
m_hair3  = make_mat("细碎发梢", hex_lin("151417"), rough=0.52)
m_beard  = make_mat("短须剑眉", hex_lin("1E1919"), rough=0.76)
m_tie    = make_mat("束发乌皮", hex_lin("261713"), rough=0.48)
m_wood   = make_mat("深褐木簪", hex_lin("633C20"), rough=0.44, bump_s=300, bump_str=0.20, bump_d=0.0003)

# 3. Geometry builders (centered cleanly on H2.5 head axis Y_OFFSET = -0.044 so head sits naturally over neck & scarf!)
Y_OFF = -0.044  # Shifts head forward by 4.4cm relative to origin to align 100% with H2.5 body posture!

def clamp(t): return 0.0 if t < 0.0 else (1.0 if t > 1.0 else t)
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
    def tube(self, ps, r, m, N=7, steps=1, aspect=1.0, ref=None):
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
    def ell(self, c, w, d, h, m, n=24, k=14):
        cx, cy, cz = c
        self.grid([[(cx + w * math.cos(a) * math.sin(i * math.tau / n),
                     cy - d * math.cos(a) * math.cos(i * math.tau / n),
                     cz + h * math.sin(a)) for i in range(n)] for a in seq(-1.568, 1.568, k)], m, True, True)
    def build(self, name, smooth=True):
        return new_part(name, self.vs, self.fs, self.mats, self.mi, smooth=smooth)

# 4. Anatomically Refined Lean East-Asian Swordsman Craniofacial Sculpt!
#    Fixes Codex's boxy jaw (`+.014*u*u*c` REMOVED -> natural tapered lean jawline + stronger brow & cheekbones!)
#    (z, half_width_r, y_center_local, front_back_depth_d)
profile = [
    (1.505, 0.014, -0.068, 0.012),
    (1.513, 0.026, -0.048, 0.038),  # firm defined chin tip (not jutting muzzle!)
    (1.528, 0.042, -0.027, 0.059),  # lean lower jaw
    (1.546, 0.052, -0.011, 0.073),  # mouth / lower cheek (tapered, NOT boxy!)
    (1.564, 0.058, -0.002, 0.081),  # mid cheek
    (1.585, 0.063,  0.004, 0.087),  # sub-malar / nasal base
    (1.607, 0.069,  0.009, 0.093),  # prominent East-Asian cheekbones (zygomatic arch)
    (1.628, 0.071,  0.010, 0.096),  # eye / temple plane
    (1.648, 0.070,  0.009, 0.099),  # strong heroic brow / forehead projection!
    (1.678, 0.069,  0.009, 0.096),  # upper forehead
    (1.706, 0.060,  0.012, 0.084),  # crown
    (1.732, 0.041,  0.016, 0.060),
    (1.750, 0.005,  0.018, 0.006),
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
    # Crisp straight nasal bridge, defined tip, alar wings & nostril recess
    nose = (0.0165 * g(0.0, 1.603, 0.0092, 0.028) +
            0.0170 * g(0.0, 1.584, 0.0090, 0.0102) +
            0.0105 * g(0.0108, 1.581, 0.0052, 0.0060) -
            0.0048 * g(0.0075, 1.577, 0.0028, 0.0023))
    # Defined philtrum, upper/lower lips, vermilion cleft, and mentolabial chin crease
    mouth = (0.0016 * g(0.0032, 1.568, 0.0024, 0.0065) -
             0.0012 * g(0.0, 1.568, 0.0022, 0.0060) +
             0.0050 * g(0.0035, 1.559, 0.0155, 0.0038) +
             0.0044 * g(0.0, 1.552, 0.0150, 0.0033) -
             0.0025 * g(0.0, 1.5558, 0.0175, 0.0012) -
             0.0035 * g(0.0, 1.542, 0.0170, 0.0042) +
             0.0032 * g(0.0, 1.522, 0.0160, 0.0080))
    # Strong heroic brow ridge, recessed orbit, cheekbone highlight, lean buccal hollow!
    structure = (0.0072 * g(0.027, 1.644, 0.024, 0.0075) -
                 0.0062 * g(0.030, 1.628, 0.020, 0.0082) -
                 0.0030 * g(0.017, 1.627, 0.0042, 0.0042) +
                 0.0055 * g(0.039, 1.606, 0.022, 0.015) -
                 0.0058 * g(0.043, 1.566, 0.014, 0.020))
    return nose + mouth + structure

EC = 0.0305
EZ = 1.6285
EY = -0.0680 + Y_OFF
ER = 0.0148

def lid_curve(x):
    u = (abs(x) - EC) / 0.0126
    k = max(0.0, 1.0 - u * u) ** 0.78
    # Calm, focused East-Asian wuxia almond gaze (sleeker palpebral opening -> zero wide-eyed stare!)
    return EZ + 0.0016 * u - 0.0025 * k, EZ + 0.0016 * u + 0.0035 * k, u

def face_y(x, z):
    r, y_loc, d = cross(z)
    y = y_loc + Y_OFF
    u = min(0.9999, abs(x) / max(1e-5, r))
    c = math.sqrt(1.0 - u * u)
    y -= d * c + c * sculpt_relief(x, z) + 0.0028 * u * u * c
    lo, hi, k = lid_curve(x)
    if abs(k) < 1.80 and abs(z - EZ) < 0.024:
        q = ER * ER - (abs(x) - EC) ** 2 - (z - EZ) ** 2
        if q > -0.00045:
            # Wide smooth cubic feather (0.00055) so skin ALWAYS wraps outside eyeball sphere with ZERO outer ring dent!
            t_s = clamp((q + 0.00045) / 0.00055)
            soft_q = t_s * t_s * (3.0 - 2.0 * t_s)
            rim = EY - math.sqrt(max(q, 0.0))
            h = max(lo - z, z - hi, 0.0)
            shell = EY - math.sqrt(max(0.0, q + 0.000022))
            y -= max(0.0, y - shell) * soft_q
            mix = gauss(h / 0.0031) * clamp((1.08 - abs(k)) * 10.0)
            y = y * (1.0 - mix) + mix * (rim - 0.00045 - 0.0011 * math.sin(min(1.0, h / 0.0036) * math.pi))
    return y

angles = seq(-math.pi, -1.26, 36)[:-1] + seq(-1.26, 1.26, 240)[:-1] + seq(1.26, math.pi, 36)[:-1]
z_samples = seq(1.505, 1.564, 68)[:-1] + seq(1.564, 1.656, 128)[:-1] + seq(1.656, 1.750, 60)

rows = []; colors = []; holes = []
for z in z_samples:
    r, y_loc, d = cross(z)
    y_c = y_loc + Y_OFF
    row = []
    for a in angles:
        x = r * math.sin(a); c = math.cos(a)
        yy = face_y(x, z) if c > 0 else y_c - d * c - 0.015 * gauss((z - 1.555) / 0.024) * c * c
        jaw = clamp((1.572 - z) / 0.065); jaw = jaw * jaw * (3 - 2 * jaw)
        side = clamp((0.90 - c) / 0.91); side = side * side * (3 - 2 * side)
        t = jaw * side
        # Flow smoothly into neck cylinder centered at (0, -0.032) inside H2.5 scarf collar
        nx_t = 0.051 * math.sin(a)
        ny_t = (-0.028 + 0.014) - 0.054 * c
        row.append((x * (1 - t) + nx_t * t, yy * (1 - t) + ny_t * t, z))
        lo, hi, k = lid_curve(x)
        holes.append(c > 0 and lo < z < hi)

        # Sample de-lit portrait aligned to sculpted eyes (EZ=1.6285) & nose (1.584) & mouth (1.556)
        u_p = 0.500 + x / 0.378
        v_p = 0.618 + (z - EZ) / 0.388
        src_srgb = sample_portrait(u_p, v_p)
        src_lin = [float(val) ** 2.2 for val in src_srgb]

        # Smooth feather into base_skin_lin on outer cheeks, temples, chin underside & upper forehead (below hairline!)
        b_ang = clamp((c - 0.30) / 0.44)
        b_bot = clamp((z - 1.512) / 0.018)
        b_top = clamp((1.668 - z) / 0.016)  # fade cleanly into warm forehead skin BEFORE photo's top hair!
        b_edg = clamp((r - abs(x)) / 0.016)
        blend = b_ang * b_bot * b_top * b_edg
        # Exclude eye aperture interior from photo sclera/pupil
        blend *= 1.0 - 0.94 * gauss(k / 1.18) * gauss((z - EZ) / 0.0054)
        blend = blend * blend * (3.0 - 2.0 * blend)

        # Darken scalp under hair to pure ink-black (0.04) so zero scalp skin ever shows between fine strands!
        hl_z = hairline_z_approx = (1.686 if abs(a) < 1.15 else (1.638 if abs(a) < 1.75 else 1.512))
        scalp_dark = 1.0 - 0.965 * clamp((z - (hl_z + 0.004)) / 0.007)
        root_sh = (1.0 - 0.14 * clamp((z - 1.672) / 0.018) * clamp(c)) * scalp_dark
        c_final = [((1.0 - blend) * base_c + blend * (0.90 * s_c + 0.10 * base_c)) * root_sh
                   for s_c, base_c in zip(src_lin, base_skin_lin[:3])]
        colors.append((*c_final, 1.0))
    rows.append(row)

# Extend throat down to z=1.435 with wide base flare (0.088m) so it seals 100% water-tight inside H2.5 scarf collar!
throat = []
# Natural slender neck column tucked cleanly BEHIND the H2.5 inner V-collar & scarf knot (no flat skin bib!)
throat = []
throat_prof = [
    (1.445, 0.056, 0.055, -0.026, 0.0),
    (1.470, 0.054, 0.054, -0.022, 0.0),
    (1.488, 0.052, 0.054, -0.018, 0.18),
    (1.498, 0.051, 0.054, -0.015, 0.68),
    (1.505, 0.051, 0.054, -0.014, 1.0),
]
for z_t, w_t, d_t, cy_t, mix_t in catmull_smooth(throat_prof, 5):
    throat.append([Vector((w_t * math.sin(a), cy_t - d_t * math.cos(a), z_t)).lerp(Vector((p[0], p[1], z_t)), mix_t)
                   for a, p in zip(angles, rows[0])])

n_ang = len(angles)
all_rows = throat[:-1] + rows
all_holes = [False] * ((len(throat) - 1) * n_ang) + holes
# Slightly shade lower throat inside scarf collar for natural contact shadow
throat_cols = []
for idx_r in range(len(throat) - 1):
    sh = 0.72 + 0.28 * (idx_r / max(1, len(throat) - 2))
    throat_cols.extend([(base_skin_lin[0]*sh, base_skin_lin[1]*sh, base_skin_lin[2]*sh, 1.0)] * n_ang)
all_colors = throat_cols + colors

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

# 5. Real 3D Glossy Eyeballs + Crisp Almond Eyelids + Lashes + Tear Caruncles + Lip/Nostril Accents
pb_eyes = PartBuilder()
for side in (-1, 1):
    xc = side * EC
    pb_eyes.ell((xc, EY, EZ), ER, ER, ER, m_sclera, 48, 30)
    for rad, off, ma in ((0.0067, 0.00010, m_limbus), (0.0060, 0.00016, m_iris), (0.0027, 0.00023, m_pupil)):
        pb_eyes.grid([[(xc + rr * math.cos(a), EY - math.sqrt(ER*ER - rr*rr) - off, EZ + 0.00045 + rr * math.sin(a))
                       for a in seq(0, math.tau, 40)[:-1]] for rr in seq(rad, 0.00002, 8)], ma, True, False, False)
    # Upper & lower eyelid rims + subtle upper dark lash line
    for up in (0, 1):
        ps = []
        for x_l in seq(EC - 0.0126, EC + 0.0126, 44):
            z_l = lid_curve(x_l)[up]
            ps.append((side * x_l, face_y(x_l, z_l) - 0.00016, z_l))
        pb_eyes.tube(ps, [0.00055 + math.sin(math.pi * j / 44) * (0.00038 if up else 0.00020) for j in range(45)], m_lid, 8)
        if up:
            pb_eyes.tube([Vector(q) + Vector((0, -0.00068, -0.00028)) for q in ps], 0.00026, m_beard, 6)
    # Inner tear caruncle
    x_tc = EC - 0.0118; z_tc = lid_curve(x_tc)[0]
    pb_eyes.ell((side * x_tc, face_y(x_tc, z_tc) - 0.00045, z_tc), 0.0014, 0.0008, 0.0009, m_tear, 12, 8)
    # Subtle nostril crease
    n_pts = [(side * (0.0084 + 0.0038 * t), face_y(0.0084 + 0.0038 * t, 1.5775 + 0.0010 * math.cos(t * math.pi / 2)) - 0.00025,
              1.5775 + 0.0010 * math.cos(t * math.pi / 2) + 0.0003 * t) for t in seq(-1, 1, 12)]
    pb_eyes.tube(n_pts, [0.00014 + 0.00058 * math.sin(math.pi * j / 12) for j in range(13)], m_line, 6)

# Subtle lip closure crease
lip_pts = [(x_m, face_y(x_m, 1.5558 + 0.00075 * math.sin(math.pi * abs(x_m) / 0.018)) - 0.00012,
            1.5558 + 0.00075 * math.sin(math.pi * abs(x_m) / 0.018)) for x_m in seq(-0.018, 0.018, 44)]
pb_eyes.tube(lip_pts, [0.00015 + 0.00030 * math.sin(math.pi * j / 44) for j in range(45)], m_line, 6)
eyes_ob = pb_eyes.build("眼球与眼睑细节", smooth=True)

# 6. Fine 3D Sword-Brows (剑眉), Mustache & Short Goatee Micro-Hairs (gives crisp 3D depth from side & 3/4 angles!)
pb_facial = PartBuilder()
for side in (-1, 1):
    # Heroic sword-brows (剑眉: sweeping subtly upward & outward along sculpted brow ridge!)
    for i in range(190):
        t = R(0.0, 1.0)
        x_b = side * (0.011 + t * 0.044)
        z_b = 1.641 + 0.0055 * math.sin(t * 2.15) + 0.0022 * t + R(-0.0022, 0.0022)
        p0 = Vector((x_b, face_y(abs(x_b), z_b) - 0.00015, z_b))
        p1 = p0 + Vector((side * 0.0042, -0.0005, 0.0018 - 0.0028 * t))
        p1.y = face_y(abs(p1.x), p1.z) - 0.00055
        pb_facial.tube([p0, p1], [0.00026, 0.00004], pick((m_beard, m_hair1, m_hair3)), 4)

# Fine mustache & short chin goatee hairs matching 01.jpg & 02.jpg
for i in range(1150):
    if i < 460:  # Mustache above upper lip
        x_f = R(-0.024, 0.024)
        if abs(x_f) < 0.0018 and R(0, 1) < 0.5: continue
        z_f = 1.566 - 0.0062 * (abs(x_f) / 0.024) ** 1.15 + R(-0.0020, 0.0025)
        hlen = R(0.0014, 0.0036)
    else:        # Chin goatee
        x_f = R(-0.024, 0.024)
        if R(0, 1) > (1.0 - abs(x_f) / 0.030): continue
        z_f = 1.519 + 0.0055 * (x_f / 0.024) ** 2 + R(-0.0038, 0.0055)
        hlen = R(0.0020, 0.0058)
    if abs(x_f) > cross(z_f)[0] * 0.88: continue
    q0 = Vector((x_f, face_y(abs(x_f), z_f), z_f))
    q1 = q0 + Vector((x_f * 0.055, -0.0008, -hlen))
    pb_facial.tube([q0, q1], [R(0.00008, 0.00016), 0.00003], pick((m_beard, m_hair1, m_hair3)), 4)
facial_ob = pb_facial.build("剑眉与短须", smooth=True)

# 7. Clean Anatomically Proportioned 3D Ears (helix, antihelix, concha, tragus, lobule — hugging head naturally!)
pb_ears = PartBuilder()
for side in (-1, 1):
    def earpt(dx, y_e, z_e):
        return Vector((side * (0.0635 + dx + 0.19 * y_e), Y_OFF + y_e + 0.003, 1.608 + z_e))
    pb_ears.ell(earpt(0.001, 0, 0), 0.0085, 0.0135, 0.024, m_skin, 24, 16)
    pb_ears.ell(earpt(0.0082, -0.001, 0.001), 0.0013, 0.0058, 0.0098, m_ear_in, 18, 12)
    helix = [(0.0082, -0.006, 0.005), (0.0085, -0.0105, 0.014), (0.0085, -0.005, 0.0225),
             (0.0085, 0.0068, 0.0235), (0.0085, 0.0125, 0.0155), (0.0082, 0.0115, 0.002),
             (0.0075, 0.0058, -0.0135), (0.0058, 0.0, -0.0205), (0.0055, -0.0058, -0.0135)]
    pb_ears.tube([earpt(*q) for q in helix], [0.0016, 0.0023, 0.0026, 0.0028, 0.0026, 0.0022, 0.0020, 0.0025, 0.0019], m_skin, 9, 4)
    pb_ears.tube([earpt(0.0092, y_a, z_a) for y_a, z_a in ((-0.002, -0.011), (0.0048, -0.003), (0.0048, 0.006), (0.001, 0.0115), (-0.0045, 0.0145))], 0.0016, m_skin, 8, 4)
    pb_ears.ell(earpt(0.0092, -0.0078, -0.002), 0.0024, 0.0028, 0.0048, m_skin, 14, 10)
    pb_ears.ell(earpt(0.0055, 0.0, -0.0175), 0.0038, 0.0058, 0.0055, m_skin, 14, 10)
ears_ob = pb_ears.build("双耳", smooth=True)

# 8. TRUE SWEPT-BACK SONG WUXIA HAIR (露额后梳束发 — ZERO bowl-cut fringe, ZERO bare patch behind ear, silky coherent bun!)
#    Follows exact skull cross(z) contour below crown so hair wraps continuously around & behind the ears down to the nape!
pb_hair = PartBuilder()

def hairline_z(a):
    """Natural male East-Asian swept-back M/arch hairline:
    - Front forehead (a=0): open forehead at z=1.685, subtle frontal corners rising to 1.692 at |a|~0.48
    - Temples / sideburn root (|a|~1.15): curves smoothly down in front of ear
    - Above & behind ear (|a|~1.52): arches cleanly around ear top at z=1.636, then drops immediately behind ear (|a|>1.82) to nape z=1.508!
    """
    aa = abs(a)
    if aa < 1.18:
        # Open forehead + subtle M-arch corners, curving gently down temples
        u = aa / 1.18
        return 1.684 + 0.008 * math.sin(u * math.pi * 1.15) - 0.046 * (u ** 2.4)
    elif aa < 1.82:
        # Arch cleanly over the ear (peak ~1.638 at aa=1.48) and drop behind ear!
        u = (aa - 1.18) / (1.82 - 1.18)
        return 1.638 - 0.125 * (u ** 2.2) + 0.006 * math.sin(u * math.pi)
    else:
        # Back of head & nape: full hair coverage all the way down into scarf collar (z=1.508)!
        return 1.508 + 0.005 * math.cos((aa - 1.82) / (math.pi - 1.82) * math.pi)

TOP_C = Vector((0.0, Y_OFF + 0.028, 1.748))  # Crown gather point right under topknot bun

def hair_surface_pt(a, t, lift_mm=0.0):
    """Continuous skull-hugging hair surface from hairline_z(a) (t=0) swept UP & BACK into TOP_C (t=1)!
    Strictly clamped >= skull radius + 1.5mm at EVERY height so ZERO crown scalp can ever poke through!"""
    zb = hairline_z(a)
    c = math.cos(a); s = math.sin(a)
    z = zb + (TOP_C.z - zb) * (t ** 0.90)
    r_sk, y_loc, d_sk = cross(min(1.748, max(1.506, z)))
    thick = 0.0015 + 0.0065 * math.sin(math.pi * (t ** 0.72)) + lift_mm
    back_vol = 0.0085 * max(0.0, -c) * math.sin(math.pi * min(1.0, t * 1.10 + 0.10))
    rx_hull = r_sk + thick
    ry_hull = d_sk + thick + back_vol
    gather = clamp((t - 0.88) / 0.12)
    gather = gather * gather * (3.0 - 2.0 * gather)
    rx = max(r_sk + 0.0016, rx_hull * (1.0 - gather) + 0.036 * gather)
    ry = max(d_sk + 0.0016, ry_hull * (1.0 - gather) + 0.038 * gather)
    yc = (Y_OFF + y_loc) * (1.0 - gather) + TOP_C.y * gather
    return Vector((rx * s, yc - ry * c, z))

# Underlying continuous dark hair cap starts further back (t=0.085) so front hairline is 100% soft feathered strands (zero black tape rim!)
pb_hair.grid([[hair_surface_pt(a, t, -0.0005) for a in seq(-math.pi, math.pi, 168)[:-1]]
              for t in seq(0.085, 0.995, 26)], m_hair1)

# 820 Ultra-Fine Swept-Back Hair Strands + Staggered Feathered Front Baby-Hairs!
for i in range(820):
    a = R(-math.pi, math.pi) if i < 620 else R(-1.18, 1.18)  # extra density along front hairline!
    c_a = math.cos(a)
    swirl = R(-0.10, 0.12)
    root_t = R(-0.015, 0.055) if c_a > 0.15 else R(-0.006, 0.018)
    lift_r = R(0.0004, 0.0019)
    pts = []
    for k in range(13):
        t = max(0.0, root_t + (0.99 - root_t) * (k / 12.0))
        a_cur = a + swirl * math.sin(math.pi * t)
        skin_touch = -0.0014 * (1.0 - k / 3.0) if k < 3 else 0.0
        pts.append(hair_surface_pt(a_cur, t, lift_r * math.sin(math.pi * t) + skin_touch))
    r_st = R(0.00024, 0.00068)
    radii = [0.00004, r_st * 0.60] + [r_st] * 9 + [r_st * 0.6, 0.00008]
    pb_hair.tube(pts, radii, pick((m_hair1, m_hair1, m_hair2, m_hair3)), 5)

# Silky Coherent Clockwise-Coiled Song Topknot Bun (260 fine parallel-twisted strands — NO tangled yarn-ball look!)
BUN_C = Vector((0.0, Y_OFF + 0.033, 1.771))
pb_hair.ell(BUN_C, 0.038, 0.040, 0.031, m_hair1, 36, 24)
for i in range(260):
    a0 = (i / 260.0) * math.tau + R(-0.06, 0.06)
    # Coherent clockwise twist (+0.95..+1.30) grouped into 6 subtle hank waves like real twisted long hair (03.jpg)!
    hank = 0.0018 * math.sin(a0 * 6.0)
    twist = R(0.95, 1.28)
    rad_j = R(0.99, 1.03)
    ps = []
    for t in seq(-1.18, 1.22, 20):
        u = a0 + t * twist
        ps.append((
            BUN_C.x + (0.039 * rad_j + hank) * math.sin(u) * math.cos(t * 0.92),
            BUN_C.y - (0.041 * rad_j + hank) * math.cos(u) * math.cos(t * 0.92),
            BUN_C.z + 0.032 * rad_j * math.sin(t),
        ))
    r_b = R(0.00040, 0.00082)
    pb_hair.tube(ps, [0.00010] + [r_b] * 19 + [0.00010], pick((m_hair1, m_hair1, m_hair2, m_hair3)), 5)

# Snug dark cord/leather wrap at bun base
for z_tie in (1.744, 1.7465, 1.749):
    tie_ring = [Vector((0.037 * math.sin(t * math.tau / 40), BUN_C.y - 0.002 - 0.039 * math.cos(t * math.tau / 40), z_tie))
                for t in range(41)]
    pb_hair.tube(tie_ring, 0.0016, m_tie, 6)

# Slender Weathered Dark-Walnut Wooden Hairpin (深褐核桃木簪)
pb_hair.tube(
    [(-0.090, BUN_C.y + 0.003, 1.765), (-0.076, BUN_C.y + 0.002, 1.766),
     (-0.056, BUN_C.y + 0.001, 1.767), ( 0.094, BUN_C.y - 0.007, 1.779)],
    [0.0034, 0.0040, 0.0031, 0.0010], m_wood, 12, steps=2
)

# Natural Sideburns & Soft Wispy Flyaway Strands (sweeping BACK & DOWN lightly along temples/ears, matching 01.jpg & 02.jpg!)
for side in (-1, 1):
    # Neat sideburns right in front of the ear tragus
    for i in range(45):
        jit = R(-0.0035, 0.0045)
        P_sb = [
            hair_surface_pt(side * (1.12 + jit * 8.0), 0.10, 0.0003),
            hair_surface_pt(side * (1.18 + jit * 8.0), 0.02, 0.0002),
            Vector((side * (0.064 + jit * 0.4), Y_OFF - 0.026 + jit, 1.622)),
            Vector((side * (0.0645 + jit * 0.4), Y_OFF - 0.018 + jit, 1.595)),
            Vector((side * (0.063 + jit * 0.4), Y_OFF - 0.014 + jit, 1.572 + R(-0.014, 0.010))),
        ]
        pb_hair.tube(P_sb, [0.00055, 0.00052, 0.00042, 0.00025, 0.00004], pick((m_hair1, m_hair3)), 5, steps=3)
    # Delicate airy wuxia temple wisps (thin, subtle, sweeping back past cheekbone — NEVER heavy curtains!)
    for j in range(18):
        q = R(0.0, 0.009); off = R(-0.003, 0.003)
        P_w = [
            hair_surface_pt(side * (0.85 + j * 0.02), 0.08, 0.0006),
            Vector((side * (0.060 + off), Y_OFF - 0.052, 1.660 - q * 0.5)),
            Vector((side * (0.067 + q * 0.3), Y_OFF - 0.036 - q * 0.4, 1.628 - q)),
            Vector((side * (0.068 + off), Y_OFF - 0.024 - q * 0.5, 1.592 - R(0.0, 0.025))),
        ]
        pb_hair.tube(P_w, [0.00022, 0.00026, 0.00018, 0.00002], pick((m_hair2, m_hair3)), 5, steps=4)

hair_ob = pb_hair.build("束发 · 细丝发髻与木簪", smooth=True)

bpy.ops.wm.save_as_mainfile(filepath=V4_STAGE_BLEND, compress=True)
print("V4_HEAD_HAIR_OK:", len(head_ob.data.polygons), len(hair_ob.data.polygons))
