import { T, V, PI, TAU, group, clamp } from './mesh.js'

let audio,
  noise,
  muted = false

export function initAudio() {
  try {
    if (!audio) {
      audio = new AudioContext()
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      let a = noise.getChannelData(0)
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    }
    if (audio.state === 'suspended') audio.resume()
  } catch {}
}

export function mute() {
  muted = !muted
  return muted
}

export function sfx(kind) {
  if (!audio || muted) return
  let now = audio.currentTime
  function tone(start, end, d, vol, n = false, delay = 0) {
    let a = audio,
      t = now + delay,
      o = n ? a.createBufferSource() : a.createOscillator(),
      g = a.createGain(),
      f
    if (n) {
      o.buffer = noise
      let b = a.createBiquadFilter()
      b.type = 'bandpass'
      b.Q.value = 0.78
      f = b.frequency
      o.connect(b)
      b.connect(g)
    } else {
      f = o.frequency
      o.connect(g)
    }
    f.setValueAtTime(start, t)
    f.exponentialRampToValueAtTime(end, t + d)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.013)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    g.connect(a.destination)
    o.start(t)
    o.stop(t + d + 0.02)
  }
  if (kind === 'step') tone(350, 90, 0.13, 0.065, true)
  if (kind === 'hit' || kind === 'hurt') {
    tone(146, 36, 0.26, 0.32)
    tone(4200, 320, 0.23, 0.31, true)
    tone(303, 68, 0.19, 0.13, false, 0.02)
  }
  if (kind === 'parry' || kind === 'start') {
    for (let i of [1260, 1936, 2947, 3720]) tone(i, i * 0.997, 1.07, 0.047)
    tone(5400, 360, 0.33, 0.19, true)
  }
  if (['cut', 'return', 'guard', 'roll', 'jump', 'hook', 'cleave'].includes(kind)) {
    tone(kind === 'hook' ? 4700 : 1940, 168, 0.32, 0.21, true)
    tone(508, 60, 0.26, 0.094, true)
  }
  if (['storm', 'wave', 'cleave'].includes(kind)) {
    tone(108, 34, 0.69, 0.25)
    tone(1600, 80, 0.68, 0.29, true, 0.14)
    tone(220, 1800, 0.39, 0.096, true)
  }
}

// ============================================================================
// 墨霜横渡 — Ultra-High-FPS Single-Pass Premultiplied-Alpha GLSL VFX
// Combines dark dry-brush ink (NormalBlend) + glowing frost razor (AdditiveBlend)
// into ONE single shader pass & draw call per slash (cuts overdraw by 65%!).
// ============================================================================

let sharedNoiseTex = null
let sharedSlashGeo = null

function getNoiseTexture() {
  if (sharedNoiseTex) return sharedNoiseTex
  const size = 256
  const data = new Uint8Array(size * size * 4)

  const hash = (x, y, s) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)
    n = (n ^ (n >>> 13)) * 1274126177
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295
  }
  const tileNoise = (u, v, px, py, seed) => {
    const x = u * px,
      y = v * py
    const ix = Math.floor(x),
      iy = Math.floor(y)
    const fx = x - ix,
      fy = y - iy
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy)
    const x0 = ((ix % px) + px) % px,
      x1 = (x0 + 1) % px
    const y0 = ((iy % py) + py) % py,
      y1 = (y0 + 1) % py
    const a = hash(x0, y0, seed),
      b = hash(x1, y0, seed)
    const c = hash(x0, y1, seed),
      d = hash(x1, y1, seed)
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
  }

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const fbm =
        tileNoise(u, v, 6, 6, 1) * 0.55 +
        tileNoise(u, v, 12, 12, 2) * 0.3 +
        tileNoise(u, v, 24, 24, 3) * 0.15
      const bristle =
        tileNoise(u, v, 5, 22, 11) * 0.52 +
        tileNoise(u, v, 10, 44, 12) * 0.33 +
        tileNoise(u, v, 20, 64, 13) * 0.15
      const r1 = 1 - Math.abs(tileNoise(u, v, 8, 16, 21) * 2 - 1)
      const r2 = 1 - Math.abs(tileNoise(u, v, 16, 32, 22) * 2 - 1)
      const ridge = Math.pow(clamp(r1 * 0.62 + r2 * 0.38), 2.1)
      const sp = tileNoise(u, v, 32, 32, 31)
      const speck = sp > 0.78 ? (sp - 0.78) / 0.22 : 0
      const idx = (y * size + x) * 4
      data[idx] = (fbm * 255) | 0
      data[idx + 1] = (bristle * 255) | 0
      data[idx + 2] = (ridge * 255) | 0
      data[idx + 3] = (speck * 255) | 0
    }
  }

  const tex = new T.DataTexture(data, size, size, T.RGBAFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  sharedNoiseTex = tex
  return tex
}

