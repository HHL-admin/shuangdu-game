"""V3 Stage 2: OCCLUSION-AWARE (BVHTree Raycast) 2048x2048 Multi-View Projection + Clean De-Lit Face +
Zero Sawtooth Edges + Zero Ghost Hands + Cycles AgX Procedural Micro-Bump & Roughness PBR."""
import bpy, bmesh, os, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT_DIR = r"E:\霜度-codex\outputs\Hero_H25"
STAGE1_BLEND = os.path.join(OUT_DIR, "v3_stage1_mesh.blend")
STAGE2_BLEND = os.path.join(OUT_DIR, "v3_stage2_pbr.blend")

REF_FRONT = r"E:\霜度-codex\outputs\Hero\Tripo\inputs\01-front.png"
REF_SIDE  = r"E:\霜度-codex\outputs\Hero\Tripo\inputs\02-side.png"
REF_BACK  = r"E:\霜度-codex\outputs\Hero\Tripo\inputs\03-back.png"
REF_FACE  = r"E:\霜度-doubao\shuangdu-game\song-wuxia-refs\04-young-swordsman-details\01.jpg"

TEX_SIZE = 2048

bpy.ops.wm.open_mainfile(filepath=STAGE1_BLEND)
scene = bpy.context.scene
body_ob = bpy.data.objects["沈砚 · 主体"]
me = body_ob.data
me.calc_loop_triangles()

# Build BVH of body mesh for EXACT raycast visibility (eliminates ghost hands, sword shadows, hair-on-cheek!)
bm_bvh = bmesh.new()
bm_bvh.from_mesh(me)
bvh = BVHTree.FromBMesh(bm_bvh)
bm_bvh.free()

def load_img_np(path):
    img = bpy.data.images.load(path, check_existing=True)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape(h, w, 4)[:, :, :3].copy()
    bpy.data.images.remove(img)
    return arr

def compute_fg_mask(rgb, bg_thresh=0.77, sat_thresh=0.085, erode_px=5):
    h, w, _ = rgb.shape
    lum = rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    is_bg = (lum > bg_thresh) & (sat < sat_thresh)
    bg = np.zeros((h, w), dtype=bool)
    bg[0, :] = is_bg[0, :]; bg[-1, :] = is_bg[-1, :]
    bg[:, 0] = is_bg[:, 0]; bg[:, -1] = is_bg[:, -1]
    for _ in range(35):
        prev = bg.copy()
        for x in range(1, w): bg[:, x] |= bg[:, x - 1] & is_bg[:, x]
        for x in range(w - 2, -1, -1): bg[:, x] |= bg[:, x + 1] & is_bg[:, x]
        for y in range(1, h): bg[y, :] |= bg[y - 1, :] & is_bg[y, :]
        for y in range(h - 2, -1, -1): bg[y, :] |= bg[y + 1, :] & is_bg[y, :]
        if np.array_equal(bg, prev): break
    fg = ~bg
    for _ in range(erode_px):
        er = fg.copy()
        er[1:, :] &= fg[:-1, :]; er[:-1, :] &= fg[1:, :]
        er[:, 1:] &= fg[:, :-1]; er[:, :-1] &= fg[:, 1:]
        fg = er
    ys, xs = np.where(fg)
    return fg.astype(np.float32), (int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()))

print("Loading reference images & tight foreground masks...")
im_f = load_img_np(REF_FRONT); fg_f, bb_f = compute_fg_mask(im_f, 0.77, 0.085, erode_px=5)
im_s = load_img_np(REF_SIDE);  fg_s, bb_s = compute_fg_mask(im_s, 0.77, 0.085, erode_px=5)
im_b = load_img_np(REF_BACK);  fg_b, bb_b = compute_fg_mask(im_b, 0.77, 0.085, erode_px=5)
im_ff = load_img_np(REF_FACE)

