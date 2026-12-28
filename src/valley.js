// South-west ferry map data for 枫隐山谷.
// This module is deliberately free of DOM and Three.js dependencies so the
// same route, ground height, guard posts and collision data drive gameplay,
// the minimap, the annotated top-down map and the Node regression checks.

export const LIMIT = 50.4

export const STREAM = { x1: -27.2, x2: -20.8, z1: -50.4, z2: 50.4 }
export const BRIDGE = { x1: -28.6, x2: -19.4, z1: -3.9, z2: 3.9, y: 0.2 }
export const WEIR = { x1: -28.6, x2: -19.4, z: 21.0, half: 1.1 }
export const FERRY = { x1: -28.6, x2: -19.4, z: 32.2, half: 1.2 }

// The visible bridge deck is 0.2m above the foot plane. Only that deck raises
// the walkable height; the old weir and shallow ferry causeway stay flush with
// their visible stone tops at y = 0.
export function heightAt(x, z) {
  if (x >= BRIDGE.x1 && x <= BRIDGE.x2 && z >= BRIDGE.z1 && z <= BRIDGE.z2) return BRIDGE.y
  return 0
}

// Every open-map guard keeps its own post, alert range and leash range.
// The south gatehouse (z = 24) is now an open colonnade, and the south fork
// sits just outside it at (0,29). The south sentry guards the far end of 枫门
// 古道 at (0,47), so the exit, gate passage and fork are all outside its
// 15.5m alert circle. The bridge pair moved from (-31,±2.6) to (-36,±2.6); the
// whole east-bank return path and the west-bank observation point stay outside
// their alert circles without shortening the global 15.5m range.
export const GUARDS = [
  { id: 'south', name: '枫门哨卫', x: 0, z: 47, yaw: Math.PI, alert: 15.5, leash: 16 },
  { id: 'westLeft', name: '寒溪左卫', x: -36, z: -2.6, yaw: Math.PI / 2, alert: 15.5, leash: 16 },
  { id: 'westRight', name: '寒溪右卫', x: -36, z: 2.6, yaw: Math.PI / 2, alert: 15.5, leash: 16 },
  { id: 'east', name: '石林刀卫', x: 32, z: 0, yaw: -Math.PI / 2, alert: 15.5, leash: 16 },
  { id: 'boss', name: '镇关使 · 玄獠', x: 0, z: -37, yaw: 0, alert: 15.5, leash: 16 },
]

// Shared with world.js. Trees keep the original values except where the south
// west lane needed a clear corridor ([-16,7] -> [-15.4,7.4], [-36,11] -> [-43,13]).
export const TREES = [
  [-10, -16, 1.23],
  [11, -16, 1.01],
  [-17, -10, 1.34],
  [16, -6, 1.31],
  [17, 12, 1.24],
  [-14, 16, 1.37],
  [7, 17, 1.29],
  [-15.4, 7.4, 0.95],
  [-8, -25, 1.06],
  [17, -23, 1.32],
  [-11, 32, 1.25],
  [12, 34, 1.18],
  [-34, -10, 1.28],
  [-43, 13, 1.22],
  [29, -15, 1.16],
  [31, 15, 1.24],
  [-16, -38, 1.32],
  [16, -38, 1.26],
]

// Shared with world.js. The two south-west monoliths were moved clear of the
// ferry approach and the bridge guard return lane.
export const ROCKS = [
  [25, -9, 4.8, 1.6],
  [28, 10, 5.5, 1.9],
  [42, -11, 6.2, 2.2],
  [41, 11, 5.2, 1.8],
  [36, -16, 4.4, 1.5],
  [35, 16, 4.9, 1.7],
  [-34, -13, 4.6, 1.8],
  [-43.5, 14.5, 5.1, 1.9],
  [-14, 34, 4.2, 1.7],
  [15, 35, 4.6, 1.8],
]