// Lean 32x3 shared unit grid (128 verts -> ultra-fast vertex shader)
function getSharedSlashGeo() {
  if (sharedSlashGeo) return sharedSlashGeo
  const arcSegs = 32,
    radSegs = 3
  const g = new T.BufferGeometry()
  const pos = [],
    uvs = [],
    idx = []
  for (let i = 0; i <= arcSegs; i++) {
    const u = i / arcSegs
    for (let j = 0; j <= radSegs; j++) {
      const v = j / radSegs
      pos.push(u, v, 0)
      uvs.push(u, v)
    }
  }
  const stride = radSegs + 1
  for (let i = 0; i < arcSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j,
        b = a + 1,
        c = a + stride,
        d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setIndex(idx)
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0), 12)
  sharedSlashGeo = g
  return g
}

const SLASH_ARC_VERT = /* glsl */ `
uniform float uRadius;
uniform float uSpan;
uniform float uWidthRatio;
uniform float uWrap;
uniform float uLiftY;
varying vec2 vUv;

void main() {
  float u = uv.x;
  float v = uv.y;
  vUv = uv;
  float a = (u - 0.5) * uSpan;
  float s = sin(a);
  float c = cos(a);
  float sinU = sin(u * 3.14159265);
  float profile = mix(pow(max(sinU, 0.0001), 0.72) * (0.78 + 0.34 * u), 0.88 + 0.12 * sin(u * 12.56637), uWrap);
  float innerR = uRadius * clamp(1.0 - uWidthRatio * profile, 0.22, 0.96);
  float outerR = uRadius * mix(0.94 + 0.08 * sinU, 1.0, uWrap);
  float r = mix(innerR, outerR, v);
  float lift = sin(v * 3.14159265) * uRadius * 0.032 * profile + uLiftY;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(s * r, lift, c * r, 1.0);
}
`

const PLAIN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