def sample_rgb_and_fg(img, fg, bb, u_norm, v_norm):
    h, w, _ = img.shape
    x0, x1, y0, y1 = bb
    in_b = (u_norm >= 0.0) & (u_norm <= 1.0) & (v_norm >= 0.0) & (v_norm <= 1.0)
    x = np.clip(x0 + np.clip(u_norm, 0.0, 1.0) * (x1 - x0), 0, w - 1)
    y = np.clip(y0 + np.clip(v_norm, 0.0, 1.0) * (y1 - y0), 0, h - 1)
    x0i = np.floor(x).astype(np.int32); x1i = np.minimum(x0i + 1, w - 1)
    y0i = np.floor(y).astype(np.int32); y1i = np.minimum(y0i + 1, h - 1)
    fx = x - x0i; fy = y - y0i
    c = ((img[y0i, x0i] * (1 - fx)[:, None] + img[y0i, x1i] * fx[:, None]) * (1 - fy)[:, None] +
         (img[y1i, x0i] * (1 - fx)[:, None] + img[y1i, x1i] * fx[:, None]) * fy[:, None])
    m = ((fg[y0i, x0i] * (1 - fx) + fg[y0i, x1i] * fx) * (1 - fy) +
         (fg[y1i, x0i] * (1 - fx) + fg[y1i, x1i] * fx) * fy)
    return c, np.where(in_b, m, 0.0)