// Bamboo clumps for the observation screen and the east-bank bamboo path.
// Collision uses a small core radius per clump; the outer poles are visual.
export const BAMBOO = [
  { x: -44.5, z: 16.0, count: 7, spread: 1.0, height: 4.6, seed: 101 },
  { x: -46.5, z: 19.0, count: 6, spread: 0.9, height: 4.4, seed: 102 },
  { x: -37.0, z: 25.5, count: 5, spread: 0.8, height: 4.0, seed: 103 },
  { x: -20.55, z: 18.0, count: 4, spread: 0.5, height: 3.9, seed: 111 },
  { x: -20.5, z: 14.0, count: 4, spread: 0.5, height: 3.8, seed: 112 },
  { x: -20.45, z: 10.5, count: 4, spread: 0.5, height: 3.8, seed: 113 },
  { x: -20.4, z: 7.2, count: 4, spread: 0.5, height: 3.7, seed: 114 },
  { x: -15.55, z: 18.0, count: 5, spread: 0.55, height: 4.2, seed: 121 },
  { x: -15.5, z: 14.5, count: 5, spread: 0.55, height: 4.0, seed: 122 },
  { x: -15.5, z: 11.2, count: 4, spread: 0.5, height: 3.8, seed: 123 },
  { x: -19.4, z: 37.0, count: 4, spread: 0.55, height: 3.8, seed: 131 },
]

export const FORK_STONES = [
  { x: -6.1, z: 28.2, r: 0.4, h: 0.8 },
  { x: -6.1, z: 30.8, r: 0.4, h: 0.8 },
]

export const MAST = { x: -18.2, z: 35.8, r: 0.32, h: 4.6 }

// The two cardinal gate halls are open colonnades; these are their eight
// ground-level columns each. They keep the centre of the avenue clear while
// still blocking the camera and movement at the sides.
export const GATE_POSTS = []
for (const [center, scale] of [
  [24, 1.05],
  [-24, 1],
]) {
  for (const x of [-4.69, -2.3902, 2.3902, 4.69])
    for (const z of [-2.71, 2.71])
      GATE_POSTS.push({
        x: x * scale,
        z: center + z * scale,
        r: 0.24 * scale + 0.04,
        h: 4.6 * scale,
      })
}

// Raised south-west ground so the walkable surface at y = 0 lines up with the
// foot plane. The stream strip is deliberately left uncovered.
export const LAND = [
  { x1: -20.8, x2: -3.8, z1: 15, z2: LIMIT, color: 0x5c5742 },
  { x1: -20.8, x2: -15, z1: 3.8, z2: 15, color: 0x595440 },
  { x1: -50.4, x2: -27.2, z1: 3.8, z2: LIMIT, color: 0x58533e },
]

// Worn paths. The fork trail ends at the east ferry landing; the west-bank
// trail runs from the west landing to the observation point; the stone weir
// connects the observation point to the east-bank bamboo lane.
export const PATHS = {
  forkTrail: {
    points: [
      [-3.8, 29.25],
      [-7.2, 29.7],
      [-10.4, 30.0],
      [-13.6, 30.8],
      [-16.4, 31.5],
      [-19.0, 32.0],
      [-19.8, 32.2],
    ],
    width: 2.4,
  },
  westBank: {
    points: [
      [-28.6, 32.2],
      [-30.2, 30.4],
      [-32, 28.2],
      [-34.2, 26],
      [-36.7, 24.4],
      [-38.8, 22.6],
      [-40, 21],
    ],
    width: 2.2,
  },
  observationToWeir: {
    points: [
      [-40, 21],
      [-36, 21],
      [-32, 21],
      [-28.6, 21],
    ],
    width: 2.2,
  },
  eastBamboo: {
    points: [
      [-19.4, 21],
      [-18.8, 17.5],
      [-18.3, 14],
      [-18.2, 10.5],
      [-18.4, 7],
      [-18.2, 4.2],
    ],
    width: 1.6,
  },
  // The direct trail from the observation point to the bridge. It enters the
  // bridge pair's alert circle on purpose: the player can choose to fight here
  // or turn east onto the old weir.
  fightTrail: {
    points: [
      [-40, 21],
      [-39.2, 18.4],
      [-38.4, 15.4],
      [-37.6, 12.4],
      [-37.0, 9.6],
      [-36.6, 6.8],
      [-36.2, 4.6],
      [-34.8, 3.4],
      [-32.4, 2.8],
      [-30.4, 2.4],
    ],
    width: 1.4,
  },
}

