"""V4 Stage 2: Bind V4 sculpted head/eyes/brows/ears/swept-back hair + V3 detached-arm H2.5 body to the 90-bone rig,
export ShenYan_H25.blend & ShenYan_H25.glb, run full automated GLB & weapon-draw validation, and render 8-view Cycles AgX gallery."""
import bpy, os, math, json, struct, hashlib, heapq
import numpy as np
from mathutils import Vector, Matrix

OUT_DIR = r"E:\霜度-codex\outputs\Hero_H25"
STAGE_HEAD_BLEND = os.path.join(OUT_DIR, "v4_stage_head.blend")
FINAL_BLEND      = os.path.join(OUT_DIR, "ShenYan_H25.blend")
FINAL_GLB        = os.path.join(OUT_DIR, "ShenYan_H25.glb")
VAL_JSON         = os.path.join(OUT_DIR, "Validation_H25.json")
RENDERS_DIR      = os.path.join(OUT_DIR, "renders")
os.makedirs(RENDERS_DIR, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=STAGE_HEAD_BLEND)
scene = bpy.context.scene

body_ob   = bpy.data.objects["沈砚 · 主体"]
head_ob   = bpy.data.objects["面部 · 精雕五官与颈部"]
eyes_ob   = bpy.data.objects["眼球与眼睑细节"]
facial_ob = bpy.data.objects["剑眉与短须"]
ears_ob   = bpy.data.objects["双耳"]
hair_ob   = bpy.data.objects["束发 · 细丝发髻与木簪"]
scab_ob   = bpy.data.objects["乌木剑鞘 · 铜箍与吊带"]
hilt_ob   = bpy.data.objects["剑首 · 缠柄与如意格"]
blade_ob  = bpy.data.objects["青锋 · 独立剑刃"]

for o in list(scene.objects):
    if o.type in ('CAMERA', 'LIGHT'):
        bpy.data.objects.remove(o, do_unlink=True)