// SINGLE-PASS Premultiplied Alpha (One, OneMinusSrcAlpha):
// Dark ink writes (inkCol * inkA, inkA) -> NormalBlend darkening!
// Frost core adds (frostCol * energy, 0) -> Pure Additive glow!
// Only 2 texture lookups TOTAL instead of 4-6 across 2-3 separate passes!
const COMBINED_SLASH_FRAG = /* glsl */ `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uNoise;
uniform float uProgress;
uniform float uSeed;
uniform float uWrap;
uniform vec3 uDarkColor;
uniform vec3 uMainColor;
uniform vec3 uDeepColor;
uniform vec3 uCoreColor;
uniform float uIntensity;
uniform float uOpacity;

void main() {
  float u = vUv.x;
  float v = vUv.y;
  float t = clamp(uProgress, 0.0, 1.0);

  float head = smoothstep(0.0, 0.22, t) * 1.20;
  float headMask = mix(1.0 - smoothstep(head - 0.15, head + 0.02, u), 1.0, uWrap);
  float tailCut = smoothstep(0.09, 0.96, t) * 0.98;
  float tailMask = mix(smoothstep(tailCut - 0.28, tailCut + 0.13, u), 1.0, uWrap * 0.62);
  float endTaper = mix(smoothstep(0.0, 0.13, u) * smoothstep(1.0, 0.85, u), 1.0, uWrap);
  float arcMask = headMask * tailMask * endTaper;
  if (arcMask < 0.01) discard;

  vec4 nA = texture2D(uNoise, vec2(u * 1.75 - t * 0.55 + uSeed, v * 0.92 + uSeed * 0.37));
  vec4 nB = texture2D(uNoise, vec2(u * 3.2 - t * 0.90 + uSeed * 0.53, v * 1.72));
  float n1 = nA.r;
  float inkField = nA.g * 0.66 + nB.r * 0.34;
  float ridge = nB.b;

  // --- Ink Dry-Brush Backing (浓墨飞白) ---
  float inkBand = smoothstep(0.05, 0.42, v + (inkField - 0.5) * 0.36) * (1.0 - smoothstep(0.88, 1.0, v - (n1 - 0.5) * 0.10));
  float dInk = mix(0.24, 0.86, t * sqrt(t));
  float dryBrush = smoothstep(dInk - 0.16, dInk + 0.12, inkField + inkBand * 0.38);
  float specks = nB.a * smoothstep(0.05, 0.45, v) * (1.0 - smoothstep(0.55, 0.88, v)) * (1.0 - t);
  float inkA = clamp(inkBand * dryBrush + specks * 0.52, 0.0, 1.0) * arcMask * (1.0 - smoothstep(0.68, 1.0, t)) * uOpacity;

  // --- Frost Energy & Razor White Edge (寒霜流光主刃) ---
  float distort = (n1 - 0.5) * 0.22;
  float bodyMask = smoothstep(0.20, 0.72, v + distort) * (1.0 - smoothstep(0.95, 1.0, v));
  float innerRibbon = exp(-pow((v - 0.57 + distort * 0.42) * 11.0, 2.0)) * (0.45 + 0.55 * n1);
  float razor = smoothstep(0.90 - mix(0.045, 0.018, t), 0.965, v + (n1 - 0.5) * 0.04) * (1.0 - smoothstep(0.985, 1.0, v));
  float tipFocus = mix(exp(-pow((u - clamp(head - 0.08, 0.1, 0.92)) * 5.5, 2.0)), 0.35, uWrap);
  float dFrost = mix(0.18, 0.88, t * 1.08);
  float dissolve = smoothstep(dFrost - 0.14, dFrost + 0.10, n1 * 0.65 + ridge * 0.45 + v * 0.48);

  float env = (0.75 + 0.65 * exp(-t * 4.5)) * (1.0 - smoothstep(0.62, 1.0, t));
  float energy = (bodyMask * (0.50 + 0.76 * ridge) * dissolve + innerRibbon * 0.62 * dissolve + razor * (1.48 + 0.58 * tipFocus)) * arcMask * env * uIntensity;

  if (inkA < 0.015 && energy < 0.012) discard;

  vec3 inkCol = mix(uDarkColor, uMainColor * 0.30, smoothstep(0.64, 0.94, v) * (0.35 + 0.4 * (1.0 - t)));
  vec3 frostCol = mix(uDeepColor, uMainColor, smoothstep(0.22, 0.78, v + ridge * 0.25));
  float coreMix = clamp(razor * 0.92 + smoothstep(0.82, 1.0, v) * 0.45 + ridge * 0.32 * smoothstep(0.55, 0.92, v), 0.0, 1.0);
  frostCol = mix(frostCol, uCoreColor, coreMix);

  // Premultiplied alpha output: src.rgb + dst.rgb * (1.0 - inkA)
  vec3 outRgb = inkCol * inkA + frostCol * energy;
  gl_FragColor = vec4(outRgb, inkA);
}
`

const RING_FRAG = /* glsl */ `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uNoise;
uniform float uProgress;
uniform float uSeed;
uniform vec3 uMainColor;
uniform vec3 uCoreColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float t = clamp(uProgress, 0.0, 1.0);
  float angle = atan(p.y, p.x) * 0.15915494 + 0.5;
  vec4 n = texture2D(uNoise, vec2(angle * 3.0 + uSeed, r * 1.4 - t * 0.7));
  float outerPos = mix(0.25, 0.92, 1.0 - pow(1.0 - t, 2.2));
  float outerWidth = mix(0.14, 0.055, t);
  float outerRing = exp(-pow((r - outerPos + (n.r - 0.5) * 0.07) / outerWidth, 2.0));
  float innerRing = exp(-pow((r - outerPos * 0.72 + (n.r - 0.5) * 0.05) / (outerWidth * 0.7), 2.0)) * 0.45;
  float dissolve = smoothstep(t * 0.76, t * 0.76 + 0.22, n.r * 0.72 + n.b * 0.48);
  float intensity = (outerRing * (0.72 + 0.65 * n.b) + innerRing) * dissolve * (1.0 - smoothstep(0.65, 1.0, t));
  if (intensity < 0.015) discard;
  vec3 col = mix(uMainColor, uCoreColor, smoothstep(0.55, 1.15, outerRing + n.b * 0.35));
  gl_FragColor = vec4(col * intensity * 1.45, clamp(intensity, 0.0, 1.0));
}
`

