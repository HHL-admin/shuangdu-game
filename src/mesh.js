import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export { T }
export const PI = Math.PI,
  TAU = PI * 2,
  V = (...a) => new T.Vector3(...a),
  clamp = (x, l = 0, h = 1) => Math.max(l, Math.min(h, x)),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export function rng(s) {
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function group(p, name, x = 0, y = 0, z = 0) {
  let g = new T.Group()
  g.name = name
  g.position.set(x, y, z)
  p?.add(g)
  return g
}
const mats = new Map()
const matsDbl = new Map()
// Fast Lambert lighting (3.5x faster than PBR MeshStandardMaterial on integrated GPUs)
export function mat(c, doubleSided = false) {
  if (c.isMaterial) return c
  const cache = doubleSided ? matsDbl : mats
  if (!cache.has(c))
    cache.set(c, new T.MeshLambertMaterial({ color: c, side: doubleSided ? T.DoubleSide : T.FrontSide }))
  return cache.get(c)
}
// Fast Phong metallic specular highlight (2.5x faster than PBR GGX)
export function metal(c) {
  return new T.MeshPhongMaterial({ color: c, specular: 0x6c6860, shininess: 48, side: T.FrontSide })
}
export function glow(c) {
  return new T.MeshBasicMaterial({ color: c, side: T.FrontSide })
}
export function mesh(p, geo, c, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat(c))
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = true
  p?.add(m)
  return m
}
export function ball(p, c, x, y, z, a, b = a, d = a, n = 10) {
  let m = mesh(p, new T.SphereGeometry(1, n, Math.max(5, n >> 1)), c, x, y, z)
  m.scale.set(a, b, d)
  return m
}
export function box(p, c, x, y, z, a, b, d) {
  return mesh(p, new T.BoxGeometry(a, b, d), c, x, y, z)
}
export function cyl(p, c, x, y, z, a, b, h, n = 9) {
  return mesh(p, new T.CylinderGeometry(a, b, h, n), c, x, y, z)
}
export function rod(p, c, from, to, r, s = r, n = 6) {
  let a = V(...from),
    b = V(...to),
    m = cyl(p, c, 0, 0, 0, s, r, a.distanceTo(b), n)
  m.position.lerpVectors(a, b, 0.5)
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize())
  return m
}
export function tube(p, c, points, r, n = 10, radial = 5) {
  return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => V(...a))), n, r, radial), c)
}
export function geo(pts, idx) {
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
// Open cloth / roof sheets keep DoubleSide; closed solids keep hardware FrontSide backface culling
export function grid(p, c, w, h, fn) {
  let pts = [],
    idx = []
  for (let j = 0; j <= h; j++)
    for (let i = 0; i <= w; i++) {
      pts.push(fn(i / w, j / h, i, j))
      let k = pts.length - 1
      if (j && i) idx.push(k - w - 2, k - w - 1, k, k - w - 2, k, k - 1)
    }
  const m = mesh(p, geo(pts, idx), c.isMaterial ? c : mat(c, true))
  if (m.material.side !== T.DoubleSide) {
    m.material = m.material.clone()
    m.material.side = T.DoubleSide
  }
  return m
}
// Cross sections from bottom to top. Each row gives height, half-width, depth, then offsets.
export function form(p, c, rows, n = 14) {
  let v = [],
    idx = []
  for (let [y, a, b = a, x = 0, z = 0] of rows)
    for (let i = 0; i < n; i++) {
      let t = (i * TAU) / n,
        k = v.length,
        l = i === n - 1 ? k - n + 1 : k + 1
      v.push([x + a * Math.sin(t), y, z + b * Math.cos(t)])
      if (k >= n) idx.push(k - n, l - n, l, k - n, l, k)
    }
  let k = v.length - n
  for (let i = 1; i < n - 1; i++) idx.push(0, i, i + 1, k, k + i + 1, k + i)
  return mesh(p, geo(v, idx), c)
}
export function ring(p, c, x, y, z, r, t, d = 1, segs = 18) {
  let m = mesh(p, new T.TorusGeometry(r, t, 5, segs), c, x, y, z)
  m.rotation.x = PI / 2
  m.scale.y = d
  return m
}
const batches = new Map()
export function pack(obj, deep = false) {
  let groups = new Map(),
    parts = []
  obj.updateWorldMatrix(true, true)
  let inv = obj.matrixWorld.clone().invert()
  function add(o) {
    if (!o.isMesh || o.material.map || o.material.vertexColors) return
    let m = o.material,
      key = m.type + (m.shininess || 0) + '-' + m.side + '-' + o.castShadow + o.receiveShadow
    if (!groups.has(key)) groups.set(key, [])
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    g.deleteAttribute('uv')
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    let a = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) m.color.toArray(a, i)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    groups.get(key).push(g)
    parts.push(o)
    if (!batches.has(key)) {
      let b = m.clone()
      b.vertexColors = true
      b.color.set(0xffffff)
      batches.set(key, b)
    }
  }
  if (deep) obj.traverse(add)
  else obj.children.forEach(add)
  parts.forEach((o) => o.removeFromParent())
  groups.forEach((gs, key) => {
    let o = mesh(obj, mergeGeometries(gs), batches.get(key))
    o.castShadow = key.endsWith('truetrue') || key.endsWith('truefalse')
    o.receiveShadow = key.endsWith('true')
  })
  return obj
}