# 1. Build Exact 90-Bone Engineering-Contract Skeleton
arm_data = bpy.data.armatures.new("沈砚 · 骨架")
rig = bpy.data.objects.new("ShenYan", arm_data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')

def joint(name, head, tail, parent=None):
    b = arm_data.edit_bones.new(name)
    b.head = Vector(head); b.tail = Vector(tail)
    if parent: b.parent = arm_data.edit_bones[parent]
    return b

joint('Hips',     (0.0,  0.0,   0.945), (0.0,  0.0,   1.060))
joint('Spine',    (0.0,  0.0,   1.060), (0.0,  0.0,   1.265), 'Hips')
joint('Chest',    (0.0,  0.0,   1.265), (0.0, -0.015, 1.455), 'Spine')
joint('Neck',     (0.0, -0.015, 1.455), (0.0, -0.032, 1.545), 'Chest')
joint('Head',     (0.0, -0.032, 1.545), (0.0, -0.032, 1.772), 'Neck')
joint('Rain_Hat', (0.0, -0.015, 1.748), (0.0, -0.015, 1.815), 'Head')

digits = ['Index', 'Middle', 'Ring', 'Little', 'Thumb']
finger_chains = {}

for s_val in (-1, 1):
    n = 'L' if s_val > 0 else 'R'; k = str(s_val)
    joint('Thigh_' + n, (0.102 * s_val, 0.0, 0.945), (0.132 * s_val, -0.010, 0.505), 'Hips')
    joint('Shin_' + k,  (0.132 * s_val, -0.010, 0.505), (0.145 * s_val, 0.005, 0.095), 'Thigh_' + n)
    joint('Boot_' + k,  (0.145 * s_val, 0.005, 0.095), (0.165 * s_val, -0.095, 0.032), 'Shin_' + k)
    joint('Toe_' + n,   (0.165 * s_val, -0.095, 0.032), (0.180 * s_val, -0.165, 0.030), 'Boot_' + k)

    wx = 0.275 * s_val
    wy = -0.025 if s_val < 0 else 0.015
    joint('Clavicle_' + n, (0.045 * s_val, 0.0, 1.410), (0.190 * s_val, 0.0, 1.415), 'Chest')
    joint('Arm_' + k,      (0.190 * s_val, 0.0, 1.415), (0.265 * s_val, 0.005, 1.135), 'Clavicle_' + n)
    joint('Forearm_' + k,  (0.265 * s_val, 0.005, 1.135), (wx, wy, 0.855), 'Arm_' + k)
    joint('Hand_' + k,     (wx, wy, 0.855), (wx * 0.96, wy - 0.010, 0.775), 'Forearm_' + k)

    chains_side = []
    for d_idx, label in enumerate(digits):
        if label == 'Thumb':
            pts = [
                Vector((wx - 0.015 * s_val, wy - 0.030, 0.818)),
                Vector((wx - 0.024 * s_val, wy - 0.048, 0.790)),
                Vector((wx - 0.030 * s_val, wy - 0.058, 0.768)),
                Vector((wx - 0.034 * s_val, wy - 0.062, 0.752)),
            ]
        else:
            fy = wy - 0.026 + d_idx * 0.017
            flen = [0.066, 0.074, 0.070, 0.056][d_idx]
            pts = [
                Vector((wx - 0.004 * s_val, fy, 0.785)),
                Vector((wx - 0.010 * s_val, fy - 0.003, 0.785 - 0.38 * flen)),
                Vector((wx - 0.024 * s_val, fy - 0.006, 0.785 - 0.74 * flen)),
                Vector((wx - 0.036 * s_val, fy - 0.008, 0.785 - flen)),
            ]
        chains_side.append(pts)
        parent_b = 'Hand_' + k
        for j in range(3):
            nm = f"{label}_{n}_{j+1}"
            joint(nm, pts[j], pts[j+1], parent_b); parent_b = nm
    finger_chains[n] = chains_side

for j in range(8):
    a = (j + 0.5) * math.pi / 4.0
    p = Vector((0.0, 0.0, 1.035))
    end = Vector((0.23 * math.sin(a), -0.16 * math.cos(a), 0.58))
    joint(f'Coat_{j}', p, p.lerp(end, 0.50), 'Hips')
    joint(f'Hem_{j}', p.lerp(end, 0.50), end, f'Coat_{j}')

for j in range(2):
    side_s = -1 if j == 0 else 1
    p = Vector((0.025 * side_s, -0.155, 1.400))
    d = Vector((0.005 * side_s, 0.003, -0.018))
    parent_b = f'Knot_{j}'
    joint(parent_b, p, p + d, 'Chest')
    for h in range(8):
        p = p + d; nm = f'Silk_{j}_{h}'
        joint(nm, p, p + d, parent_b); parent_b = nm

sw_G = Vector((0.184, -0.102, 0.938))
sw_D = Vector((0.230, 0.642, -0.731)).normalized()
joint('Scabbard', sw_G + sw_D * 0.02, sw_G + sw_D * 0.68, 'Hips')
joint('Blade', sw_G - sw_D * 0.21, sw_G + sw_D * 0.18, 'Hand_-1')
joint('Edge_base', sw_G + sw_D * 0.02, sw_G + sw_D * 0.12, 'Blade')
joint('Edge_tip', sw_G + sw_D * 0.60, sw_G + sw_D * 0.67, 'Blade')

bpy.ops.object.mode_set(mode='OBJECT')
arm_data.display_type = 'STICK'

# 2. Detached-Arm Geodesic Skinning on ShenYan_Body + Smooth Neck/Head Blending on V4 Head
def clamp(v): return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)
def soft(v): t = clamp(v); return t * t * (3.0 - 2.0 * t)
def blend(A, B, t): return [(nm, w * (1.0 - t)) for nm, w in A] + [(nm, w * t) for nm, w in B]
def one(a): return [(a, 1.0)]
def between(a, b_n, v): return blend(one(a), one(b_n), soft(v))