export const AVOID_ROUTE = [
  [0, 4],
  [0, 15],
  [0, 29],
  ...PATHS.forkTrail.points,
  [-20.8, 32.2],
  [-24, 32.2],
  [-27.2, 32.2],
  ...PATHS.westBank.points,
  ...PATHS.observationToWeir.points.slice(1),
  [-27.2, 21],
  [-24, 21],
  [-20.8, 21],
  [-19.4, 21],
  ...PATHS.eastBamboo.points.slice(1),
  [-15, 0],
]

export const PLACES = [
  { name: '西南 · 南门分岔', x: 0, z: 29, r: 4.2 },
  { name: '西南 · 芦滩', x: -11.5, z: 28.5, r: 8.5 },
  { name: '西南 · 旧渡', x: -24, z: 32.2, r: 5.6 },
  { name: '西南 · 西岸观桥处', x: -40, z: 21, r: 5.2 },
  { name: '西南 · 旧石堰', x: -24, z: 21, r: 5.2 },
  { name: '西南 · 东岸竹径', x: -18.1, z: 12, r: 7.5 },
  { name: '西南 · 西门', x: -15.2, z: 0.2, r: 3.6 },
]

export function placeAt(x, z) {
  let best = null
  for (const p of PLACES) {
    const q = Math.hypot(x - p.x, z - p.z) / p.r
    if (q < 1 && (!best || q < best.q)) best = { p, q }
  }
  if (best) return best.p.name
  if (Math.abs(x) < 15 && Math.abs(z) < 15) return '中央 · 枫隐台'
  if (z > 15) return x < -3.8 ? '西南 · 芦滩旧渡' : '南 · 枫门古道'
  if (z < -15) return Math.abs(x) < 15 ? '北 · 镇关御阶' : '北 · 城墙'
  if (x < -15) return '西 · 寒溪竹桥'
  if (x > 15) return '东 · 试剑石林'
  return '枫隐山谷'
}

// ---------------------------------------------------------------------------
// Collision and camera query data
// ---------------------------------------------------------------------------
export const colliders = []
export const waterBoxes = []

function addBox(x1, z1, x2, z2, o = {}) {
  const c = { type: 'box', x1, z1, x2, z2, h: o.h ?? 1.2, base: o.base ?? 0, camera: o.camera !== false, kind: o.kind || '' }
  colliders.push(c)
  return c
}
function addCircle(x, z, r, o = {}) {
  const c = {
    type: 'circle',
    x,
    z,
    r,
    cameraR: o.cameraR ?? r,
    h: o.h ?? 4,
    base: o.base ?? 0,
    camera: o.camera !== false,
    kind: o.kind || '',
  }
  colliders.push(c)
  return c
}

// Deep water blocks walking except at the bridge, old weir and old ferry.
for (const [z1, z2] of [
  [-50.4, BRIDGE.z1],
  [BRIDGE.z2, WEIR.z - WEIR.half],
  [WEIR.z + WEIR.half, FERRY.z - FERRY.half],
  [FERRY.z + FERRY.half, 50.4],
]) {
  const c = addBox(STREAM.x1, z1, STREAM.x2, z2, { kind: 'water', camera: false, h: 0 })
  waterBoxes.push(c)
}