def sample_bilinear(img, u, v):
    h, w, _ = img.shape
    x = np.clip(u, 0.0, 1.0) * (w - 1)
    y = np.clip(v, 0.0, 1.0) * (h - 1)
    x0 = np.floor(x).astype(np.int32); x1 = np.minimum(x0 + 1, w - 1)
    y0 = np.floor(y).astype(np.int32); y1 = np.minimum(y0 + 1, h - 1)
    fx = (x - x0)[:, None]; fy = (y - y0)[:, None]
    return ((img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) +
            (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy)

# 1. Precompute EXACT vertex visibility from Front (-Y), Back (+Y), Left (+X), Right (-X) cameras via BVH raycast!
#    Also compute crisp 24-ray vertex AO in the same pass!
print("Computing BVH visibility (Front/Back/Left/Right) + AO per vertex...")
n_verts = len(me.vertices)
v_co = np.empty(n_verts * 3, dtype=np.float32)
v_no = np.empty(n_verts * 3, dtype=np.float32)
me.vertices.foreach_get("co", v_co)
me.vertices.foreach_get("normal", v_no)
v_co = v_co.reshape(-1, 3)
v_no = v_no.reshape(-1, 3)

# vis: [vis_front, vis_back, vis_left(+X), vis_right(-X)] in [0,1]
v_vis = np.zeros((n_verts, 4), dtype=np.float32)
v_ao  = np.ones(n_verts, dtype=np.float32)

cam_dirs = [
    Vector((0.0, -1.0, 0.0)),  # toward Front camera (-Y)
    Vector((0.0,  1.0, 0.0)),  # toward Back camera (+Y)
    Vector(( 1.0, 0.0, 0.0)),  # toward Left camera (+X)
    Vector((-1.0, 0.0, 0.0)),  # toward Right camera (-X)
]
N_AO = 20
phi_g = (1.0 + math.sqrt(5.0)) / 2.0
hemi = [Vector((math.sqrt(max(0.0, 1.0 - ((i+0.5)/N_AO)**2)) * math.cos(2*math.pi*i/phi_g),
                math.sqrt(max(0.0, 1.0 - ((i+0.5)/N_AO)**2)) * math.sin(2*math.pi*i/phi_g),
                (i+0.5)/N_AO)) for i in range(N_AO)]

for vi in range(n_verts):
    p = Vector(v_co[vi])
    n = Vector(v_no[vi])
    if n.length_squared < 1e-8: continue
    orig = p + n * 0.0020
    # 4 orthographic visibility checks (distance 1.5m — if hit, vertex is occluded from that camera!)
    for ci, cd in enumerate(cam_dirs):
        if n.dot(cd) > 0.02:
            hit, _, _, _ = bvh.ray_cast(orig, cd, 1.5)
            if hit is None:
                v_vis[vi, ci] = 1.0
    # Hemisphere AO
    up = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
    t1 = up.cross(n).normalized(); t2 = n.cross(t1).normalized()
    occ = 0.0
    for d_l in hemi:
        hl, _, _, dist = bvh.ray_cast(orig, t1 * d_l.x + t2 * d_l.y + n * d_l.z, 0.13)
        if hl is not None:
            occ += max(0.0, 1.0 - dist / 0.13)
    v_ao[vi] = max(0.25, min(1.0, 1.0 - (occ / N_AO) * 0.95))

# 2. Rasterize (pos3d, normal3d, vis4, ao) into 2048x2048 UV space (with sub-pixel centroid stamping!)
print("Rasterizing 2048x2048 occlusion-aware geometry buffers...")
uv_layer = me.uv_layers.active.data
l_uv = np.empty(len(me.loops) * 2, dtype=np.float32)
uv_layer.foreach_get("uv", l_uv)
l_uv = l_uv.reshape(-1, 2)

n_tris = len(me.loop_triangles)
tri_v = np.empty(n_tris * 3, dtype=np.int32)
tri_l = np.empty(n_tris * 3, dtype=np.int32)
me.loop_triangles.foreach_get("vertices", tri_v)
me.loop_triangles.foreach_get("loops", tri_l)
tri_v = tri_v.reshape(-1, 3)
tri_l = tri_l.reshape(-1, 3)

S = TEX_SIZE
pos_buf = np.zeros((S, S, 3), dtype=np.float32)
nrm_buf = np.zeros((S, S, 3), dtype=np.float32)
vis_buf = np.zeros((S, S, 4), dtype=np.float32)
ao_buf  = np.ones((S, S), dtype=np.float32)
mask_buf = np.zeros((S, S), dtype=bool)

uv0 = l_uv[tri_l[:, 0]] * (S - 1)
uv1 = l_uv[tri_l[:, 1]] * (S - 1)
uv2 = l_uv[tri_l[:, 2]] * (S - 1)
p0_a, p1_a, p2_a = v_co[tri_v[:, 0]], v_co[tri_v[:, 1]], v_co[tri_v[:, 2]]
n0_a, n1_a, n2_a = v_no[tri_v[:, 0]], v_no[tri_v[:, 1]], v_no[tri_v[:, 2]]
v0_a, v1_a, v2_a = v_vis[tri_v[:, 0]], v_vis[tri_v[:, 1]], v_vis[tri_v[:, 2]]
a0_a, a1_a, a2_a = v_ao[tri_v[:, 0]], v_ao[tri_v[:, 1]], v_ao[tri_v[:, 2]]

for i in range(n_tris):
    ax, ay = uv0[i]; bx, by = uv1[i]; cx, cy = uv2[i]
    minx = max(0, int(math.floor(min(ax, bx, cx))))
    maxx = min(S - 1, int(math.ceil(max(ax, bx, cx))))
    miny = max(0, int(math.floor(min(ay, by, cy))))
    maxy = min(S - 1, int(math.ceil(max(ay, by, cy))))
    if minx > maxx or miny > maxy: continue
    denom = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(denom) < 1e-8: continue
    inv_d = 1.0 / denom
    xs = np.arange(minx, maxx + 1, dtype=np.float32) + 0.5
    ys = np.arange(miny, maxy + 1, dtype=np.float32) + 0.5
    gx, gy = np.meshgrid(xs, ys)
    w0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) * inv_d
    w1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) * inv_d
    w2 = 1.0 - w0 - w1
    inside = (w0 >= -0.04) & (w1 >= -0.04) & (w2 >= -0.04)
    if not inside.any():
        ix_c = max(0, min(S - 1, int(round((ax + bx + cx) / 3.0))))
        iy_c = max(0, min(S - 1, int(round((ay + by + cy) / 3.0))))
        pos_buf[iy_c, ix_c] = (p0_a[i] + p1_a[i] + p2_a[i]) / 3.0
        nrm_buf[iy_c, ix_c] = (n0_a[i] + n1_a[i] + n2_a[i]) / 3.0
        vis_buf[iy_c, ix_c] = (v0_a[i] + v1_a[i] + v2_a[i]) / 3.0
        ao_buf[iy_c, ix_c]  = (a0_a[i] + a1_a[i] + a2_a[i]) / 3.0
        mask_buf[iy_c, ix_c] = True
        continue
    iy, ix = np.where(inside)
    gy_i = miny + iy; gx_i = minx + ix
    aw = w0[iy, ix][:, None]; bw = w1[iy, ix][:, None]; cw = w2[iy, ix][:, None]
    pos_buf[gy_i, gx_i] = aw * p0_a[i] + bw * p1_a[i] + cw * p2_a[i]
    nrm_buf[gy_i, gx_i] = aw * n0_a[i] + bw * n1_a[i] + cw * n2_a[i]
    vis_buf[gy_i, gx_i] = aw * v0_a[i] + bw * v1_a[i] + cw * v2_a[i]
    ao_buf[gy_i, gx_i]  = w0[iy, ix] * a0_a[i] + w1[iy, ix] * a1_a[i] + w2[iy, ix] * a2_a[i]
    mask_buf[gy_i, gx_i] = True