me_b = body_ob.data
n_v = len(me_b.vertices)
v_co = [v.co.copy() for v in me_b.vertices]
adj = [[] for _ in range(n_v)]
for e in me_b.edges:
    a, b_i = e.vertices[0], e.vertices[1]
    d = (v_co[a] - v_co[b_i]).length
    adj[a].append((b_i, d)); adj[b_i].append((a, d))

region = [0] * n_v
for reg_id, side_s in ((1, 1), (2, -1)):
    seeds = [vi for vi, p in enumerate(v_co) if p.x * side_s > 0.250 and 0.73 < p.z < 0.88]
    vis = set(seeds); st = list(seeds)
    while st:
        cur = st.pop()
        region[cur] = reg_id
        for nxt, _ in adj[cur]:
            if nxt not in vis and v_co[nxt].z < 1.045:
                vis.add(nxt); st.append(nxt)

best_d = [1e9] * n_v; pq = []
for vi, p in enumerate(v_co):
    if region[vi] in (1, 2):
        best_d[vi] = 0.0; heapq.heappush(pq, (0.0, vi, region[vi]))
    elif p.z >= 1.045:
        if abs(p.x) < 0.155:
            best_d[vi] = 0.0; heapq.heappush(pq, (0.0, vi, 0))
        elif p.x > 0.235 and p.z < 1.36:
            region[vi] = 1; best_d[vi] = 0.0; heapq.heappush(pq, (0.0, vi, 1))
        elif p.x < -0.235 and p.z < 1.36:
            region[vi] = 2; best_d[vi] = 0.0; heapq.heappush(pq, (0.0, vi, 2))
    else:
        best_d[vi] = 0.0; heapq.heappush(pq, (0.0, vi, 0))

while pq:
    d, u, r_id = heapq.heappop(pq)
    if d > best_d[u] + 1e-9: continue
    for nxt, w_e in adj[u]:
        if v_co[nxt].z < 1.045: continue
        nd = d + w_e
        if nd < best_d[nxt]:
            best_d[nxt] = nd; region[nxt] = r_id
            heapq.heappush(pq, (nd, nxt, r_id))

def hand_weights(p, n, k):
    x, y, z = p
    if z > 0.835: return between('Hand_' + k, 'Forearm_' + k, (z - 0.835) / 0.035)
    cand = []
    for label, Q in zip(digits, finger_chains[n]):
        best = 1.0; u = 0.0
        for j in range(3):
            a = Q[j]; d = Q[j+1] - a
            t = clamp((p - a).dot(d) / max(d.length_squared, 1e-8))
            dist = (p - a - d * t).length
            if dist < best: best = dist; u = j + t
        pref = f"{label}_{n}_"
        loc = between(pref + '1', pref + '2', (u - 0.7) / 0.6) if u < 1.5 else between(pref + '2', pref + '3', (u - 1.7) / 0.6)
        fac = soft((Q[0].z - z + 0.012) / 0.028)
        cand.append((best, fac, loc))
    cand.sort(key=lambda q: q[0])
    s_tot = sum(math.exp(-((d - cand[0][0]) / 0.0045) ** 2) for d, _, _ in cand[:2])
    out = []
    for dist, fac, loc in cand[:2]:
        w = math.exp(-((dist - cand[0][0]) / 0.0045) ** 2) / s_tot
        out.extend((nm, w * u) for nm, u in blend(one('Hand_' + k), loc, fac))
    return out