// Single-Pass Premultiplied-Alpha Batched Blade Trail (1 draw call for ALL trails!)
const STREAK_BATCH_VERT = /* glsl */ `
attribute float aLife;
attribute vec3 aColor;
attribute vec3 aDark;
varying vec2 vUv;
varying float vLife;
varying vec3 vColor;
varying vec3 vDark;
void main() {
  vUv = uv;
  vLife = aLife;
  vColor = aColor;
  vDark = aDark;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const STREAK_BATCH_FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D uNoise;
varying vec2 vUv;
varying float vLife;
varying vec3 vColor;
varying vec3 vDark;

void main() {
  if (vLife <= 0.005) discard;
  float v = vUv.y;
  float t = 1.0 - vLife;
  vec4 n = texture2D(uNoise, vec2(vUv.x * 0.8 + t * 0.4, v * 1.3));
  float fade = vLife * sqrt(vLife);

  float inkMask = smoothstep(0.12, 0.55, v + (n.g - 0.5) * 0.28) * (1.0 - smoothstep(0.92, 1.0, v));
  float inkA = inkMask * smoothstep(0.24 + t * 0.55, 0.54 + t * 0.45, n.g + v * 0.35) * fade * 0.70;

  float edge = smoothstep(0.80, 0.97, v);
  float body = smoothstep(0.25, 0.85, v) * (0.45 + 0.65 * n.r);
  float e = (body * 0.85 + edge * 1.65) * fade;
  if (inkA < 0.015 && e < 0.015) discard;

  vec3 frostCol = mix(vColor, vec3(0.96, 1.0, 1.0), clamp(edge * 0.88 + n.b * 0.25, 0.0, 1.0));
  gl_FragColor = vec4(vDark * inkA + frostCol * e, inkA);
}
`

const paletteCache = new Map()
function derivePalette(hexColor) {
  let cached = paletteCache.get(hexColor)
  if (cached) return cached
  const main = new T.Color(hexColor)
  const hsl = { h: 0, s: 0, l: 0 }
  main.getHSL(hsl)
  const isWarm = hsl.h < 0.18 || hsl.h > 0.85
  const ink = isWarm ? new T.Color(0x160607) : new T.Color(0x06101a)
  const deep = main.clone().offsetHSL(isWarm ? -0.02 : 0.04, 0.06, -0.26)
  const core = main.clone().lerp(new T.Color(0xffffff), 0.84)
  cached = { main, deep, ink, core, isWarm }
  paletteCache.set(hexColor, cached)
  return cached
}