# 8px UV gutter dilation
valid = mask_buf.copy()
for _ in range(8):
    empty = ~valid
    if not empty.any(): break
    p_acc = np.zeros_like(pos_buf); n_acc = np.zeros_like(nrm_buf); v_acc = np.zeros_like(vis_buf)
    a_acc = np.zeros_like(ao_buf); cnt = np.zeros((S, S), dtype=np.float32)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        sy0 = max(0, -dy); sy1 = S - max(0, dy)
        sx0 = max(0, -dx); sx1 = S - max(0, dx)
        dy0 = max(0, dy);  dy1 = S - max(0, -dy)
        dx0 = max(0, dx);  dx1 = S - max(0, -dx)
        m = valid[sy0:sy1, sx0:sx1]
        p_acc[dy0:dy1, dx0:dx1] += pos_buf[sy0:sy1, sx0:sx1] * m[:, :, None]
        n_acc[dy0:dy1, dx0:dx1] += nrm_buf[sy0:sy1, sx0:sx1] * m[:, :, None]
        v_acc[dy0:dy1, dx0:dx1] += vis_buf[sy0:sy1, sx0:sx1] * m[:, :, None]
        a_acc[dy0:dy1, dx0:dx1] += ao_buf[sy0:sy1, sx0:sx1] * m
        cnt[dy0:dy1, dx0:dx1] += m
    fill = empty & (cnt > 0)
    pos_buf[fill] = p_acc[fill] / cnt[fill, None]
    nrm_buf[fill] = n_acc[fill] / cnt[fill, None]
    vis_buf[fill] = v_acc[fill] / cnt[fill, None]
    ao_buf[fill]  = a_acc[fill] / cnt[fill]
    valid[fill] = True

# 3. Occlusion-Aware Multi-View Projection + Clean Anatomical Fallback (ZERO ghost hands, ZERO white bleed!)
P = pos_buf[valid]
N = nrm_buf[valid]
N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
V4 = vis_buf[valid]
AO = ao_buf[valid]
px, py, pz = P[:, 0], P[:, 1], P[:, 2]
nx, ny, nz = N[:, 0], N[:, 1], N[:, 2]