def body_vertex_weights(vi):
    p = v_co[vi]; x, y, z = p.x, p.y, p.z; ax = abs(x); reg = region[vi]
    if reg in (1, 2):
        n = 'L' if reg == 1 else 'R'; k = '1' if reg == 1 else '-1'
        if z < 0.865: return hand_weights(p, n, k)
        if z < 1.185: return between('Forearm_' + k, 'Arm_' + k, (z - 1.070) / 0.115)
        w_arm = soft((ax - 0.185) / 0.070); w_clav = soft((ax - 0.115) / 0.095)
        return blend(one('Chest'), between('Clavicle_' + n, 'Arm_' + k, w_arm), w_clav)

    n = 'L' if x >= 0 else 'R'; k = '1' if x >= 0 else '-1'
    if 1.23 < z < 1.42 and y < -0.125 and ax < 0.095:
        j = 1 if x >= 0 else 0
        t = clamp((1.400 - z) / 0.145) * 7.0; idx = min(6, int(t)); pref = f'Silk_{j}_'
        return blend(one(f'Knot_{j}'), between(f'{pref}{idx}', f'{pref}{idx+1}', t - idx), soft((1.405 - z) / 0.032))
    if z >= 1.035:
        base_w = between('Hips', 'Spine', (z - 1.035) / 0.110) if z < 1.145 else between('Spine', 'Chest', (z - 1.145) / 0.155)
        if z > 1.28 and ax > 0.13:
            w_sh = soft((ax - 0.13) / 0.11) * soft((z - 1.28) / 0.12)
            w_arm = soft((ax - 0.185) / 0.07)
            return blend(base_w, between('Clavicle_' + n, 'Arm_' + k, w_arm), w_sh)
        return base_w
    if z < 0.135:
        return blend(between('Boot_' + k, 'Shin_' + k, (z - 0.055) / 0.080), one('Toe_' + n), soft((-y - 0.065) / 0.075))
    if z < 0.565:
        return between('Shin_' + k, 'Thigh_' + n, (z - 0.445) / 0.120)

    leg_cx = 0.132 * (1 if x >= 0 else -1); r_leg = math.hypot(x - leg_cx, y)
    a_rad = (math.atan2(x, -y) * 4.0 / math.pi - 0.5) % 8.0; ci = int(a_rad); ct = soft(a_rad - ci)
    hw = soft((0.88 - z) / 0.24)
    panel_w = blend(between(f'Coat_{ci}', f'Hem_{ci}', hw), between(f'Coat_{(ci+1)%8}', f'Hem_{(ci+1)%8}', hw), ct)
    leg_w = between('Thigh_' + n, 'Hips', (z - 0.84) / 0.15)
    is_outer_skirt = soft((r_leg - 0.095) / 0.055) * soft((1.02 - z) / 0.10)
    return blend(leg_w, blend(one('Hips'), panel_w, soft((1.015 - z) / 0.14)), is_outer_skirt)

def apply_weights(ob, fn):
    ob.parent = rig; ob.vertex_groups.clear(); groups = {}
    for vi, v in enumerate(ob.data.vertices):
        acc = {}
        for nm, w in fn(vi, v.co):
            if w > 1e-5: acc[nm] = acc.get(nm, 0.0) + w
        best = sorted(acc.items(), key=lambda q: -q[1])[:4]
        tot = sum(w for _, w in best)
        for nm, w in best:
            if nm not in groups: groups[nm] = ob.vertex_groups.new(name=nm)
            groups[nm].add([vi], w / tot, 'REPLACE')
    for m in list(ob.modifiers):
        if m.type == 'ARMATURE': ob.modifiers.remove(m)
    mo = ob.modifiers.new("骨骼绑定", 'ARMATURE'); mo.object = rig

apply_weights(body_ob, lambda vi, p: body_vertex_weights(vi))
# Smooth Chest -> Neck -> Head transition on V4 sculpted head/throat!
def head_neck_w(vi, p):
    if p.z < 1.485: return between('Chest', 'Neck', (p.z - 1.445) / 0.040)
    return between('Neck', 'Head', (p.z - 1.485 + max(0.0, -p.y - 0.08) * 0.65) / 0.055)

apply_weights(head_ob, head_neck_w)
for ob_h, b_nm in ((eyes_ob, 'Head'), (facial_ob, 'Head'), (ears_ob, 'Head'), (hair_ob, 'Head'),
                   (scab_ob, 'Scabbard'), (hilt_ob, 'Blade'), (blade_ob, 'Blade')):
    apply_weights(ob_h, lambda vi, p, b=b_nm: one(b))