// Stage rail walls (the four gates stay open between ±4m).
const GATE = 4.05
addBox(-15, 14.55, -GATE, 14.99, { kind: 'rail' })
addBox(GATE, 14.55, 15, 14.99, { kind: 'rail' })
addBox(-15, -14.99, -GATE, -14.55, { kind: 'rail' })
addBox(GATE, -14.99, 15, -14.55, { kind: 'rail' })
addBox(-14.99, -15, -14.55, -GATE, { kind: 'rail' })
addBox(-14.99, GATE, -14.55, 15, { kind: 'rail' })
addBox(14.55, -15, 14.99, -GATE, { kind: 'rail' })
addBox(14.55, GATE, 14.99, 15, { kind: 'rail' })

// Bridge side rails. Both ends are open onto the west avenue and east bank.
addBox(-28.8, 3.45, -19.2, 3.75, { kind: 'bridge', base: BRIDGE.y, h: 1.0 })
addBox(-28.8, -3.75, -19.2, -3.45, { kind: 'bridge', base: BRIDGE.y, h: 1.0 })

for (const [x, z, k] of TREES) {
  addCircle(x, z, 0.52 * k + 0.1, { kind: 'tree', h: 5.4 * k })
}
for (const [x, z, mh, mr] of ROCKS) {
  addCircle(x, z, 0.78 * mr, { kind: 'rock', h: 0.95 * mh })
}
for (const c of BAMBOO) {
  // Movement only hits the small trunk core; the camera also avoids the leaf
  // canopy so dragging the lens through the grove never fills the view.
  addCircle(c.x, c.z, 0.36, { kind: 'bamboo', h: c.height, cameraR: c.spread + 0.6 })
}
for (const s of FORK_STONES) {
  addCircle(s.x, s.z, s.r, { kind: 'stone', h: s.h })
}
addCircle(MAST.x, MAST.z, MAST.r, { kind: 'mast', h: MAST.h })
for (const p of GATE_POSTS) addCircle(p.x, p.z, p.r, { kind: 'gatepost', base: -0.12, h: p.h })

const _push = { x: 0, z: 0 }
// A tiny skin keeps a character that stops tangent to a rail from being
// reported as still overlapping it after floating-point rounding.
const SKIN = 0.0005

function pushOut(x, z, r, skin = SKIN) {
  let moved = false
  for (const c of colliders) {
    if (c.type === 'box') {
      const rad = r + skin
      const cx = Math.max(c.x1, Math.min(x, c.x2))
      const cz = Math.max(c.z1, Math.min(z, c.z2))
      let dx = x - cx
      let dz = z - cz
      const d2 = dx * dx + dz * dz
      if (d2 >= rad * rad) continue
      if (d2 > 1e-10) {
        const d = Math.sqrt(d2)
        const p = rad - d
        x += (dx / d) * p
        z += (dz / d) * p
      } else {
        const l = x - c.x1
        const rr = c.x2 - x
        const t = z - c.z1
        const b = c.z2 - z
        const m = Math.min(l, rr, t, b)
        if (m === l) x = c.x1 - rad
        else if (m === rr) x = c.x2 + rad
        else if (m === t) z = c.z1 - rad
        else z = c.z2 + rad
      }
      moved = true
    } else {
      const dx = x - c.x
      const dz = z - c.z
      const rad = r + c.r + skin
      const d2 = dx * dx + dz * dz
      if (d2 >= rad * rad) continue
      const d = Math.sqrt(d2)
      if (d > 1e-9) {
        x += (dx / d) * (rad - d)
        z += (dz / d) * (rad - d)
      } else {
        x += rad
      }
      moved = true
    }
  }
  if (moved) {
    _push.x = x
    _push.z = z
    return _push
  }
  return null
}