def hex_srgb(h): return np.array([int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)

cheek_srgb = sample_bilinear(
    im_ff,
    np.array([0.39, 0.42, 0.58, 0.61], dtype=np.float32),
    np.array([0.48, 0.53, 0.48, 0.53], dtype=np.float32),
).mean(axis=0)
C_SKIN   = np.clip(cheek_srgb * np.array([1.02, 0.99, 0.96], dtype=np.float32), 0.0, 1.0)
C_HAIR   = hex_srgb("111013")
C_SCARF  = hex_srgb("B5AEA2")
C_TEAL   = hex_srgb("2A4144")
C_VEST   = hex_srgb("4D443B")
C_LEATH  = hex_srgb("4B2D1E")
C_PANTS  = hex_srgb("313538")
C_WRAP   = hex_srgb("393839")
C_SHOE   = hex_srgb("3C2F27")
C_SOLE   = hex_srgb("AD926C")

# Clean anatomical fallback color (used in occluded armpits, inner thighs, behind hands -> ZERO ghost hand!)
fallback = np.tile(C_VEST, (len(P), 1))
fallback = np.where((pz < 0.025)[:, None], C_SOLE, fallback)
fallback = np.where(((pz >= 0.025) & (pz < 0.112))[:, None], C_SHOE, fallback)
fallback = np.where(((pz >= 0.112) & (pz < 0.365))[:, None], C_WRAP, fallback)
fallback = np.where(((pz >= 0.365) & (pz < 0.625))[:, None], C_PANTS, fallback)
fallback = np.where(((pz >= 0.635) & (pz < 1.38) & (np.abs(px) < 0.105) & (py < 0.0))[:, None], C_TEAL, fallback)
fallback = np.where(((pz >= 0.99) & (pz < 1.072) & (np.abs(px) < 0.22))[:, None], C_LEATH, fallback)
fallback = np.where(((pz >= 0.852) & (pz < 1.06) & (np.abs(px) > 0.225))[:, None], C_LEATH, fallback)
fallback = np.where(((pz >= 1.06) & (pz < 1.24) & (np.abs(px) > 0.20))[:, None], C_TEAL, fallback)
fallback = np.where(((pz >= 0.71) & (pz < 0.852) & (np.abs(px) > 0.225))[:, None], C_SKIN, fallback)
fallback = np.where(((pz >= 1.38) & (pz < 1.525) & (np.abs(px) < 0.175))[:, None], C_SCARF, fallback)
fallback = np.where(((pz >= 1.515) & (pz < 1.68) & (py < 0.01) & (np.abs(px) < 0.095))[:, None], C_SKIN, fallback)
fallback = np.where(((pz >= 1.66) | ((pz >= 1.535) & (py >= 0.005)))[:, None], C_HAIR, fallback)

# Sample Front, Back, Side reference images
u_front = (px - (-0.328)) / (0.326 - (-0.328))
u_back  = (0.326 - px) / (0.326 - (-0.328))
u_side  = (py - (-0.185)) / (0.165 - (-0.185))
v_z     = pz / 1.805

col_f, m_f = sample_rgb_and_fg(im_f, fg_f, bb_f, u_front, v_z)
col_b, m_b = sample_rgb_and_fg(im_b, fg_b, bb_b, u_back, v_z)
col_s, m_s = sample_rgb_and_fg(im_s, fg_s, bb_s, u_side, v_z)

# CRITICAL: Gate every camera projection by BVH Raycast Visibility (V4)!
# If a point on the robe is occluded by the hand (V4[:,0] == 0), Front weight = 0 -> ZERO ghost hands!!
vis_f = V4[:, 0]
vis_b = V4[:, 1]
vis_s = np.where(nx >= 0.0, V4[:, 2], V4[:, 3])

wf = (np.maximum(0.0, -ny) ** 1.8 + 0.05) * (m_f ** 3.0) * vis_f
wb = (np.maximum(0.0,  ny) ** 1.8 + 0.05) * (m_b ** 3.0) * vis_b
ws = (np.abs(nx) ** 2.2) * (m_s ** 3.0) * vis_s * 0.72
# Suppress side photo completely behind hanging arms & in sword belt zone so ZERO ghost hands or sword ever stain the robe!
behind_arms = (pz > 0.65) & (pz < 1.08) & (np.abs(px) < 0.228)
ws = np.where((pz > 0.45) & (pz < 1.12), 0.0, ws)
# Also block any accidental skin-colored pixels from front/back photos from stamping onto the robe behind hands
col_f_is_skin = (col_f[:, 0] > col_f[:, 2] + 0.08) & (col_f[:, 0] > 0.40) & (col_f[:, 1] > 0.28)
col_b_is_skin = (col_b[:, 0] > col_b[:, 2] + 0.08) & (col_b[:, 0] > 0.40) & (col_b[:, 1] > 0.28)
wf = np.where(behind_arms & col_f_is_skin, 0.0, wf)
wb = np.where(behind_arms & col_b_is_skin, 0.0, wb)
# On hands (|x| > 0.225, z < 0.855), rely primarily on clean warm skin + subtle front/back shading (no white artifacts!)
is_hand = (np.abs(px) > 0.225) & (pz > 0.71) & (pz < 0.852)
wf = np.where(is_hand, wf * 0.35, wf)
wb = np.where(is_hand, wb * 0.35, wb)
ws = np.where(is_hand, 0.0, ws)
# On shoe sole edge (z < 0.025), keep crisp stitched hemp sole color
wf = np.where(pz < 0.024, 0.0, wf); wb = np.where(pz < 0.024, 0.0, wb); ws = np.where(pz < 0.024, 0.0, ws)

w_tot = wf + wb + ws
photo_conf = np.clip(w_tot / 0.22, 0.0, 1.0)
col_photo = (col_f * wf[:, None] + col_b * wb[:, None] + col_s * ws[:, None]) / np.maximum(w_tot, 1e-5)[:, None]

# Subtle AO grounding into fallback areas (occluded folds behind hands & armpits look naturally shaded!)
col = (fallback * (0.65 + 0.35 * AO[:, None])) * (1.0 - photo_conf[:, None]) + col_photo * photo_conf[:, None]

# 4. Ultra-Crisp, ZERO-SMEAR Head & Face Compositing!
#    Use `col_f` (from 01-front.png) to distinguish H2.5's EXACT sculpted black hair locks vs warm face skin —
#    so ZERO skin ever bleeds onto hanging black bangs, and ZERO grey normal-cutoff smears appear on the nose!
is_head = (pz > 1.515) & (np.abs(px) < 0.115) & ((py < 0.02) | (pz > 1.545))
if is_head.any():
    hx, hy, hz = px[is_head], py[is_head], pz[is_head]
    hvis_f = vis_f[is_head]
    hcf = col_f[is_head]
    hao = AO[is_head]

    # Exact calibrated frontal portrait 01.jpg aligned to H2.5 brow ridge (z=1.636), eye sockets (z=1.616), nose tip (z=1.576)
    fu = 0.500 + (hx + 0.0015) / 0.312
    fv = 0.492 + (hz - 1.5770) / 0.335
    c_port = sample_bilinear(im_ff, fu, fv)

    # Keep oval strictly inside actor's face skin, preserving FULL crisp eyebrows (up to z=1.652) & clean forehead above!
    r2_ov = ((hx + 0.0015) / 0.052) ** 2 + ((hz - 1.592) / 0.074) ** 2
    ov_w = np.exp(-np.maximum(0.0, r2_ov - 0.55) * 4.8) * np.clip((-hy - 0.055) / 0.045, 0.0, 1.0)
    forehead_clean = 1.0 - np.clip((hz - 1.656) / 0.015, 0.0, 1.0)
    ov_w = ov_w * forehead_clean * np.clip(hvis_f * 1.25, 0.0, 1.0)
    hao_face = 0.88 + 0.12 * hao
    skin_h = (C_SKIN[None, :] * hao_face[:, None]) * (1.0 - ov_w[:, None]) + c_port * ov_w[:, None]

    # Cleanly paint ALL sculpted temple/sideburn/crown/back hair locks 100% jet ink-black,
    # while keeping clean forehead skin all the way up to the sculpted hair overhang (z=1.674)!
    cf_lum = hcf[:, 0] * 0.299 + hcf[:, 1] * 0.587 + hcf[:, 2] * 0.114
    cf_warm = hcf[:, 0] - hcf[:, 2]
    photo_is_hair = np.clip((0.30 - cf_lum) / 0.10, 0.0, 1.0) * np.clip((0.090 - cf_warm) / 0.04, 0.0, 1.0)

    crown_h = np.clip((hz - 1.674) / 0.012, 0.0, 1.0)
    back_h  = np.clip((hy + 0.006) / 0.018, 0.0, 1.0) * np.clip((hz - 1.545) / 0.020, 0.0, 1.0)
    temple_locks_h = np.clip((np.abs(hx) - 0.054) / 0.010, 0.0, 1.0) * np.clip((hz - 1.545) / 0.020, 0.0, 1.0)
    geo_hair = np.maximum.reduce([crown_h, back_h, temple_locks_h, photo_is_hair * (np.abs(hx) > 0.048).astype(np.float32)])

    # Protect ears cleanly behind sideburns (|x| > 0.066, y in -0.022..0.026, z in 1.564..1.622)
    ear_r2 = ((np.abs(hx) - 0.078) / 0.018) ** 2 + ((hy - 0.002) / 0.022) ** 2 + ((hz - 1.592) / 0.026) ** 2
    ear_prot = np.exp(-np.maximum(0.0, ear_r2 - 0.45) * 3.8) * (hy > -0.024).astype(np.float32)

    hair_w = np.clip(geo_hair * (1.0 - 0.92 * ear_prot), 0.0, 1.0)
    hair_w = np.where(hz > 1.700, 1.0, hair_w)
    # Keep entire front face & forehead below hairline overhang (z=1.672) strictly skin
    center_face = (np.abs(hx) < 0.048) & (hz < 1.672) & (hy < -0.080)
    hair_w = np.where(center_face, 0.0, hair_w)
    hair_w = hair_w * hair_w * (3.0 - 2.0 * hair_w)

    # Rich deep ink-black hair with fine combed strand variation
    ang_h = np.arctan2(hx, -hy)
    strand = 0.85 + 0.15 * np.sin(ang_h * 125.0 + hz * 35.0)
    hair_h = np.clip(C_HAIR[None, :] * strand[:, None] * (0.72 + 0.28 * hao[:, None]), 0.014, 0.082)

    head_col = skin_h * (1.0 - hair_w[:, None]) + hair_h * hair_w[:, None]
    head_mix = np.clip((hz - 1.518) / 0.018, 0.0, 1.0)
    col[is_head] = col[is_head] * (1.0 - head_mix[:, None]) + head_col * head_mix[:, None]

# Subtle AO fold enhancement across body (deepens every H2.5 cloth fold crisply under Cycles!)
col = np.clip(col * (0.76 + 0.24 * AO[:, None]), 0.0, 1.0)

# 5. Build smooth anti-aliased 2048x2048 PBR Roughness & Metallic maps (ZERO sawtooth edges!)
rough = np.full(len(P), 0.88, dtype=np.float32)
metal = np.zeros(len(P), dtype=np.float32)

# Hair roughness 0.56 (natural dark silk sheen, NOT glossy metal!)
is_hair_r = (pz > 1.658) | ((pz > 1.540) & (py > 0.002))
rough = np.where(is_hair_r, 0.56, rough)
# Skin roughness 0.55
is_skin_r = ((pz > 1.515) & (pz <= 1.658) & (py <= 0.002) & (np.abs(px) < 0.092)) | is_hand
rough = np.where(is_skin_r, 0.55, rough)
# Glossy wet eyes catchlight mask (exact calibrated eye centers!)
for ex in (-0.0295, 0.0265):
    ed = ((px - ex) / 0.0105) ** 2 + ((pz - 1.6175) / 0.0044) ** 2
    eye_m = np.exp(-np.maximum(0.0, ed - 0.50) * 5.0) * (py < -0.10)
    rough = rough * (1.0 - eye_m) + 0.07 * eye_m
# Worn leather bracers & waist belt roughness 0.45
is_leath = ((np.abs(px) > 0.225) & (pz >= 0.852) & (pz < 1.055)) | ((np.abs(px) < 0.22) & (pz >= 0.990) & (pz < 1.068))
rough = np.where(is_leath, 0.45, rough)
# Bronze belt buckle
is_buck = (pz >= 1.005) & (pz < 1.055) & (px > -0.025) & (px < 0.045) & (py < -0.125)
rough = np.where(is_buck, 0.30, rough)
metal = np.where(is_buck, 0.80, metal)
# Cloth shoes
rough = np.where((pz >= 0.024) & (pz < 0.115), 0.74, rough)

def save_tex(name, arr, is_color=True):
    path = os.path.join(OUT_DIR, name)
    img = bpy.data.images.new(name, width=S, height=S, alpha=False, float_buffer=False)
    img.colorspace_settings.name = 'sRGB' if is_color else 'Non-Color'
    rgba = np.ones((S, S, 4), dtype=np.float32)
    if arr.ndim == 3:
        rgba[:, :, :3] = np.clip(arr, 0.0, 1.0)
    else:
        rgba[:, :, 0] = rgba[:, :, 1] = rgba[:, :, 2] = np.clip(arr, 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    img.pack()
    return img

base_canvas = np.tile(C_VEST, (S, S, 1)); base_canvas[valid] = col
rough_canvas = np.full((S, S), 0.88, dtype=np.float32); rough_canvas[valid] = rough
metal_canvas = np.zeros((S, S), dtype=np.float32); metal_canvas[valid] = metal

img_base  = save_tex("shenyan_v3_basecolor.png", base_canvas, True)
img_rough = save_tex("shenyan_v3_roughness.png", rough_canvas, False)
img_metal = save_tex("shenyan_v3_metallic.png",  metal_canvas, False)

# 6. Unified AAA Cycles/GLB PBR Material on ShenYan_Body (with subtle fine cloth/skin micro-bump!)
body_mat = bpy.data.materials.new("沈砚 · 主体PBR")
body_mat.use_nodes = True
nt = body_mat.node_tree; nt.nodes.clear(); link = nt.links.new
out_n = nt.nodes.new("ShaderNodeOutputMaterial"); out_n.location = (560, 0)
bsdf  = nt.nodes.new("ShaderNodeBsdfPrincipled"); bsdf.location = (220, 0)
bsdf.inputs["Sheen Weight"].default_value = 0.05
link(bsdf.outputs["BSDF"], out_n.inputs["Surface"])

tex_c = nt.nodes.new("ShaderNodeTexImage"); tex_c.image = img_base;  tex_c.location = (-320, 280)
tex_r = nt.nodes.new("ShaderNodeTexImage"); tex_r.image = img_rough; tex_r.location = (-320, 0)
tex_m = nt.nodes.new("ShaderNodeTexImage"); tex_m.image = img_metal; tex_m.location = (-320, -260)
link(tex_c.outputs["Color"], bsdf.inputs["Base Color"])
link(tex_r.outputs["Color"], bsdf.inputs["Roughness"])
link(tex_m.outputs["Color"], bsdf.inputs["Metallic"])

# Crisp procedural fabric/skin micro-weave bump (adds fine tactile grain in Cycles without blurring textures!)
tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-860, -480)
n_weave = nt.nodes.new("ShaderNodeTexNoise"); n_weave.location = (-600, -480)
n_weave.inputs["Scale"].default_value = 460.0
n_weave.inputs["Detail"].default_value = 5.0
link(tc.outputs["Object"], n_weave.inputs["Vector"])
bp = nt.nodes.new("ShaderNodeBump"); bp.location = (-80, -340)
bp.inputs["Strength"].default_value = 0.16
bp.inputs["Distance"].default_value = 0.0006
link(n_weave.outputs["Fac"], bp.inputs["Height"])
link(bp.outputs["Normal"], bsdf.inputs["Normal"])

body_ob.data.materials.clear()
body_ob.data.materials.append(body_mat)

# 7. Assign Crisp PBR Materials to Separate Bun/Hairpin & Museum Song Sword
def hex_lin(h): return tuple((int(h[i:i+2], 16) / 255.0) ** 2.2 for i in (0, 2, 4)) + (1.0,)
def make_prop_mat(name, hx, rough_v, metal_v=0.0, bump_s=300.0, bump_str=0.20):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt_m = m.node_tree; link_m = nt_m.links.new
    p = nt_m.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = hex_lin(hx)
    p.inputs["Roughness"].default_value = rough_v
    p.inputs["Metallic"].default_value = metal_v
    if bump_str > 0:
        tc_m = nt_m.nodes.new("ShaderNodeTexCoord")
        n_m  = nt_m.nodes.new("ShaderNodeTexNoise"); n_m.inputs["Scale"].default_value = bump_s; n_m.inputs["Detail"].default_value = 5
        bp_m = nt_m.nodes.new("ShaderNodeBump"); bp_m.inputs["Strength"].default_value = bump_str; bp_m.inputs["Distance"].default_value = 0.0004
        link_m(tc_m.outputs["Object"], n_m.inputs["Vector"])
        link_m(n_m.outputs["Fac"], bp_m.inputs["Height"])
        link_m(bp_m.outputs["Normal"], p.inputs["Normal"])
    return m

bun_ob = bpy.data.objects["发髻 · 束发与木簪"]
bun_ob.data.materials[0] = make_prop_mat("乌发 · 发髻", "111013", 0.56, 0.0, 680, 0.24)
bun_ob.data.materials[1] = make_prop_mat("束发皮带",   "2B1A15", 0.50, 0.0, 320, 0.22)
bun_ob.data.materials[2] = make_prop_mat("核桃木簪",   "8A552E", 0.44, 0.0, 280, 0.18)

m_leath_st = make_prop_mat("剑鞘皮带", "4A2B1D", 0.46, 0.0, 280, 0.25)
m_bronze   = make_prop_mat("古铜剑装", "7A5834", 0.36, 0.75, 220, 0.14)
m_brass    = make_prop_mat("鎏金边线", "9E7645", 0.28, 0.82, 220, 0.10)

scab_ob = bpy.data.objects["乌木剑鞘 · 铜箍与吊带"]
scab_ob.data.materials[0] = make_prop_mat("乌木剑鞘材", "241817", 0.44, 0.0, 280, 0.18)
scab_ob.data.materials[1] = m_bronze
scab_ob.data.materials[2] = m_brass
scab_ob.data.materials[3] = m_leath_st

hilt_ob = bpy.data.objects["剑首 · 缠柄与如意格"]
hilt_ob.data.materials[0] = m_bronze
hilt_ob.data.materials[1] = make_prop_mat("剑柄乌皮", "2A1A16", 0.50, 0.0, 300, 0.20)
hilt_ob.data.materials[2] = make_prop_mat("剑柄麻绳", "855D3A", 0.82, 0.0, 520, 0.38)
hilt_ob.data.materials[3] = m_brass

blade_ob = bpy.data.objects["青锋 · 独立剑刃"]
blade_ob.data.materials[0] = make_prop_mat("青钢剑身", "83939A", 0.25, 0.88, 320, 0.06)
blade_ob.data.materials[1] = make_prop_mat("剑刃寒锋", "DCE7EE", 0.18, 0.92, 320, 0.04)

bpy.ops.wm.save_as_mainfile(filepath=STAGE2_BLEND, compress=True)
print("V3_STAGE2_OK")