rig['说明'] = 'ShenYan H2.5 V4：高精雕五官与露额后梳细丝束发 + BVH遮挡感知2K PBR服装 + 双臂拓扑分离90骨骨架'
bpy.ops.wm.save_as_mainfile(filepath=FINAL_BLEND, compress=True)

# 3. Export binary GLB
all_export = [rig, body_ob, head_ob, eyes_ob, facial_ob, ears_ob, hair_ob, scab_ob, hilt_ob, blade_ob]
bpy.ops.object.select_all(action='DESELECT')
for o in all_export: o.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=FINAL_GLB, export_format='GLB', use_selection=True,
    export_yup=True, export_skins=True, export_all_influences=False,
    export_animations=False, export_texcoords=True, export_normals=True,
    export_attributes=True, export_materials='EXPORT', export_image_format='AUTO',
)

# 4. Automated GLB Verification
raw = open(FINAL_GLB, 'rb').read()
magic, ver, size, n, tag = struct.unpack_from('<4sIIII', raw)
assert magic == b'glTF' and ver == 2 and size == len(raw)
g = json.loads(raw[20:20+n]); start = 28 + n
nodes = g['nodes']; names = [i['name'] for i in nodes]
parents = {names[c]: p['name'] for p in nodes for c in p.get('children', [])}
hierarchy = {}
def chain(*nms):
    for p_n, c_n in zip(nms, nms[1:]): hierarchy[c_n] = p_n
chain('ShenYan', 'Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Rain_Hat')
chain('Hips', 'Scabbard')
for tip in ('Edge_tip', 'Edge_base'): chain('Hand_-1', 'Blade', tip)
for i in range(8): chain('Hips', f'Coat_{i}', f'Hem_{i}')
for i in range(2): chain('Chest', f'Knot_{i}', *[f'Silk_{i}_{k}' for k in range(8)])
for side, k in (('L', '1'), ('R', '-1')):
    chain('Chest', f'Clavicle_{side}', f'Arm_{k}', f'Forearm_{k}', f'Hand_{k}')
    chain('Hips', f'Thigh_{side}', f'Shin_{k}', f'Boot_{k}', f'Toe_{side}')
    for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Little'):
        chain(f'Hand_{k}', *[f'{f}_{side}_{i}' for i in range(1, 4)])
for k_n, p_n in hierarchy.items(): assert parents.get(k_n) == p_n, (k_n, parents.get(k_n), p_n)
joints = [names[i] for i in g['skins'][0]['joints']]
assert set(joints) == set(hierarchy) and not g.get('animations')

def acc_data(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]
    fmt = {5126: '<f4', 5123: '<u2', 5121: 'u1'}[a['componentType']]
    dim = {'VEC4': 4, 'VEC3': 3}[a['type']]; w = np.dtype(fmt).itemsize
    return np.ndarray((a['count'], dim), dtype=fmt, buffer=raw,
                      offset=start + v.get('byteOffset', 0) + a.get('byteOffset', 0),
                      strides=(v.get('byteStride', dim * w), w))

err = 0.0; tri = 0; count = 0; mins = []; maxes = []
for ob in nodes:
    if 'mesh' not in ob: continue
    assert ob['skin'] == 0
    for pr in g['meshes'][ob['mesh']]['primitives']:
        a = pr['attributes']; pos = acc_data(a['POSITION']); wts = acc_data(a['WEIGHTS_0']); idx = acc_data(a['JOINTS_0'])
        assert np.isfinite(pos).all() and np.isfinite(wts).all() and wts.min() >= 0 and idx.max() < len(joints) and 'WEIGHTS_1' not in a
        err = max(err, float(abs(wts.sum(axis=1) - 1.0).max()))
        tri += g['accessors'][pr['indices']]['count'] // 3; count += len(pos)
        mins.append(pos.min(axis=0)); maxes.append(pos.max(axis=0))