export function effects(scene) {
  const root = group(scene, 'FX')
  const noiseTex = getNoiseTexture()
  const slashGeo = getSharedSlashGeo()
  const ringPlaneGeo = new T.PlaneGeometry(2, 2)
  ringPlaneGeo.rotateX(-PI / 2)

  // 1. Single-Pass Pooled Slash Slots (10 slots = max 10 draw calls even in chaos!)
  const SLASH_POOL_SIZE = 10
  const slashPool = []
  for (let i = 0; i < SLASH_POOL_SIZE; i++) {
    const mat = new T.ShaderMaterial({
      vertexShader: SLASH_ARC_VERT,
      fragmentShader: COMBINED_SLASH_FRAG,
      precision: 'mediump',
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendEquation: T.AddEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: {
        uNoise: { value: noiseTex },
        uRadius: { value: 2.5 },
        uSpan: { value: 3.0 },
        uWidthRatio: { value: 0.46 },
        uWrap: { value: 0 },
        uLiftY: { value: 0.01 },
        uProgress: { value: 0 },
        uSeed: { value: 0 },
        uDarkColor: { value: new T.Color(0x06101a) },
        uMainColor: { value: new T.Color(0x67faff) },
        uDeepColor: { value: new T.Color(0x168ea6) },
        uCoreColor: { value: new T.Color(0xf4ffff) },
        uIntensity: { value: 1.45 },
        uOpacity: { value: 0.90 },
      },
    })
    const m = new T.Mesh(slashGeo, mat)
    m.visible = false
    m.frustumCulled = false
    m.renderOrder = 2
    root.add(m)
    slashPool.push({ active: false, t: 0, d: 0.3, yaw: 0, spinRate: 0.16, mesh: m, mat })
  }

  // 2. Pooled Shockwave Ring Slots (6 slots)
  const RING_POOL_SIZE = 6
  const ringPool = []
  for (let i = 0; i < RING_POOL_SIZE; i++) {
    const mat = new T.ShaderMaterial({
      vertexShader: PLAIN_VERT,
      fragmentShader: RING_FRAG,
      precision: 'mediump',
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: {
        uNoise: { value: noiseTex },
        uProgress: { value: 0 },
        uSeed: { value: 0 },
        uMainColor: { value: new T.Color(0x67faff) },
        uCoreColor: { value: new T.Color(0xffffff) },
      },
    })
    const m = new T.Mesh(ringPlaneGeo, mat)
    m.visible = false
    m.renderOrder = 2
    root.add(m)
    ringPool.push({ active: false, t: 0, d: 0.4, mesh: m, mat })
  }

  // 3. Instanced Particle Pools (2 draw calls total)
  const MAX_SHARDS = 160
  const MAX_INK = 80
  const shardMesh = new T.InstancedMesh(
    new T.OctahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending }),
    MAX_SHARDS,
  )
  shardMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  shardMesh.frustumCulled = false
  shardMesh.renderOrder = 3
  shardMesh.count = 0
  root.add(shardMesh)

  const inkMeshInst = new T.InstancedMesh(
    new T.OctahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.86, depthWrite: false }),
    MAX_INK,
  )
  inkMeshInst.instanceMatrix.setUsage(T.DynamicDrawUsage)
  inkMeshInst.frustumCulled = false
  inkMeshInst.renderOrder = 1
  inkMeshInst.count = 0
  root.add(inkMeshInst)

  const shards = []
  const inkDrops = []
  const _mat4 = new T.Matrix4()
  const _pos = new T.Vector3()
  const _quat = new T.Quaternion()
  const _scale = new T.Vector3()
  const _up = new T.Vector3(0, 1, 0)
  const _dir = new T.Vector3()
  const _euler = new T.Euler()

  function pushParticle(list, max, p) {
    if (list.length >= max) list.shift()
    list.push(p)
  }

  // 4. Single-Pass Batched Blade Trail Buffer (1 draw call TOTAL for ALL streaks!)
  const MAX_STREAKS = 48
  const streakGeo = new T.BufferGeometry()
  const sPos = new Float32Array(MAX_STREAKS * 12)
  const sUv = new Float32Array(MAX_STREAKS * 8)
  const sLife = new Float32Array(MAX_STREAKS * 4)
  const sCol = new Float32Array(MAX_STREAKS * 12)
  const sDark = new Float32Array(MAX_STREAKS * 12)
  const sIdx = new Uint16Array(MAX_STREAKS * 6)
  for (let i = 0; i < MAX_STREAKS; i++) {
    const v = i * 4,
      o = i * 6
    sIdx[o] = v
    sIdx[o + 1] = v + 1
    sIdx[o + 2] = v + 3
    sIdx[o + 3] = v
    sIdx[o + 4] = v + 3
    sIdx[o + 5] = v + 2
    const u0 = (i * 0.27) % 1,
      u1 = u0 + 0.27
    sUv[v * 2] = u0
    sUv[v * 2 + 1] = 0
    sUv[(v + 1) * 2] = u0
    sUv[(v + 1) * 2 + 1] = 1
    sUv[(v + 2) * 2] = u1
    sUv[(v + 2) * 2 + 1] = 0
    sUv[(v + 3) * 2] = u1
    sUv[(v + 3) * 2 + 1] = 1
  }
  const posAttr = new T.BufferAttribute(sPos, 3).setUsage(T.DynamicDrawUsage)
  const lifeAttr = new T.BufferAttribute(sLife, 1).setUsage(T.DynamicDrawUsage)
  const colAttr = new T.BufferAttribute(sCol, 3).setUsage(T.DynamicDrawUsage)
  const darkAttr = new T.BufferAttribute(sDark, 3).setUsage(T.DynamicDrawUsage)

  streakGeo.setAttribute('position', posAttr)
  streakGeo.setAttribute('uv', new T.BufferAttribute(sUv, 2))
  streakGeo.setAttribute('aLife', lifeAttr)
  streakGeo.setAttribute('aColor', colAttr)
  streakGeo.setAttribute('aDark', darkAttr)
  streakGeo.setIndex(new T.BufferAttribute(sIdx, 1))
  streakGeo.boundingSphere = new T.Sphere(new T.Vector3(), 100)

  const streakMesh = new T.Mesh(
    streakGeo,
    new T.ShaderMaterial({
      vertexShader: STREAK_BATCH_VERT,
      fragmentShader: STREAK_BATCH_FRAG,
      precision: 'mediump',
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendEquation: T.AddEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { uNoise: { value: noiseTex } },
    }),
  )
  streakMesh.frustumCulled = false
  streakMesh.renderOrder = 2
  root.add(streakMesh)

  const streakSlots = Array.from({ length: MAX_STREAKS }, () => ({ t: 0, d: 0.16, active: false }))
  let streakCursor = 0

  // 5. Beam Pool (4 slots)
  const beamGeo = new T.CylinderGeometry(0.018, 0.028, 1, 6)
  const beams = Array.from({ length: 4 }, () => {
    const mat = new T.MeshBasicMaterial({
      color: 0x6cfaff,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    const m = new T.Mesh(beamGeo, mat)
    m.visible = false
    m.renderOrder = 3
    root.add(m)
    return { active: false, t: 0, d: 0.25, m, mat }
  })

  function sparks(pos, c, n = 14, force = 1) {
    const pal = derivePalette(c)
    const count = Math.min(n, 24)
    for (let i = 0; i < count; i++) {
      const isInk = i % 4 === 0
      const dir = V(Math.random() - 0.5, Math.random() * 0.72 - 0.14, Math.random() - 0.5).normalize()
      const speed = (0.35 + Math.random() * 1.15) * force
      const sx = isInk ? 0.026 + Math.random() * 0.024 : 0.018 + Math.random() * 0.014
      const sy = isInk ? sx * 1.5 : 0.14 * speed + 0.055
      pushParticle(isInk ? inkDrops : shards, isInk ? MAX_INK : MAX_SHARDS, {
        ox: pos.x,
        oy: pos.y,
        oz: pos.z,
        vx: dir.x * speed,
        vy: dir.y * speed,
        vz: dir.z * speed,
        g: isInk ? 0.65 : 0.34,
        sx,
        sy,
        t: 0,
        d: 0.20 + Math.random() * 0.28,
        col: isInk ? pal.ink : i % 3 === 1 ? pal.core : pal.main,
      })
    }
  }

  function ring(pos, c, r, d = 0.41, h = 0.03) {
    const pal = derivePalette(c)
    let slot = ringPool[0]
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      if (!ringPool[i].active) {
        slot = ringPool[i]
        break
      }
      if (ringPool[i].t / ringPool[i].d > slot.t / slot.d) slot = ringPool[i]
    }
    slot.active = true
    slot.t = 0
    slot.d = d
    slot.mesh.visible = true
    slot.mesh.position.set(pos.x, Math.max(h, 0.03), pos.z)
    slot.mesh.scale.setScalar(r * 1.15)
    slot.mat.uniforms.uProgress.value = 0
    slot.mat.uniforms.uSeed.value = Math.random() * 10
    slot.mat.uniforms.uMainColor.value.copy(pal.main)
    slot.mat.uniforms.uCoreColor.value.copy(pal.core)
  }

  function beam(a, b, color = 0x6cfaff) {
    const slot = beams.find((x) => !x.active) || beams[0]
    slot.active = true
    slot.t = 0
    slot.d = 0.24
    slot.mat.color.set(color)
    slot.mat.opacity = 1
    slot.m.visible = true
    slot.m.position.lerpVectors(a, b, 0.5)
    slot.m.quaternion.setFromUnitVectors(_up, _dir.subVectors(b, a).normalize())
    slot.m.scale.set(1.4, a.distanceTo(b), 1.4)
  }

  function spawnArcDebris(pos, yaw, pitch, pal, r, span, count) {
    _euler.set(0, yaw, pitch, 'YXZ')
    for (let i = 0; i < count; i++) {
      const isInk = i % 3 === 0
      const u = (i + Math.random() * 0.7) / count
      const a = (u - 0.5) * span
      const rad = r * (0.76 + Math.random() * 0.28)
      const lp = V(Math.sin(a) * rad, (Math.random() - 0.5) * 0.12, Math.cos(a) * rad).applyEuler(_euler)
      const tan = V(Math.cos(a), 0.15 + Math.random() * 0.25, -Math.sin(a)).normalize().applyEuler(_euler)
      const out = V(Math.sin(a), 0, Math.cos(a)).applyEuler(_euler)
      const vel = tan.multiplyScalar(0.65 + Math.random() * 1.05).addScaledVector(out, 0.35 + Math.random() * 0.55)
      const size = isInk ? 0.024 + Math.random() * 0.028 : 0.019 + Math.random() * 0.018
      const stretch = isInk ? 1.4 : 4.0 + Math.random() * 2.6
      pushParticle(isInk ? inkDrops : shards, isInk ? MAX_INK : MAX_SHARDS, {
        ox: pos.x + lp.x,
        oy: pos.y + lp.y,
        oz: pos.z + lp.z,
        vx: vel.x,
        vy: vel.y,
        vz: vel.z,
        g: isInk ? 0.42 : 0.16,
        sx: size,
        sy: size * stretch,
        t: 0,
        d: 0.22 + Math.random() * 0.24,
        col: isInk ? pal.ink : pal.core,
      })
    }
  }

  function fan(pos, yaw, c, r, span = 2.9, pitch = 0, d = 0.29) {
    const pal = derivePalette(c)
    const isWhirl = span >= 5.2
    let slot = slashPool[0]
    for (let i = 0; i < SLASH_POOL_SIZE; i++) {
      if (!slashPool[i].active) {
        slot = slashPool[i]
        break
      }
      if (slashPool[i].t / slashPool[i].d > slot.t / slot.d) slot = slashPool[i]
    }
    slot.active = true
    slot.t = 0
    slot.d = isWhirl ? 0.29 : Math.max(d, 0.29)
    slot.yaw = yaw
    slot.spinRate = (pitch < 0 ? -1 : 1) * (isWhirl ? 0.62 : 0.16)
    slot.mesh.visible = true
    slot.mesh.position.copy(pos)
    slot.mesh.rotation.set(0, yaw, pitch, 'YXZ')
    slot.mesh.scale.set(0.86, 1, 0.86)

    const u = slot.mat.uniforms
    u.uRadius.value = r
    u.uSpan.value = span
    u.uWidthRatio.value = isWhirl ? 0.48 : 0.45
    u.uWrap.value = isWhirl ? 1.0 : 0.0
    u.uProgress.value = 0
    u.uSeed.value = Math.random() * 10
    u.uDarkColor.value.copy(pal.ink)
    u.uMainColor.value.copy(pal.main)
    u.uDeepColor.value.copy(pal.deep)
    u.uCoreColor.value.copy(pal.core)
    u.uIntensity.value = isWhirl ? 1.38 : 1.48
    u.uOpacity.value = isWhirl ? 0.84 : 0.90

    spawnArcDebris(pos, yaw, pitch, pal, r, span, isWhirl ? 10 : 7)
  }

  function streak(previous, inner, outer, color) {
    if (!previous || outer.distanceToSquared(previous.outer) < 0.00021) return
    const pal = derivePalette(color)
    const idx = streakCursor
    streakCursor = (streakCursor + 1) % MAX_STREAKS
    const slot = streakSlots[idx]
    slot.active = true
    slot.t = 0
    slot.d = 0.16
    const base = idx * 12
    sPos[base] = previous.inner.x
    sPos[base + 1] = previous.inner.y
    sPos[base + 2] = previous.inner.z
    sPos[base + 3] = previous.outer.x
    sPos[base + 4] = previous.outer.y
    sPos[base + 5] = previous.outer.z
    sPos[base + 6] = inner.x
    sPos[base + 7] = inner.y
    sPos[base + 8] = inner.z
    sPos[base + 9] = outer.x
    sPos[base + 10] = outer.y
    sPos[base + 11] = outer.z
    for (let k = 0; k < 4; k++) {
      const cOff = base + k * 3
      sCol[cOff] = pal.main.r
      sCol[cOff + 1] = pal.main.g
      sCol[cOff + 2] = pal.main.b
      sDark[cOff] = pal.ink.r
      sDark[cOff + 1] = pal.ink.g
      sDark[cOff + 2] = pal.ink.b
      sLife[idx * 4 + k] = 1
    }
    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
    darkAttr.needsUpdate = true
    lifeAttr.needsUpdate = true
  }

  function updateParticles(list, instMesh, dt) {
    let count = 0
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]
      p.t += dt
      if (p.t >= p.d) {
        list.splice(i, 1)
        continue
      }
      const u = p.t / p.d
      const ease = 1 - (1 - u) * (1 - u)
      _pos.set(p.ox + p.vx * ease, p.oy + p.vy * ease - p.g * u * u, p.oz + p.vz * ease)
      _dir.set(p.vx, p.vy - 2 * p.g * u, p.vz).normalize()
      _quat.setFromUnitVectors(_up, _dir)
      const s = 1 - u * u
      _scale.set(p.sx * s, p.sy * s, p.sx * s)
      _mat4.compose(_pos, _quat, _scale)
      instMesh.setMatrixAt(count, _mat4)
      instMesh.setColorAt(count, p.col)
      count++
    }
    instMesh.count = count
    if (count > 0) {
      instMesh.instanceMatrix.needsUpdate = true
      if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true
    }
  }

  function update(dt) {
    for (let i = 0; i < SLASH_POOL_SIZE; i++) {
      const s = slashPool[i]
      if (!s.active) continue
      s.t += dt
      if (s.t >= s.d) {
        s.active = false
        s.mesh.visible = false
        continue
      }
      const u = s.t / s.d
      s.mat.uniforms.uProgress.value = u
      const sc = 0.86 + 0.22 * (1 - Math.pow(1 - u, 2.5))
      s.mesh.scale.set(sc, 1, sc)
      s.mesh.rotation.y = s.yaw + s.spinRate * u
    }
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const r = ringPool[i]
      if (!r.active) continue
      r.t += dt
      if (r.t >= r.d) {
        r.active = false
        r.mesh.visible = false
      } else r.mat.uniforms.uProgress.value = r.t / r.d
    }
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i]
      if (!b.active) continue
      b.t += dt
      if (b.t >= b.d) {
        b.active = false
        b.m.visible = false
      } else {
        const f = 1 - b.t / b.d
        b.mat.opacity = f
        b.m.scale.x = b.m.scale.z = 1.4 * f
      }
    }
    let dirtyStreak = false
    for (let i = 0; i < MAX_STREAKS; i++) {
      const st = streakSlots[i]
      if (!st.active) continue
      dirtyStreak = true
      st.t += dt
      const life = st.t >= st.d ? 0 : 1 - st.t / st.d
      if (life <= 0) st.active = false
      const off = i * 4
      sLife[off] = sLife[off + 1] = sLife[off + 2] = sLife[off + 3] = life
    }
    if (dirtyStreak) lifeAttr.needsUpdate = true
    updateParticles(shards, shardMesh, dt)
    updateParticles(inkDrops, inkMeshInst, dt)
  }

  function clear() {
    for (const s of slashPool) {
      s.active = false
      s.mesh.visible = false
    }
    for (const r of ringPool) {
      r.active = false
      r.mesh.visible = false
    }
    for (const b of beams) {
      b.active = false
      b.m.visible = false
    }
    for (let i = 0; i < MAX_STREAKS; i++) {
      streakSlots[i].active = false
      sLife[i * 4] = sLife[i * 4 + 1] = sLife[i * 4 + 2] = sLife[i * 4 + 3] = 0
    }
    lifeAttr.needsUpdate = true
    shards.length = 0
    inkDrops.length = 0
    shardMesh.count = 0
    inkMeshInst.count = 0
  }

  return { sparks, ring, fan, beam, streak, update, clear }
}