// Continuous movement resolution. The whole frame displacement is broken into
// small steps so roll, hook and knockback cannot tunnel through a thin rail or
// a reed-bank world limit. Callers keep the returned position.
export function resolve(x0, z0, x1, z1, r = 0.34) {
  const dx = x1 - x0
  const dz = z1 - z0
  const length = Math.hypot(dx, dz)
  const steps = Math.max(1, Math.ceil(length / 0.12))
  const sx = dx / steps
  const sz = dz / steps
  let x = x0
  let z = z0
  if (pushOut(x, z, r)) {
    x = _push.x
    z = _push.z
  }
  // Each small step starts from the previous resolved position. The collision
  // result of a step is therefore kept instead of being overwritten by the next
  // interpolation point, even when a roll/hook/knockback jumps several metres
  // in one update.
  for (let i = 1; i <= steps; i++) {
    x += sx
    z += sz
    for (let n = 0; n < 3; n++) {
      if (!pushOut(x, z, r)) break
      x = _push.x
      z = _push.z
    }
  }
  return { x, z }
}

export function isBlocked(x, z, r = 0.34) {
  return !!pushOut(x, z, r, 0)
}

function segmentHitsBox(x0, z0, x1, z1, c) {
  const dx = x1 - x0
  const dz = z1 - z0
  let t0 = 0
  let t1 = 1
  for (const [p, d, lo, hi] of [
    [x0, dx, c.x1, c.x2],
    [z0, dz, c.z1, c.z2],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return false
    } else {
      let a = (lo - p) / d
      let b = (hi - p) / d
      if (a > b) [a, b] = [b, a]
      if (a > t0) t0 = a
      if (b < t1) t1 = b
      if (t0 > t1) return false
    }
  }
  return t1 >= 0 && t0 <= 1
}

export function segmentCrossesWater(x0, z0, x1, z1) {
  for (const c of waterBoxes) if (segmentHitsBox(x0, z0, x1, z1, c)) return true
  return false
}

// ---------------------------------------------------------------------------
// Camera obstruction queries. Boxes use a 3D slab test; bamboo/tree trunks are
// vertical cylinders. Water is ignored so the camera can still look over it.
// ---------------------------------------------------------------------------
export function cameraLimit(ox, oy, oz, dx, dy, dz, maxDist) {
  const M = 0.26
  let best = maxDist
  for (const c of colliders) {
    if (c.camera === false) continue
    const y1 = c.base
    const y2 = c.base + c.h
    let entry = Infinity
    if (c.type === 'box') {
      let t0 = 0
      let t1 = best
      let ok = true
      for (const [o, d, lo, hi] of [
        [ox, dx, c.x1 - M, c.x2 + M],
        [oz, dz, c.z1 - M, c.z2 + M],
        [oy, dy, y1, y2],
      ]) {
        if (Math.abs(d) < 1e-9) {
          if (o < lo || o > hi) {
            ok = false
            break
          }
        } else {
          let a = (lo - o) / d
          let b = (hi - o) / d
          if (a > b) [a, b] = [b, a]
          if (a > t0) t0 = a
          if (b < t1) t1 = b
          if (t0 > t1) {
            ok = false
            break
          }
        }
      }
      if (ok && t1 >= 0 && t0 <= best) entry = Math.max(0, t0)
    } else {
      const ex = ox - c.x
      const ez = oz - c.z
      const A = dx * dx + dz * dz
      if (A < 1e-9) continue
      const B = 2 * (ex * dx + ez * dz)
      const C = ex * ex + ez * ez - (c.cameraR + M) * (c.cameraR + M)
      const disc = B * B - 4 * A * C
      if (disc < 0) continue
      const root = Math.sqrt(disc)
      const s0 = (-B - root) / (2 * A)
      const s1 = (-B + root) / (2 * A)
      const lo = Math.max(0, s0)
      const hi = Math.min(best, s1)
      if (hi < lo) continue
      let a = lo
      let b = hi
      if (Math.abs(dy) < 1e-9) {
        if (oy < y1 || oy > y2) continue
      } else {
        let ya = (y1 - oy) / dy
        let yb = (y2 - oy) / dy
        if (ya > yb) [ya, yb] = [yb, ya]
        a = Math.max(a, ya)
        b = Math.min(b, yb)
        if (a > b) continue
      }
      entry = Math.max(0, a)
    }
    if (entry < best) best = entry
  }
  return Math.max(0, best - 0.06)
}