low = np.min(mins, axis=0); high = np.max(maxes, axis=0)
assert abs(low[1]) < 0.005 and 1.75 < high[1] < 1.85 and err < 1e-4

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=FINAL_GLB)
r2 = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
assert set(r2.data.bones.keys()) == set(joints) and not bpy.data.actions
def sample_pt(prefix):
    o = next(o for o in bpy.context.scene.objects if o.name.startswith(prefix))
    d = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return d.matrix_world @ d.data.vertices[0].co
orig = [sample_pt(k) for k in ('青锋', '剑首', '乌木剑鞘')]
r2.pose.bones['Blade'].location.y = -0.76; bpy.context.view_layer.update()
dist = [(sample_pt(k) - p).length for k, p in zip(('青锋', '剑首', '乌木剑鞘'), orig)]
assert min(dist[:2]) > 0.75 and dist[2] < 0.001, dist

report = {
    'model': 'ShenYan_H25 V4 (Sculpted Wuxia Head & Swept-Back Fine Hair + H2.5 Body)',
    'bytes': size, 'sha256': hashlib.sha256(raw).hexdigest(),
    'nodes': len(nodes), 'meshes': len(g['meshes']), 'bones': len(joints),
    'animations': 0, 'vertices': count, 'triangles': tri,
    'weight_sum_max_error': err, 'bounds_m': [low.tolist(), high.tolist()],
    'up': 'Y', 'forward': '+Z', 'reimport': 'PASS', 'weapon_draw_test_m': dist,
}
with open(VAL_JSON, 'w', encoding='utf8') as f: json.dump(report, f, indent=2, ensure_ascii=False)
print("V4_STAGE2_PASS:", json.dumps({k: report[k] for k in ('bytes', 'meshes', 'bones', 'triangles', 'weight_sum_max_error', 'reimport')}))

# 5. Render Full 8-View Cycles AgX Studio Gallery
bpy.ops.wm.open_mainfile(filepath=FINAL_BLEND)
s = bpy.context.scene
s.world = bpy.data.worlds.new('Daylight'); s.world.use_nodes = True
s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.86, 1.0, 1.0)
s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.34
for pos, power, size_l, col in [
    ((-2.3, -3.0, 3.44), 235, 2.1, (1.0, 0.87, 0.72)),
    (( 2.5, -1.72, 2.24), 115, 2.4, (0.76, 0.88, 1.0)),
    (( 1.4,  1.58, 3.31), 185, 1.6, (1.0, 0.85, 0.66)),
]:
    ld = bpy.data.lights.new('L', 'AREA'); ld.energy = power; ld.shape = 'DISK'; ld.size = size_l; ld.color = col
    lo = bpy.data.objects.new('L', ld); s.collection.objects.link(lo); lo.location = pos
    lo.rotation_euler = (Vector((0, 0, 1.05)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
bm_fl = bpy.data.meshes.new('Floor')
bm_fl.from_pydata([(-80,-80,-0.002),(80,-80,-0.002),(80,80,-0.002),(-80,80,-0.002)], [], [(0,1,2,3)])
fl_o = bpy.data.objects.new('Floor', bm_fl); s.collection.objects.link(fl_o)
mf = bpy.data.materials.new('Paper'); mf.use_nodes = True
mf.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.48, 0.45, 0.40, 1.0)
mf.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.92
fl_o.data.materials.append(mf)

cd = bpy.data.cameras.new('C'); cd.type = 'ORTHO'; cd.clip_start = 0.01
co = bpy.data.objects.new('C', cd); s.collection.objects.link(co); s.camera = co
s.render.engine = 'CYCLES'; s.cycles.samples = 20; s.cycles.max_bounces = 4; s.cycles.use_denoising = True
s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = 0.06

def shoot(fname, pos, tgt, ortho, rx, ry, show_fl):
    fl_o.hide_render = not show_fl
    s.render.resolution_x = rx; s.render.resolution_y = ry; cd.ortho_scale = ortho
    co.location = pos
    co.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = os.path.join(RENDERS_DIR, fname)
    bpy.ops.render.render(write_still=True)

shoot("Hero.png",     ( 2.35, -6.0, 2.15),   (0, 0, 0.90),       2.08, 920, 1320, True)
shoot("Front.png",    ( 0.0,  -5.0, 0.91),   (0, 0, 0.91),       2.04, 800, 1200, False)
shoot("Side.png",     ( 5.0,   0.0, 0.91),   (0, 0, 0.91),       2.04, 800, 1200, False)
shoot("Back.png",     ( 0.0,   5.0, 0.91),   (0, 0, 0.91),       2.04, 800, 1200, False)
shoot("Face.png",     ( 1.35, -3.0, 1.70),   (0, -0.044, 1.620), 0.41, 860, 860,  False)
shoot("FaceSide.png", ( 4.0,  -0.044, 1.62), (0, -0.044, 1.620), 0.42, 860, 860,  False)
shoot("Hand.png",     (-2.7,  -1.1, 0.88),   (-0.27,-0.03,0.81), 0.34, 840, 840,  False)

rig = s.objects["ShenYan"]
for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'
rig.pose.bones["Spine"].rotation_euler      = (math.radians(5),  math.radians(-6),  math.radians(10))
rig.pose.bones["Chest"].rotation_euler      = (math.radians(4),  math.radians(-5),  math.radians(12))
rig.pose.bones["Head"].rotation_euler       = (math.radians(-4), math.radians(6),   math.radians(-16))
rig.pose.bones["Clavicle_R"].rotation_euler = (0, 0, math.radians(-10))
rig.pose.bones["Arm_-1"].rotation_euler     = (math.radians(-45), math.radians(-20), math.radians(-32))
rig.pose.bones["Forearm_-1"].rotation_euler = (math.radians(-40), 0, math.radians(-12))
rig.pose.bones["Hand_-1"].rotation_euler    = (math.radians(-8),  0, math.radians(10))
for fn in ("Index", "Middle", "Ring", "Little"):
    for j in (1, 2, 3): rig.pose.bones[f"{fn}_R_{j}"].rotation_euler = (0, math.radians(28), 0)
rig.pose.bones["Arm_1"].rotation_euler      = (math.radians(-18), math.radians(14), math.radians(22))
rig.pose.bones["Forearm_1"].rotation_euler  = (math.radians(-35), 0, math.radians(14))
rig.pose.bones["Thigh_R"].rotation_euler    = (math.radians(-22), 0, math.radians(-5))
rig.pose.bones["Shin_-1"].rotation_euler    = (math.radians(22),  0, 0)
rig.pose.bones["Thigh_L"].rotation_euler    = (math.radians(20),  0, math.radians(5))
rig.pose.bones["Shin_1"].rotation_euler     = (math.radians(26),  0, 0)
rig.pose.bones["Boot_1"].rotation_euler     = (math.radians(-16), 0, 0)
rig.pose.bones["Toe_L"].rotation_euler      = (math.radians(16),  0, 0)
rig.pose.bones["Coat_0"].rotation_euler     = (math.radians(-14), 0, 0)
rig.pose.bones["Coat_7"].rotation_euler     = (math.radians(-14), 0, 0)
rig.pose.bones["Coat_3"].rotation_euler     = (math.radians(14),  0, 0)
rig.pose.bones["Coat_4"].rotation_euler     = (math.radians(14),  0, 0)

bpy.context.view_layer.update()
hand_b = rig.pose.bones["Hand_-1"]; blade_b = rig.pose.bones["Blade"]
palm_world = hand_b.head.lerp(hand_b.tail, 0.65)
target_dir = Vector((-0.32, -0.58, 0.75)).normalized()
rot_q = Vector((0, 1, 0)).rotation_difference(target_dir)
blade_b.matrix = Matrix.Translation(palm_world - target_dir * 0.10) @ rot_q.to_matrix().to_4x4()
bpy.context.view_layer.update()

shoot("PoseCheck.png", (-2.6, -5.4, 1.85), (0, -0.05, 0.96), 2.35, 920, 1320, True)
print("V4_ALL_DONE")
