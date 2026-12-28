import {bladeSteps,bevel,bladeZ} from './edge.js'
import {
  T,
  PI,
  TAU,
  group,
  metal,
  glow,
  mesh,
  geo,
  ball,
  box,
  cyl,
  rod,
  tube,
  grid,
  form,
  ring,
  pack,
} from './mesh.js'

// ============================================================================
// 《霜渡》真人比例武侠建模 (AGY-01 写实沈砚样板 + 兼容敌人基线)
// 100% compatible with original warrior(type) return contract & export.js GLTF
// ============================================================================
import {bindHero} from './rig.js'

// Asymmetric anatomical lofting helper:
// Each row is [y, rx, zFront, zBack, ox=0, oz=0, opts={}]
// opts supports: spine (back furrow), chest (front groove), flatFront, flatBack, pleats, pinchX
function sculpt(p, c, rows, n = 18) {
  const v = [],
    idx = []
  for (let r = 0; r < rows.length; r++) {
    const [y, rx, zf, zb = zf, ox = 0, oz = 0, o = null] = rows[r]
    for (let i = 0; i < n; i++) {
      const t = (i * TAU) / n
      const sn = Math.sin(t),
        cs = Math.cos(t)
      let x = rx * sn
      let z = (cs >= 0 ? zf : zb) * cs
      if (o) {
        if (o.spine && cs < -0.2) {
          const bk = (-cs - 0.2) / 0.8
          // Subtle scapular / gluteal fullness beside a central spinal furrow
          const furrow = Math.exp(-Math.pow(sn * 3.4, 2))
          const mound = Math.exp(-Math.pow((Math.abs(sn) - 0.52) * 3.2, 2))
          z += o.spine * bk * (furrow * 0.9 - mound * 0.48)
        }
        if (o.chest && cs > 0.25) {
          const fr = (cs - 0.25) / 0.75
          const stern = Math.exp(-Math.pow(sn * 4.0, 2))
          const pec = Math.exp(-Math.pow((Math.abs(sn) - 0.5) * 3.2, 2))
          z += o.chest * fr * (pec * 0.7 - stern * 0.45)
        }
        if (o.flatFront && cs > 0.35) {
          z -= o.flatFront * Math.pow((cs - 0.35) / 0.65, 1.5)
        }
        if (o.pleats) {
          const wave = Math.sin(t * (o.pleatFreq || 8)) * o.pleats
          x += sn * wave
          z += cs * wave * 0.85
        }
        if (o.square && Math.abs(sn) > 0.3 && Math.abs(cs) > 0.3) {
          const sq = 1 + o.square * Math.pow(Math.abs(sn * cs), 1.4)
          x *= sq
          z *= sq
        }
      }
      const k = v.length
      const l = i === n - 1 ? k - n + 1 : k + 1
      v.push([ox + x, y, oz + z])
      if (r > 0) idx.push(k - n, l - n, l, k - n, l, k)
    }
  }
  const k = v.length - n
  for (let i = 1; i < n - 1; i++) idx.push(0, i, i + 1, k, k + i + 1, k + i)
  return mesh(p, geo(v, idx), c)
}

function sheen(c, shininess = 18, spec = 0x453e38) {
  return new T.MeshPhongMaterial({ color: c, specular: spec, shininess, side: T.FrontSide })
}

function buildShenYan() {
  const root = group(null, 'ShenYan'),
    hip = group(root, 'Hips', 0, 0.99, 0),
    body = group(hip, 'Spine', 0, 0.03, 0),
    chest = group(body, 'Chest', 0, 0.25, 0),
    head = group(chest, 'Head', 0, 0.34, 0.014)

  // Grounded martial-arts realistic palette (matte cloth, oiled leather, burnished iron, muted brass)
  const ink = 0x151a24,
    black = 0x0e1017,
    hair = 0x14131a,
    skin = 0xc28a6c,
    skinShade = 0xa77056,
    robe = 0x1b3e49,
    robeLight = 0x26525f,
    robeDark = 0x132c35,
    trouser = 0x181d26,
    red = 0xb32424,
    silk = 0xd63a27,
    sclera = 0xdad4c9
  const leather = sheen(0x362825, 14, 0x473932),
    leatherWorn = sheen(0x4b3831, 22, 0x5c4a3e),
    iron = new T.MeshPhongMaterial({ color: 0x242e3a, specular: 0x5d6875, shininess: 42, side: T.FrontSide }),
    steel = new T.MeshPhongMaterial({ color: 0x465466, specular: 0x7c8a98, shininess: 56, side: T.FrontSide }),
    bronze = new T.MeshPhongMaterial({ color: 0x87623c, specular: 0x7a6548, shininess: 40, side: T.FrontSide }),
    brass = new T.MeshPhongMaterial({ color: 0xb69054, specular: 0x8c7754, shininess: 48, side: T.FrontSide }),
    pale = metal(0xeef2f5),
    frostEdge = new T.MeshPhongMaterial({ color: 0x9ec9cf, specular: 0xd8f5f8, shininess: 78, side: T.FrontSide }),
    eyeIris = new T.MeshPhongMaterial({ color: 0x181414, specular: 0xffffff, shininess: 140, side: T.FrontSide })

  const limbs = [],
    flaps = [],
    tails = []

  function band(p, c, y, w, d, h, x = 0, z = 0, n = 16) {
    return form(
      p,
      c,
      [
        [y - h / 2, w, d, x, z],
        [y + h / 2, w, d, x, z],
      ],
      n,
    )
  }

  // ==========================================================================
  // 1. PELVIS / HIPS (Anatomical iliac crest + gluteal curve + thigh sockets)
  // ==========================================================================
  sculpt(
    hip,
    trouser,
    [
      [-0.115, 0.132, 0.088, 0.098, 0, -0.002, { spine: 0.01 }],
      [-0.055, 0.154, 0.101, 0.111, 0, -0.004, { spine: 0.012, flatFront: 0.008 }],
      [0.01, 0.15, 0.101, 0.106, 0, -0.002, { spine: 0.009 }],
      [0.062, 0.14, 0.096, 0.099, 0, 0, { spine: 0.007 }],
    ],
    18,
  )

  // ==========================================================================
  // 2. LOWER TORSO / WAIST (Lumbar lordosis + oblique taper + layered belt)
  // ==========================================================================
  sculpt(
    body,
    robe,
    [
      [-0.015, 0.144, 0.101, 0.106, 0, 0, { spine: 0.009, pleats: 0.002 }],
      [0.065, 0.136, 0.097, 0.095, 0, 0.003, { spine: 0.012, pleats: 0.0025 }],
      [0.145, 0.144, 0.103, 0.099, 0, 0.005, { spine: 0.013, pleats: 0.002 }],
      [0.23, 0.162, 0.114, 0.109, 0, 0.005, { spine: 0.012 }],
      [0.278, 0.172, 0.119, 0.114, 0, 0.004, { spine: 0.011 }],
    ],
    18,
  )

  // Under-sash (crimson cloth wrap with subtle tension crease)
  sculpt(
    body,
    red,
    [
      [0.036, 0.152, 0.108, 0.106, 0, 0.002, { pleats: 0.002, pleatFreq: 6 }],
      [0.072, 0.15, 0.107, 0.105, 0, 0.002, { pleats: 0.0025, pleatFreq: 6 }],
      [0.108, 0.152, 0.108, 0.106, 0, 0.003, { pleats: 0.002, pleatFreq: 6 }],
    ],
    18,
  )
  // Oiled Leather Main Belt + Worn Edge Trim + Forged Iron/Bronze Buckle
  sculpt(
    body,
    leather,
    [
      [0.056, 0.157, 0.113, 0.11, 0, 0.002],
      [0.078, 0.158, 0.115, 0.111, 0, 0.002],
      [0.1, 0.157, 0.113, 0.11, 0, 0.002],
    ],
    18,
  )
  band(body, leatherWorn, 0.057, 0.159, 0.114, 0.005, 0, 0.002, 18)
  band(body, leatherWorn, 0.099, 0.159, 0.114, 0.005, 0, 0.002, 18)
  // Rectangular forged iron & antique bronze waist clasp (grounded, no glowing gem)
  box(body, iron, 0, 0.078, 0.121, 0.064, 0.048, 0.014)
  box(body, brass, 0, 0.078, 0.124, 0.052, 0.036, 0.012)
  box(body, iron, 0, 0.078, 0.127, 0.034, 0.022, 0.01)
  // Belt leather keepers & subtle bronze studs
  for (let j = 1; j < 12; j++) {
    const t = (TAU * j) / 12
    const rx = 0.159,
      rz = Math.cos(t) >= 0 ? 0.115 : 0.111
    box(body, j % 2 ? bronze : iron, rx * Math.sin(t), 0.078, 0.002 + rz * Math.cos(t), 0.018, 0.022, 0.008).rotation.y = t
  }

  // Articulated 3-Tier Abdominal Lamellar Guard (sits cleanly over waist robe, zero Z-fighting)
  for (let i = 0; i < 3; i++) {
    const y = 0.124 + i * 0.036
    const rx = 0.151 + i * 0.008,
      zf = 0.11 + i * 0.004,
      zb = 0.105 + i * 0.004
    sculpt(
      body,
      iron,
      [
        [y - 0.015, rx + 0.002, zf + 0.002, zb + 0.002, 0, 0.004, { spine: 0.008 }],
        [y + 0.015, rx, zf, zb, 0, 0.004, { spine: 0.008 }],
      ],
      18,
    )
    sculpt(
      body,
      steel,
      [
        [y + 0.012, rx + 0.0025, zf + 0.0025, zb + 0.0025, 0, 0.004, { spine: 0.008 }],
        [y + 0.016, rx + 0.002, zf + 0.002, zb + 0.002, 0, 0.004, { spine: 0.008 }],
      ],
      18,
    )
  }

  // ==========================================================================
  // 3. UPPER TORSO / RIBCAGE / BACK SCAPULAE / TRAPEZIUS / NECK
  // ==========================================================================
  sculpt(
    chest,
    robe,
    [
      [-0.02, 0.162, 0.114, 0.11, 0, 0.004, { spine: 0.012 }],
      [0.055, 0.186, 0.129, 0.122, 0, 0.006, { spine: 0.016, chest: 0.01 }],
      [0.14, 0.214, 0.138, 0.128, 0, 0.005, { spine: 0.02, chest: 0.016, square: 0.08 }],
      [0.205, 0.212, 0.124, 0.12, 0, 0.001, { spine: 0.016, chest: 0.01, square: 0.06 }],
      // Trapezius slope smoothly bridging shoulders into the neck base
      [0.246, 0.156, 0.094, 0.098, 0, -0.003, { spine: 0.01 }],
      [0.275, 0.096, 0.072, 0.078, 0, -0.003],
    ],
    20,
  )

  // Tailored Front Crossed Wuxia Lapel (交领右衽: left overlaps right on front, clean yoke over shoulders)
  const lapelLeft = [
    [-0.082, 0.268, 0.056],
    [-0.048, 0.212, 0.124],
    [0.018, 0.12, 0.141],
    [0.105, -0.008, 0.105],
  ]
  const lapelRight = [
    [0.082, 0.268, 0.056],
    [0.046, 0.212, 0.122],
    [-0.012, 0.128, 0.136],
    [-0.092, 0.01, 0.104],
  ]
  tube(chest, robeDark, lapelRight, 0.019, 12, 6)
  tube(chest, ink, lapelLeft, 0.021, 12, 6)
  tube(
    chest,
    brass,
    lapelLeft.map(([x, y, z]) => [x + 0.012, y, z + 0.014]),
    0.0032,
    12,
    5,
  )
  // Back tailored shoulder-blade yoke seam (subtle dark cloth trim, NOT mirrored X-lapels!)
  for (let s of [-1, 1]) {
    tube(
      chest,
      robeDark,
      [
        [s * 0.155, 0.21, -0.106],
        [s * 0.072, 0.232, -0.122],
        [0, 0.236, -0.116],
      ],
      0.007,
      8,
      5,
    )
  }
  // Restrained central iron/bronze chest fastener (护心扣)
  box(chest, iron, 0, 0.125, 0.147, 0.046, 0.052, 0.012)
  box(chest, bronze, 0, 0.125, 0.151, 0.034, 0.038, 0.009)

  // Anatomical Neck (trapezius collar -> sternocleidomastoid & nape -> skull base)
  sculpt(
    chest,
    ink,
    [
      [0.255, 0.094, 0.072, 0.078, 0, -0.004],
      [0.282, 0.066, 0.062, 0.066, 0, -0.001],
    ],
    16,
  )
  sculpt(
    chest,
    skinShade,
    [
      [0.278, 0.06, 0.058, 0.062, 0, 0.0],
      [0.318, 0.054, 0.055, 0.057, 0, 0.005],
      [0.362, 0.052, 0.054, 0.055, 0, 0.01],
    ],
    16,
  )

  // ==========================================================================
  // 4. ARTICULATED LIMBS (Anatomical muscles, volume-preserving joints, boots, hands)
  // ==========================================================================
  for (let s of [-1, 1]) {
    const thigh = group(hip, s < 0 ? 'Thigh_R' : 'Thigh_L', s * 0.096, -0.04, 0),
      shin = group(thigh, 'Shin_' + s, 0, -0.445, 0),
      foot = group(shin, 'Boot_' + s, 0, -0.435, 0)
    const arm = group(chest, 'Arm_' + s, s * 0.222, 0.205, -0.005),
      fore = group(arm, 'Forearm_' + s, 0, -0.325, 0),
      hand = group(fore, 'Hand_' + s, 0, -0.295, 0)
    limbs.push({ s, thigh, shin, foot, arm, fore, hand })

    // --- Thigh: Quadriceps anterior projection + Hamstring posterior taper + Knee volume ---
    sculpt(
      thigh,
      trouser,
      [
        [-0.455, 0.055, 0.059, 0.055, 0, 0.002],
        [-0.365, 0.066, 0.072, 0.066, 0, 0.003],
        [-0.245, 0.078, 0.085, 0.078, s * 0.002, 0.004],
        [-0.105, 0.084, 0.088, 0.086, 0, 0.001],
        [0.015, 0.08, 0.082, 0.084, 0, -0.002],
        [0.062, 0.062, 0.066, 0.068, 0, -0.002],
      ],
      16,
    )
    // Leather thigh binding straps
    for (let i = 0; i < 2; i++)
      band(thigh, leather, -0.345 + i * 0.052, 0.073 + i * 0.005, 0.076 + i * 0.005, 0.017, 0, 0.003, 14).rotation.z =
        0.055 * s

    // --- Shin: Popliteal knee cap -> Gastrocnemius calf curve -> Slim Achilles ankle ---
    sculpt(
      shin,
      trouser,
      [
        [-0.438, 0.041, 0.045, 0.048, 0, -0.002],
        [-0.345, 0.044, 0.047, 0.054, 0, -0.004],
        [-0.205, 0.063, 0.061, 0.077, 0, -0.009],
        [-0.11, 0.067, 0.064, 0.076, 0, -0.006],
        [-0.015, 0.061, 0.061, 0.06, 0, 0.0],
        [0.032, 0.055, 0.056, 0.054, 0, 0.0],
      ],
      16,
    )
    // Wrapped calf puttee / leather gaiter + sleek anterior shin greave
    sculpt(
      shin,
      leather,
      [
        [-0.375, 0.045, 0.049, 0.053, 0, -0.003],
        [-0.22, 0.064, 0.063, 0.078, 0, -0.008],
        [-0.105, 0.068, 0.065, 0.076, 0, -0.005],
      ],
      16,
    )
    sculpt(
      shin,
      iron,
      [
        [-0.36, 0.039, 0.025, 0.012, 0, 0.031],
        [-0.24, 0.05, 0.03, 0.014, 0, 0.042],
        [-0.085, 0.056, 0.032, 0.014, 0, 0.045],
        [-0.04, 0.05, 0.028, 0.012, 0, 0.042],
      ],
      10,
    )
    for (let i of [0, 1]) {
      const y = -0.32 + i * 0.165
      band(shin, leatherWorn, y, 0.052 + i * 0.015, 0.056 + i * 0.016, 0.014, 0, -0.004, 14)
      box(shin, bronze, s * (0.052 + i * 0.015), y, 0.006, 0.008, 0.014, 0.014)
    }
    // Low-profile sculpted Knee Poleyn (hugs patella cleanly, no protruding doorknob!)
    ball(shin, iron, 0, -0.005, 0.046, 0.054, 0.058, 0.03, 12)
    ball(shin, steel, 0, -0.005, 0.054, 0.036, 0.04, 0.022, 10)

    // --- Boot: Grounded flat sole at EXACT y = -0.075, realistic heel/arch/toe box ---
    sculpt(
      foot,
      leather,
      [
        [-0.075, 0.05, 0.156, 0.056, 0, 0.0],
        [-0.056, 0.051, 0.158, 0.058, 0, 0.0],
        [-0.025, 0.048, 0.136, 0.055, 0, 0.0],
        [0.012, 0.045, 0.084, 0.052, 0, 0.0],
        [0.052, 0.043, 0.05, 0.05, 0, 0.0],
      ],
      16,
    )
    // Flat grounded boot sole (bottom at exact y = -0.075)
    sculpt(
      foot,
      black,
      [
        [-0.075, 0.052, 0.16, 0.059, 0, 0.0],
        [-0.059, 0.053, 0.161, 0.06, 0, 0.0],
      ],
      16,
    )
    // Subtle worn welt & armored toe cap + ankle strap
    sculpt(
      foot,
      leatherWorn,
      [
        [-0.059, 0.0535, 0.161, 0.06, 0, 0.0],
        [-0.054, 0.0535, 0.161, 0.06, 0, 0.0],
      ],
      16,
    )
    ball(foot, iron, 0, -0.04, 0.122, 0.045, 0.022, 0.04, 10)
    band(foot, leatherWorn, 0.016, 0.047, 0.064, 0.015, 0, 0.01, 14)

    // --- Upper Arm: Full deltoid cap seated into shoulder + bicep/tricep + gathered sleeve cuff ---
    sculpt(
      arm,
      robeLight,
      [
        [-0.328, 0.049, 0.051, 0.052],
        [-0.285, 0.054, 0.056, 0.058, 0, 0, { pleats: 0.0025, pleatFreq: 6 }],
        [-0.24, 0.061, 0.063, 0.065, 0, 0, { pleats: 0.002, pleatFreq: 6 }],
        [-0.145, 0.066, 0.069, 0.071],
        [-0.04, 0.075, 0.077, 0.078, -s * 0.006, 0],
        [0.028, 0.072, 0.074, 0.074, -s * 0.014, 0],
        [0.062, 0.052, 0.056, 0.056, -s * 0.018, 0],
      ],
      16,
    )
    // Gathered cloth fold & leather tie above elbow
    band(arm, robeDark, -0.258, 0.062, 0.064, 0.028, 0, 0, 14)
    band(arm, leather, -0.258, 0.064, 0.066, 0.011, 0, 0, 14)

    // --- Sleek Layered Lamellar Pauldrons (hugging the deltoid, rotating cleanly with arm) ---
    for (let i = 2; i >= 0; i--) {
      const y = 0.018 - i * 0.042
      const w = 0.084 - i * 0.004
      const d = 0.094 - i * 0.006
      const ox = s * (0.008 + i * 0.003)
      sculpt(
        arm,
        i === 0 ? steel : iron,
        [
          [y - 0.058, w, d, d, ox, 0],
          [y - 0.044, w + 0.002, d + 0.002, d + 0.002, ox, 0],
          [y + 0.022, w * 0.78, d * 0.82, d * 0.82, ox * 0.3, 0],
          [y + 0.046, w * 0.45, d * 0.48, d * 0.48, -s * 0.01, 0],
        ],
        14,
      )
      band(arm, i === 0 ? brass : bronze, y - 0.055, w + 0.002, d + 0.002, 0.006, ox, 0, 14)
    }
    // Subtle forged shoulder stud (replaces neon cyan jewel)
    ball(arm, bronze, s * 0.022, -0.02, 0.088, 0.012, 0.012, 0.007, 8)

    // --- Forearm: Seamless Sleeve-to-Elbow Cloth Gusset + Articulated Elbow Guard (护肘) + Bracer ---
    // Continuous dark-teal cloth gusset bridging upper sleeve into forearm bracer (zero color/volume step!)
    sculpt(
      fore,
      robeDark,
      [
        [-0.068, 0.055, 0.057, 0.058],
        [-0.022, 0.054, 0.056, 0.058],
        [0.012, 0.053, 0.054, 0.056],
        [0.042, 0.049, 0.05, 0.051],
      ],
      14,
    )
    // Sculpted curved iron & leather elbow couter (护肘) protecting posterior/lateral olecranon
    sculpt(
      fore,
      iron,
      [
        [-0.036, 0.04, 0.018, 0.038, s * 0.012, -0.032],
        [-0.004, 0.046, 0.022, 0.044, s * 0.014, -0.036],
        [0.026, 0.038, 0.018, 0.034, s * 0.011, -0.03],
      ],
      12,
    )
    ball(fore, steel, s * 0.014, -0.004, -0.056, 0.026, 0.028, 0.016, 10)
    band(fore, leatherWorn, -0.036, 0.057, 0.059, 0.012, 0, -0.003, 14)
    sculpt(
      fore,
      ink,
      [
        [-0.298, 0.034, 0.036, 0.037],
        [-0.21, 0.042, 0.044, 0.046],
        [-0.08, 0.054, 0.056, 0.058],
        [-0.042, 0.054, 0.055, 0.056],
      ],
      14,
    )
    // Fitted iron & leather bracer
    sculpt(
      fore,
      iron,
      [
        [-0.262, 0.039, 0.041, 0.042],
        [-0.185, 0.046, 0.049, 0.05],
        [-0.072, 0.058, 0.06, 0.061],
        [-0.046, 0.057, 0.059, 0.06],
      ],
      12,
    )
    for (let i = 0; i < 3; i++)
      band(
        fore,
        i === 0 ? bronze : leatherWorn,
        -0.252 + i * 0.082,
        0.041 + i * 0.008,
        0.044 + i * 0.008,
        i === 0 ? 0.01 : 0.013,
        0,
        0,
        12,
      )
    rod(fore, steel, [s * 0.042, -0.248, 0], [s * 0.06, -0.055, 0], 0.0045, 0.0045, 6)

    // --- Anatomical Gloved Hand: Sculpted Palm + Thenar Web (虎口) + Knuckles + Wrapped Grip ---
    sculpt(
      hand,
      leather,
      [
        [-0.076, 0.02, 0.039, 0.037, -s * 0.003, 0.002],
        [-0.052, 0.023, 0.041, 0.039, -s * 0.001, 0.002],
        [-0.022, 0.023, 0.036, 0.034, 0, 0.001],
        [0.01, 0.024, 0.029, 0.029, 0, 0],
      ],
      14,
    )
    // Dorsal iron knuckle plate + stitched wrist cuff
    ball(hand, iron, s * 0.019, -0.048, 0.002, 0.011, 0.028, 0.036, 10)
    band(hand, leatherWorn, 0.006, 0.027, 0.032, 0.016, 0, 0, 12)
    // Thenar eminence & thumb-index web (虎口 snug against sword hilt!)
    ball(hand, leatherWorn, -s * 0.014, -0.04, 0.023, 0.016, 0.023, 0.019, 10)
    // 4 Articulated fingers wrapping tightly around the 17.5mm sword handle with knuckle joints
    for (let i = 0; i < 4; i++) {
      const fz = 0.028 - i * 0.019
      const r0 = i === 3 ? 0.0088 : 0.0102
      ball(hand, leatherWorn, s * 0.004, -0.068, fz, r0 * 1.05, r0 * 0.95, r0 * 0.95, 6)
      rod(hand, ink, [s * 0.003, -0.068, fz], [-s * 0.021, -0.088, fz], r0, r0 * 0.9, 6)
      ball(hand, leather, -s * 0.021, -0.088, fz, r0 * 0.92, r0 * 0.88, r0 * 0.88, 6)
      rod(hand, leather, [-s * 0.021, -0.088, fz], [-s * 0.023, -0.102, fz], r0 * 0.88, r0 * 0.76, 6)
      rod(hand, ink, [-s * 0.023, -0.102, fz], [-s * 0.006, -0.101, fz], r0 * 0.74, r0 * 0.6, 6)
    }
    // Opposing Thumb (2 segments + knuckle wrapping firmly over hilt front/index finger)
    rod(hand, leatherWorn, [-s * 0.015, -0.034, 0.029], [-s * 0.028, -0.056, 0.038], 0.0118, 0.0098, 6)
    ball(hand, leatherWorn, -s * 0.028, -0.056, 0.038, 0.01, 0.01, 0.01, 6)
    rod(hand, ink, [-s * 0.028, -0.056, 0.038], [-s * 0.021, -0.074, 0.03], 0.0094, 0.0074, 6)
  }

  // ==========================================================================
  // 5. TAILORED 8-PANEL SPLIT WUXIA COAT (Natural waist-below overlap + zero hip/thigh clipping!)
  // ==========================================================================
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * PI) / 4,
      b = Math.cos(a),
      f = group(hip, 'Coat_' + i, 0, 0.055, 0)
    flaps.push({ f, a })
    const len = 0.62 - b * 0.165 + (i % 2) * 0.035
    const layer = (i % 2) * 0.0065
    function point(u, v, delta = 0) {
      // Panels overlap naturally below the waist (0.95 rad > PI/4 = 0.785 rad), then open into slits toward hem
      const span = 0.95 - 0.17 * v
      const t = a + (u - 0.5) * span
      // Convex hip-drape clearance curve keeps coat outside glutes & outer thighs in idle AND walking/running
      const hipEase = Math.sin(Math.min(1, v * 2.1) * PI * 0.5)
      const rx = 0.162 + 0.044 * hipEase + 0.058 * v + layer + delta * 0.14
      const rz = 0.122 + 0.034 * hipEase + 0.048 * v + layer + delta * 0.11
      const fold = 0.007 * v * Math.sin(u * PI * 3 + i)
      return [
        Math.sin(t) * (rx + fold),
        -v * (len - 0.052 * Math.abs(u - 0.5)),
        Math.cos(t) * (rz + fold) - 0.038 * v * v,
      ]
    }
    grid(f, i % 2 ? robe : robeLight, 8, 8, (u, v) => point(u, v))
    for (let [w, h, c] of [
      [0.095, 0.06, ink],
      [0.074, 0.009, brass],
      [0.034, 0.007, bronze],
    ])
      grid(f, c, 8, 1, (u, v) => point(u, 1 - w + v * h, 0.006 + w * 0.007))
    for (let k of [0, 0.975]) grid(f, robeDark, 1, 8, (u, v) => point(k + 0.022 * u, v, 0.006))
    pack(f)
  }

  // ==========================================================================
  // 6. SCABBARD WITH LOAD-BEARING WAIST SUSPENSION (刀鞘 + 承重挂环)
  // ==========================================================================
  const sheath = group(hip, 'Scabbard', 0.158, 0.026, 0.098)
  sheath.rotation.set(-0.28, 0.18, 0.06)
  // Lacquered dark wood/leather scabbard body
  rod(sheath, ink, [0, 0, 0.02], [0, 0, -1.06], 0.028, 0.02, 12)
  for (let t of [0.0, 0.055, 0.18, 0.44, 0.94, 1.03])
    rod(sheath, t === 0.18 || t === 0.44 ? iron : bronze, [0, 0, -t], [0, 0, -t - 0.022], 0.032 - t * 0.009, 0.032 - t * 0.009, 10)
  // Two load-bearing suspension straps + bronze D-rings connecting upper scabbard directly into left waist belt!
  for (let [zMount, beltZ] of [
    [-0.065, -0.015],
    [-0.2, -0.085],
  ]) {
    ring(sheath, brass, -0.004, 0.028, zMount, 0.013, 0.003, 1, 10).rotation.z = PI / 2
    tube(
      sheath,
      leather,
      [
        [-0.004, 0.032, zMount],
        [-0.018, 0.056, (zMount + beltZ) * 0.5],
        [-0.03, 0.074, beltZ],
      ],
      0.0068,
      6,
      5,
    )
  }
  // Tied crimson sageo cord neatly draped along the scabbard (not floating in empty air)
  tube(
    sheath,
    red,
    [
      [0.022, 0.01, -0.185],
      [0.038, -0.055, -0.25],
      [0.036, -0.065, -0.36],
      [0.024, 0.008, -0.445],
    ],
    0.006,
    8,
    5,
  )
  pack(sheath)

  // ==========================================================================
  // 7. TAILORED RED SCARF COLLAR + STREAMING DOUBLE RIBBONS (红巾)
  // ==========================================================================
  // Snug draped cowl sitting at trapezius/collarbone base so neck rises clearly above it
  sculpt(
    chest,
    red,
    [
      [0.236, 0.128, 0.095, 0.096, 0, -0.002, { pleats: 0.004, pleatFreq: 5 }],
      [0.258, 0.112, 0.086, 0.088, 0, -0.002, { pleats: 0.005, pleatFreq: 5 }],
      [0.278, 0.09, 0.075, 0.078, 0, -0.001, { pleats: 0.003, pleatFreq: 5 }],
    ],
    18,
  )
  const scarfFold = ring(chest, silk, 0, 0.258, 0.004, 0.098, 0.02, 0.84, 18)
  scarfFold.rotation.set(PI / 2 + 0.08, 0.05, 0.09)

  for (let i = 0; i < 2; i++) {
    let parent = group(chest, 'Knot_' + i, 0.066, 0.276, -0.095),
      chain = []
    ball(parent, red, 0, 0, 0, 0.036, 0.032, 0.034, 10)
    for (let j = 0; j < 8; j++) {
      let r = group(parent, 'Silk_' + i + '_' + j, 0, 0, j ? -0.128 : 0),
        w = (i ? 0.034 : 0.054) * (1 - 0.028 * j)
      let pt = (u, v) => [
        (u * 2 - 1) * w * (1 - 0.024 * v),
        0.007 * Math.sin(u * PI * 2),
        -v * (j === 7 ? 0.136 - Math.abs(0.65 - u) * 0.105 : 0.132),
      ]
      grid(r, i ? red : silk, 5, 1, pt)
      grid(r, brass, 1, 1, (u, v) => {
        let q = pt(0.09 + 0.04 * u, v)
        q[1] += 0.001
        return q
      })
      chain.push(r)
      parent = r
      pack(r)
    }
    tails.push(chain)
  }

  // ==========================================================================
  // 8. CONTINUOUS SCULPTED ADULT FACE, RECESSED EYELIDS, TAPERED BROWS & CONTOURED HALF-MASK
  // ==========================================================================
  // Cranium & Occiput
  sculpt(
    head,
    hair,
    [
      [-0.015, 0.052, 0.056, 0.068, 0, -0.006],
      [0.035, 0.074, 0.076, 0.09, 0, -0.006],
      [0.112, 0.091, 0.092, 0.104, 0, -0.006],
      [0.178, 0.084, 0.084, 0.094, 0, -0.005],
      [0.214, 0.044, 0.046, 0.052, 0, -0.004],
    ],
    18,
  )

  // Single continuous parametric adult face surface:
  // Forehead, brow ridge, recessed eye sockets, nasal bridge/tip, cheekbones & jawline are ONE seamless mesh!
  function facePt(a, y, offset = 0) {
    const v = Math.max(0, Math.min(1, (y + 0.016) / 0.186))
    // Smooth anatomical width & front-depth profile from chin -> jaw -> cheekbones -> brow -> forehead
    const rx =
      0.038 +
      0.043 * Math.sin(Math.min(1, v * 1.45) * PI * 0.5) -
      0.011 * Math.pow(Math.max(0, v - 0.58) / 0.42, 1.4)
    const rz =
      0.086 +
      0.018 * Math.sin(Math.min(1, v * 1.35) * PI * 0.5) -
      0.007 * Math.pow(Math.max(0, v - 0.72) / 0.28, 1.5)
    const absA = Math.abs(a)
    let relief = 0
    // 1. Continuous Brow Ridge (眉弓) arching across forehead above sockets
    const browY = 0.118 + 0.004 * Math.exp(-Math.pow((absA - 0.36) / 0.25, 2))
    relief += 0.0078 * Math.exp(-Math.pow((y - browY) / 0.013, 2)) * Math.exp(-Math.pow(absA / 0.68, 2))
    // 2. Recessed Orbital Eye Sockets (眼窝凹陷) carved smoothly into the face mesh
    relief -=
      0.0115 *
      Math.exp(-Math.pow((y - 0.1) / 0.0125, 2)) *
      Math.exp(-Math.pow((absA - 0.335) / 0.175, 2))
    // 3. Continuous Nasal Bridge & Tip (连续鼻梁，无独立球体接缝)
    const noseT = Math.max(0, Math.min(1, (0.116 - y) / 0.044))
    const noseEnv =
      Math.exp(-Math.pow(Math.max(0, 0.072 - y) / 0.009, 2)) *
      Math.exp(-Math.pow(Math.max(0, y - 0.116) / 0.012, 2))
    const noseW = 0.095 + 0.055 * noseT
    relief += (0.003 + 0.0125 * Math.pow(noseT, 0.75)) * noseEnv * Math.exp(-Math.pow(a / noseW, 2))
    // 4. Broad Continuous Zygomatic Cheekbones (连续颧面)
    relief +=
      0.0052 *
      Math.exp(-Math.pow((y - 0.082) / 0.018, 2)) *
      Math.exp(-Math.pow((absA - 0.56) / 0.28, 2))
    // 5. Subtle Chin / Jaw projection
    relief += 0.0045 * Math.exp(-Math.pow((y - 0.004) / 0.018, 2)) * Math.exp(-Math.pow(a / 0.35, 2))

    const rScale = 1 + (relief + offset) / Math.max(0.05, rz)
    const x = rx * Math.sin(a) * (1 + offset * 0.65)
    const z = 0.004 + (rz * Math.cos(a) + (relief + offset) * Math.max(0.15, Math.cos(a * 0.75)))
    return [x, y, z]
  }

  // Continuous adult face skin shell (28x20 smooth vertex-normal grid)
  grid(head, skin, 28, 20, (u, v) => {
    const a = (u - 0.5) * PI * 1.12
    const y = -0.016 + v * 0.186
    return facePt(a, y, 0)
  })

  // Recessed Eyes, Socket-Tucked Almond Eyelids (顺眼窝收进的上下眼睑), and Tapered Eyebrows (眉尾自然收细)
  for (let s of [-1, 1]) {
    // Eyeball seated INSIDE the carved orbital socket (natural shaded sclera + dark iris with Phong catchlight)
    const ex = s * 0.0305,
      ey = 0.1005,
      ez = 0.0915
    ball(head, 0xc7beb2, ex, ey, ez, 0.0125, 0.0052, 0.006, 12).rotation.z = s * 0.1
    ball(head, eyeIris, ex, ey, ez + 0.0044, 0.0052, 0.0045, 0.003, 12)

    // Upper Eyelid: curved almond ribbon hugging eyeball & tucking smoothly into orbital corners
    grid(head, skinShade, 8, 2, (u, v) => {
      const a = s * (0.17 + u * 0.32)
      const arch = Math.sin(u * PI)
      const y = 0.1012 + (0.0038 + 0.0042 * v) * arch + (u - 0.5) * 0.0018
      const p = facePt(a, y, 0.0022 + 0.0018 * arch * (1 - v * 0.5))
      return p
    })
    // Lower Eyelid: subtle rim tucking smoothly into the lower socket
    grid(head, skin, 8, 2, (u, v) => {
      const a = s * (0.18 + u * 0.3)
      const arch = Math.sin(u * PI)
      const y = 0.0992 - (0.0032 + 0.003 * v) * arch + (u - 0.5) * 0.0014
      return facePt(a, y, 0.0016 + 0.0012 * arch * (1 - v * 0.5))
    })

    // Natural Tapered Eyebrow (full at inner brow, tapering smoothly to a fine point at outer brow tail!)
    grid(head, hair, 10, 2, (u, v) => {
      const a = s * (0.11 + u * 0.44)
      const arch = Math.sin(Math.pow(u, 0.85) * PI)
      // Taper thickness smoothly to 0 at the outer tail (u -> 1) and softly rounded at inner start (u -> 0)
      const taper = Math.pow(1 - u, 0.92) * Math.min(1, u * 5.5 + 0.25)
      const halfH = 0.0034 * taper + 0.0004
      const yCenter = 0.1145 + 0.0055 * u + 0.0028 * arch
      const y = yCenter + (v - 0.5) * 2 * halfH
      return facePt(a, y, 0.0018)
    })

    // Ears
    ball(head, skinShade, s * 0.084, 0.094, 0.002, 0.009, 0.023, 0.013, 8)
  }

  // Contoured Iron Half-Mask (连续贴合鼻梁与颧面的半面甲 — built directly over facePt!)
  const maskTop = (a) => {
    const absA = Math.abs(a)
    // Peaks gracefully up the nasal bridge (y=0.091 at a=0), dips cleanly below eye sockets, sweeps over cheekbones
    const nosePeak = 0.015 * Math.exp(-Math.pow(a / 0.17, 2))
    const cheekSweep = 0.009 * Math.exp(-Math.pow((absA - 0.68) / 0.32, 2))
    return 0.076 + nosePeak + cheekSweep
  }
  grid(head, iron, 24, 10, (u, v) => {
    const a = (u - 0.5) * PI * 1.04
    const yTop = maskTop(a)
    const yBot = -0.018 + 0.03 * Math.pow(Math.abs(a) / (PI * 0.52), 1.6)
    const y = yBot + v * (yTop - yBot)
    // Crisp subtle center ridge down the nasal/chin line
    const ridge = 0.0028 * Math.exp(-Math.pow(a / 0.11, 2)) * (0.4 + 0.6 * v)
    return facePt(a, y, 0.0038 + ridge)
  })
  // Beveled steel upper rim & muted bronze lower cheek trim hugging the exact mask contour
  grid(head, steel, 24, 1, (u, v) => {
    const a = (u - 0.5) * PI * 1.04
    const y = maskTop(a) - v * 0.0055
    return facePt(a, y, 0.0052)
  })
  grid(head, bronze, 20, 1, (u, v) => {
    const a = (u - 0.5) * PI * 0.96
    const y = maskTop(a) - 0.028 - v * 0.004
    return facePt(a, y, 0.005)
  })

  // Layered Natural Hair (neat back warrior tie + nape hair + slim cheek locks, no sausage rods)
  ball(head, hair, 0, 0.128, -0.108, 0.044, 0.048, 0.042, 10) // tied hair bun
  band(head, red, 0.128, 0.046, 0.044, 0.012, 0, -0.108, 12) // red hair tie
  for (let s of [-1, 1]) {
    // Slim tapered side-burn locks framing jaw cleanly
    tube(
      head,
      hair,
      [
        [s * 0.076, 0.148, 0.042],
        [s * 0.084, 0.1, 0.056],
        [s * 0.078, 0.042, 0.058],
        [s * 0.072, -0.018, 0.048],
      ],
      0.01,
      8,
      5,
    )
    // Natural draped back hair hugging the nape without sticking stiffly outward
    for (let i = 0; i < 2; i++)
      tube(
        head,
        hair,
        [
          [s * (0.022 + i * 0.024), 0.115, -0.106],
          [s * (0.036 + i * 0.028), 0.035, -0.112],
          [s * (0.044 + i * 0.026), -0.065, -0.108],
          [s * (0.05 + i * 0.024), -0.145, -0.118],
        ],
        0.015 - i * 0.002,
        8,
        5,
      )
  }

  // Tailored Woven Bamboo Rain Hat (斗笠: balanced radius 0.325 so it does NOT cover entire upper back!)
  const hat = group(head, 'Rain_Hat', 0, 0.156, 0)
  hat.rotation.x = 0.095
  hat.rotation.z = -0.032
  form(
    hat,
    ink,
    [
      [-0.01, 0.32],
      [0.004, 0.325],
      [0.042, 0.222],
      [0.132, 0.068],
      [0.142, 0.042],
    ],
    36,
  )
  for (let j = 0; j < 36; j++) {
    const a = (TAU * j) / 36
    grid(hat, j % 2 ? 0x352e28 : 0x453528, 2, 2, (u, v) => {
      const t = a + (u * TAU) / 36,
        d = [0.326, 0.224, 0.066][v * 2]
      return [Math.sin(t) * d, [0.006, 0.045, 0.135][v * 2], Math.cos(t) * d]
    })
    if (j % 4 === 0)
      tube(
        hat,
        bronze,
        [
          [0.324, 0.007],
          [0.224, 0.046],
          [0.065, 0.135],
        ].map(([r, y]) => [r * Math.sin(a), y, r * Math.cos(a)]),
        0.0028,
        5,
      )
  }
  for (let [y, r, t, c] of [
    [0.002, 0.325, 0.006, brass],
    [0.013, 0.308, 0.004, ink],
    [0.045, 0.224, 0.0032, bronze],
    [0.134, 0.066, 0.007, brass],
    [0.15, 0.046, 0.0085, red],
  ])
    ring(hat, c, 0, y, 0, r, t, 1, 24)
  cyl(hat, iron, 0, 0.15, 0, 0.032, 0.056, 0.034, 12)
  ball(hat, brass, 0, 0.17, 0, 0.018, 0.018, 0.018, 10)
  // Subtle chin cord & small side tassels (tucked closer than before so they don't float wide)
  for (let s of [-1, 1]) {
    tube(
      hat,
      leather,
      [
        [s * 0.105, -0.006, 0.02],
        [s * 0.088, -0.082, 0.028],
        [s * 0.052, -0.145, 0.038],
      ],
      0.0028,
      6,
      4,
    )
  }
  pack(hat)

  // ==========================================================================
  // 9. TANG-STYLE HORIZONTAL BLADE (横刀: exact grip & edge contract preserved!)
  // ==========================================================================
  const sword = group(limbs[0].hand, 'Blade', -0.006, -0.062, 0.006)
  rod(sword, leather, [0, 0, -0.27], [0, 0, 0.118], 0.0175, 0.0175, 10)
  for (let j = 0; j < 13; j++) {
    const z = -0.25 + j * 0.027
    rod(sword, j % 3 ? bronze : brass, [0, 0, z], [0, 0, z + 0.0075], 0.0195, 0.0195, 8)
  }
  rod(sword, brass, [0, 0, -0.292], [0, 0, -0.254], 0.024, 0.02, 10)
  ball(sword, brass, 0, 0, 0.118, 0.046, 0.09, 0.015, 10)
  ball(sword, iron, 0, 0, 0.127, 0.038, 0.078, 0.017, 10)
  rod(sword, brass, [0, 0, 0.132], [0, 0, 0.2], 0.028, 0.024, 10)
  for (let s of [-1, 1]) {
    grid(sword, steel, 1, 10, (u, t) => [
      s * (0.005 + 0.006 * u) * (1 - t * 0.65),
      0.045 * t * t + 0.028 * (1 - u) * (1 - t ** 15),
      bladeZ(t),
    ])
    grid(sword, pale, 1, bladeSteps, (u, t) => [
      s * (0.011 - 0.01 * u) * (1 - t * 0.65),
      bevel(t, u),
      bladeZ(t),
    ])
    grid(sword, frostEdge, 1, 10, (u, t) => [s * 0.0115 * (1 - t * 0.6), 0.045 * t * t - 0.003 * u, 0.21 + 1.04 * t])
  }
  pack(sword)

  const tip = group(sword, 'Edge_tip', 0, 0.045, 1.32),
    base = group(sword, 'Edge_base', 0, 0, 0.22)

  for (let l of limbs) for (let o of [l.arm, l.fore, l.hand, l.thigh, l.shin, l.foot]) pack(o)
  for (let o of [hip, body, chest, head]) pack(o)

  root.traverse((o) => {
    if (o.isMesh) o.castShadow = false
  })
  const actor = { root, hip, body, chest, head, limbs, flaps, tails, sword, tip, base, type: 0 }
  return bindHero(actor)
}

export function warrior(type = 0) {
  if (!type) return buildShenYan()
  const boss = type === 2,
    enemy = !!type,
    root = group(null, 'ShenYan'),
    hip = group(root, 'Hips', 0, 0.99, 0),
    body = group(hip, 'Spine', 0, 0.03, 0),
    chest = group(body, 'Chest', 0, 0.25, 0),
    head = group(chest, 'Head', 0, 0.34, 0.014)

  const ink = 0x101522,
    black = 0x0c0e17,
    hair = 0x12111c,
    skin = 0xb97658,
    robe = enemy ? 0x4b1e2d : 0x163f4c,
    light = enemy ? 0x732839 : 0x226273,
    leather = 0x352532,
    red = enemy ? 0x3f2f3f : 0xc02326,
    silk = enemy ? 0x763642 : 0xf04628
  const gold = metal(boss ? 0xffbe55 : 0xe8b668),
    bronze = metal(0x98542c),
    steel = metal(0x3a485e),
    armor = metal(enemy ? 0x331d30 : 0x172636),
    pale = metal(0xfff0c4),
    jade = glow(enemy ? 0xff5a2c : 0x70fbe6)

  const limbs = [],
    flaps = [],
    tails = []

  function band(p, c, y, w, d, h, x = 0, z = 0) {
    return form(p, c, [
      [y - h / 2, w, d, x, z],
      [y + h / 2, w, d, x, z],
    ])
  }

  function jewel(p, x, y, z, r, stone = jade) {
    let f = group(p, '', x, y, z)
    box(f, gold, 0, 0, 0, r, r, r * 0.28).rotation.z = PI / 4
    box(f, armor, 0, 0, 0, r * 0.8, r * 0.8, r * 0.31).rotation.z = PI / 4
    box(f, stone, 0, 0, 0, r * 0.42, r * 0.42, r * 0.36).rotation.z = PI / 4
    pack(f, true)
    return f
  }

  // Pelvis / Hips (sleek athletic proportions)
  form(hip, ink, [
    [-0.105, 0.132, 0.092],
    [-0.04, 0.162, 0.108],
    [0.055, 0.138, 0.096],
  ])

  // Lower Torso / Waist (Spine: sculpted narrow athletic waist)
  form(body, robe, [
    [-0.01, 0.138, 0.096],
    [0.09, 0.132, 0.092],
    [0.18, 0.145, 0.101],
    [0.27, 0.166, 0.112],
  ])

  // Sash & Leather Waist Belt with lamellar plates
  band(body, red, 0.072, 0.152, 0.109, 0.072)
  band(body, leather, 0.082, 0.157, 0.113, 0.042)
  for (let y of [0.06, 0.104]) band(body, gold, y, 0.16, 0.115, 0.006)
  for (let j = 0; j < 12; j++) {
    let t = (TAU * j) / 12
    box(body, bronze, 0.158 * Math.sin(t), 0.082, 0.116 * Math.cos(t), 0.025, 0.026, 0.008).rotation.y = t
  }
  jewel(body, 0, 0.082, 0.125, 0.066)

  for (let i = 0; i < 3; i++) {
    let y = 0.128 + i * 0.038
    band(body, armor, y, 0.148 + i * 0.009, 0.107 + i * 0.004, 0.032)
    band(body, steel, y + 0.012, 0.15 + i * 0.009, 0.108 + i * 0.004, 0.005)
  }

  // Upper Torso / Ribcage & Broad Heroic Shoulders (Chest: V-taper!)
  form(chest, robe, [
    [-0.02, 0.158, 0.108],
    [0.06, 0.184, 0.122, 0, 0.008],
    [0.16, 0.214, 0.128, 0, 0.01],
    [0.235, 0.205, 0.104, 0, 0.004],
    [0.285, 0.105, 0.078, 0, 0.002],
  ])
  // Subtle pectoral cuirass plates for crisp human chest definition
  form(
    chest,
    armor,
    [
      [0.03, 0.165, 0.112, 0, 0.012],
      [0.14, 0.194, 0.124, 0, 0.018],
      [0.21, 0.172, 0.102, 0, 0.012],
    ],
    14,
  )
  jewel(chest, 0, 0.125, 0.142, 0.058, gold)

  // Distinct Anatomical Neck (trapezius -> slender neck -> head)
  form(chest, ink, [
    [0.26, 0.088, 0.072],
    [0.295, 0.058, 0.056],
    [0.365, 0.052, 0.052, 0, 0.008],
  ])

  // Articulated Limbs (Anatomical adult proportions: thigh 0.445, shin 0.435, arm 0.325, fore 0.295)
  for (let s of [-1, 1]) {
    const thigh = group(hip, s < 0 ? 'Thigh_R' : 'Thigh_L', s * 0.096, -0.04, 0),
      shin = group(thigh, 'Shin_' + s, 0, -0.445, 0),
      foot = group(shin, 'Boot_' + s, 0, -0.435, 0)
    const arm = group(chest, 'Arm_' + s, s * 0.222, 0.205, -0.005),
      fore = group(arm, 'Forearm_' + s, 0, -0.325, 0),
      hand = group(fore, 'Hand_' + s, 0, -0.295, 0)
    limbs.push({ s, thigh, shin, foot, arm, fore, hand })

    // Athletic tapered Thigh (quadriceps + hamstring curve)
    form(thigh, ink, [
      [-0.46, 0.056, 0.058],
      [-0.36, 0.068, 0.072],
      [-0.24, 0.082, 0.086, 0, 0.006],
      [-0.1, 0.091, 0.094, 0, 0.005],
      [0.02, 0.082, 0.084],
      [0.06, 0.058, 0.066],
    ])
    for (let i = 0; i < 3; i++)
      band(thigh, leather, -0.36 + i * 0.036, 0.074 + i * 0.004, 0.078, 0.018).rotation.z = 0.065 * s

    // Athletic Calf & Slim Ankle (real gastrocnemius curve)
    form(shin, leather, [
      [-0.44, 0.04, 0.046],
      [-0.34, 0.044, 0.05],
      [-0.18, 0.066, 0.072, 0, -0.014],
      [-0.08, 0.068, 0.07, 0, -0.006],
      [0.02, 0.062, 0.064],
    ])
    // Fitted Shin Greave
    form(
      shin,
      armor,
      [
        [-0.36, 0.039, 0.028, 0, 0.024],
        [-0.26, 0.05, 0.034, 0, 0.032],
        [-0.08, 0.062, 0.04, 0, 0.038],
        [-0.03, 0.056, 0.036, 0, 0.034],
      ],
      8,
    )
    for (let i of [0, 1, 2])
      band(shin, i === 1 ? gold : ink, -0.34 + i * 0.1, 0.051 + i * 0.008, 0.066 + i * 0.008, 0.014)
    // Sleek articulated Knee Poleyn
    ball(shin, steel, 0, -0.01, 0.044, 0.062, 0.068, 0.048, 10)
    jewel(shin, 0, -0.01, 0.094, 0.048, gold)

    // Slim Realistic Martial-Arts Boot (not chunky block!)
    form(foot, ink, [
      [-0.07, 0.052, 0.118, 0, 0.048],
      [-0.036, 0.053, 0.116, 0, 0.046],
      [0.008, 0.046, 0.086, 0, 0.028],
      [0.048, 0.042, 0.052],
    ])
    band(foot, black, -0.066, 0.054, 0.121, 0.018, 0, 0.048)
    band(foot, bronze, -0.054, 0.054, 0.121, 0.005, 0, 0.048)
    ball(foot, armor, 0, -0.028, 0.114, 0.049, 0.028, 0.052)

    // Sleek Upper Arm (fitted sleeve + anatomical deltoid/bicep)
    form(arm, light, [
      [-0.33, 0.046, 0.048],
      [-0.25, 0.058, 0.06],
      [-0.14, 0.066, 0.068],
      [-0.04, 0.072, 0.074],
      [0.035, 0.064, 0.066],
      [0.062, 0.042, 0.045],
    ])
    band(arm, ink, -0.24, 0.062, 0.063, 0.032)
    band(arm, gold, -0.248, 0.064, 0.065, 0.006)

    // Fitted Layered Lamellar Pauldrons (hugging the shoulder cleanly)
    for (let i = 2; i >= 0; i--) {
      let y = 0.012 - i * 0.046,
        w = 0.092 - i * 0.005
      form(
        arm,
        i === 0 ? steel : armor,
        [
          [y - 0.068, w, 0.106 - i * 0.008, s * 0.014],
          [y - 0.054, w, 0.108 - i * 0.008, s * 0.014],
          [y + 0.028, w * 0.78, 0.084],
          [y + 0.058, w * 0.44, 0.048],
        ],
        12,
      )
      band(arm, i === 0 ? gold : bronze, y - 0.064, w + 0.002, 0.109 - i * 0.008, 0.009, s * 0.014)
    }
    jewel(arm, s * 0.028, -0.036, 0.106, 0.038)

    // Slender Tapered Forearm + Bracer (elbow -> wrist)
    ball(fore, ink, 0, 0, 0, 0.048)
    form(fore, ink, [
      [-0.295, 0.034, 0.037],
      [-0.2, 0.042, 0.045],
      [-0.075, 0.055, 0.058],
      [0.02, 0.052, 0.054],
    ])
    form(
      fore,
      armor,
      [
        [-0.258, 0.039, 0.042],
        [-0.19, 0.047, 0.05],
        [-0.068, 0.059, 0.062],
        [-0.036, 0.058, 0.06],
      ],
      10,
    )
    for (let i = 0; i < 4; i++)
      band(
        fore,
        i % 3 === 0 ? gold : steel,
        -0.248 + i * 0.058,
        0.042 + i * 0.0055,
        0.045 + i * 0.0055,
        i % 3 === 0 ? 0.012 : 0.014,
      )
    rod(fore, gold, [s * 0.042, -0.245, 0], [s * 0.062, -0.052, 0], 0.004)

    // Anatomical Gloved Hand (sculpted palm + curved gripping fingers + thumb)
    box(hand, leather, 0, -0.042, 0, 0.042, 0.068, 0.066)
    ball(hand, armor, s * 0.022, -0.04, 0, 0.016, 0.038, 0.042, 8)
    for (let i = 0; i < 4; i++) {
      let fz = 0.028 - i * 0.019
      rod(hand, ink, [0, -0.068, fz], [-s * 0.022, -0.095, fz], 0.01, 0.008, 6)
      rod(hand, ink, [-s * 0.022, -0.095, fz], [-s * 0.008, -0.105, fz], 0.008, 0.006, 6)
    }
    rod(hand, leather, [-s * 0.018, -0.036, 0.032], [-s * 0.032, -0.066, 0.046], 0.011, 0.008, 6)

    // Crossed Wuxia Lapels with gold trim on Chest
    for (let back of [-1, 1]) {
      let f = [
        [s * 0.086, 0.272, 0.058],
        [s * 0.054, 0.21, 0.118],
        [-s * 0.012, 0.115, 0.132],
        [-s * 0.118, -0.01, 0.092],
      ].map(([x, y, z]) => [x, y, z * back])
      tube(chest, ink, f, 0.022)
      tube(
        chest,
        gold,
        f.map(([x, y, z]) => [x + s * 0.01, y, z + 0.02 * back]),
        0.0035,
      )
    }
  }

  // Flowing 8-Panel Split Wuxia Coat (longer, sleeker silhouette)
  for (let i = 0; i < 8; i++) {
    let a = ((i + 0.5) * PI) / 4,
      b = Math.cos(a),
      f = group(hip, 'Coat_' + i, 0, 0.055, 0)
    flaps.push({ f, a })
    let len = 0.62 - b * 0.165 + (i % 2) * 0.035
    function point(u, v, delta = 0) {
      let t = a + (u - 0.5) * (0.84 + 0.04 * v),
        k = 1 + 0.62 * v + 0.22 * v * v + delta
      return [
        Math.sin(t) * (0.156 * k + 0.032 * v),
        -v * (len - 0.072 * Math.abs(u - 0.5)),
        Math.cos(t) * 0.118 * k - 0.076 * v * v,
      ]
    }
    grid(f, i % 2 ? robe : light, 7, 6, (u, v) => point(u, v))
    for (let [w, h, c] of [
      [0.11, 0.068, ink],
      [0.085, 0.011, gold],
      [0.04, 0.008, bronze],
    ])
      grid(f, c, 7, 1, (u, v) => point(u, 1 - w + v * h, 0.008 + w * 0.009))
    for (let k of [0, 0.97]) grid(f, bronze, 1, 6, (u, v) => point(k + 0.025 * u, v, 0.009))
    pack(f)
  }

  // Scabbard hung at left hip
  let sheath = group(hip, 'Scabbard', 0.184, 0.024, 0.132)
  sheath.rotation.set(-0.32, 0.22, 0.05)
  rod(sheath, ink, [0, 0, 0], [0, 0, -1.08], 0.032, 0.022, 12)
  for (let t of [0, 0.066, 0.24, 0.26, 0.94, 1.04])
    rod(sheath, t === 0.24 ? red : gold, [0, 0, -t], [0, 0, -t - 0.022], 0.036 - t * 0.01, 0.036 - t * 0.01)
  tube(
    sheath,
    red,
    [
      [0.024, 0, 0],
      [0.066, -0.152, -0.055],
      [0.068, -0.145, -0.16],
      [0.032, 0, -0.24],
    ],
    0.0075,
  )
  pack(sheath)

  // Fitted Silk Scarf Collar + Streaming Double Ribbons
  for (let i = 0; i < 3; i++) {
    let m = ring(chest, i % 2 ? silk : red, 0, 0.258 + i * 0.024, 0, 0.118 - i * 0.008, 0.031, 0.85)
    m.rotation.z = 0.11 * (i % 2 ? 1 : -1)
    m.rotation.y = 0.1 * i
  }
  for (let i = 0; i < 2; i++) {
    let parent = group(chest, 'Knot_' + i, 0.072, 0.305, -0.105),
      chain = []
    ball(parent, red, 0, 0, 0, 0.048, 0.044, 0.046)
    for (let j = 0; j < 8; j++) {
      let r = group(parent, 'Silk_' + i + '_' + j, 0, 0, j ? -0.132 : 0),
        w = (i ? 0.038 : 0.062) * (1 - 0.026 * j)
      let pt = (u, v) => [
        (u * 2 - 1) * w * (1 - 0.024 * v),
        0.008 * Math.sin(u * PI * 2),
        -v * (j === 7 ? 0.142 - Math.abs(0.65 - u) * 0.115 : 0.136),
      ]
      grid(r, i ? red : silk, 5, 1, pt)
      grid(r, gold, 1, 1, (u, v) => {
        let q = pt(0.09 + 0.043 * u, v)
        q[1] += 0.001
        return q
      })
      chain.push(r)
      parent = r
      pack(r)
    }
    tails.push(chain)
  }

  // Sculpted Realistic Human Head (1:7.7 adult proportion!)
  form(head, hair, [
    [-0.02, 0.054, 0.064],
    [0.024, 0.078, 0.086],
    [0.108, 0.096, 0.102],
    [0.184, 0.088, 0.096],
    [0.214, 0.046, 0.054],
  ])
  // Sculpted Face + Jawline
  form(head, skin, [
    [-0.015, 0.044, 0.052, 0, 0.034],
    [0.032, 0.074, 0.078, 0, 0.028],
    [0.098, 0.084, 0.084, 0, 0.024],
    [0.165, 0.076, 0.078, 0, 0.016],
  ])
  // Half-Face Iron Mask (lower nose & jaw)
  form(
    head,
    armor,
    [
      [-0.022, 0.044, 0.06, 0, 0.044],
      [0.028, 0.078, 0.076, 0, 0.038],
      [0.072, 0.086, 0.068, 0, 0.04],
      [0.084, 0.072, 0.064, 0, 0.038],
    ],
    12,
  )
  for (let s of [-1, 1]) {
    // Side hair locks framing cheekbones
    tube(
      head,
      hair,
      [
        [s * 0.078, 0.158, 0.048],
        [s * 0.088, 0.105, 0.066],
        [s * 0.084, 0.038, 0.074],
        [s * 0.098, -0.048, 0.06],
      ],
      0.015,
    )
    for (let i = 0; i < 3; i++)
      tube(
        head,
        hair,
        [
          [s * 0.072, 0.152, -0.056],
          [s * (0.096 + i * 0.01), 0.048, -0.078],
          [s * (0.08 + 0.02 * i), -0.12, -0.135],
          [s * (0.12 + 0.018 * i), -0.23, -0.18],
        ],
        0.02 - i * 0.003,
      )
    // Sharp eyes & focused brow
    ball(head, black, s * 0.038, 0.098, 0.098, 0.034, 0.011, 0.007).rotation.z = s * 0.22
    ball(head, glow(enemy ? 0xff4219 : 0xffdf92), s * 0.038, 0.098, 0.105, 0.02, 0.0038, 0.003).rotation.z = s * 0.22
    for (let j = 0; j < 2; j++)
      tube(
        head,
        j ? bronze : gold,
        [
          [0, 0.066 - j * 0.028, 0.114],
          [s * 0.04, 0.054 - j * 0.02, 0.102],
          [s * 0.076, 0.068 - j * 0.018, 0.076],
        ],
        0.0035,
        5,
      )
  }
  jewel(head, 0, 0.046, 0.116, 0.026, gold)

  // Bamboo Rain Hat (斗笠) for 沈砚 / War Horns for Enemies
  if (!enemy) {
    let hat = group(head, 'Rain_Hat', 0, 0.15, 0)
    hat.rotation.x = 0.12
    hat.rotation.z = -0.055
    form(
      hat,
      ink,
      [
        [-0.014, 0.378],
        [0.002, 0.384],
        [0.044, 0.26],
        [0.154, 0.078],
        [0.16, 0.048],
      ],
      40,
    )
    for (let j = 0; j < 40; j++) {
      let a = (TAU * j) / 40
      grid(hat, j % 2 ? 0x37302b : 0x483527, 2, 2, (u, v) => {
        let t = a + (u * TAU) / 40,
          d = [0.385, 0.262, 0.076][v * 2]
        return [Math.sin(t) * d, [0.004, 0.048, 0.158][v * 2], Math.cos(t) * d]
      })
      if (j % 4 === 0)
        tube(
          hat,
          bronze,
          [
            [0.382, 0.005],
            [0.262, 0.049],
            [0.074, 0.158],
          ].map(([r, y]) => [r * Math.sin(a), y, r * Math.cos(a)]),
          0.0032,
          5,
        )
    }
    for (let [y, r, t, c] of [
      [0, 0.383, 0.007, gold],
      [0.013, 0.364, 0.0045, ink],
      [0.048, 0.262, 0.0038, bronze],
      [0.156, 0.076, 0.008, gold],
      [0.174, 0.054, 0.01, red],
    ])
      ring(hat, c, 0, y, 0, r, t)
    cyl(hat, armor, 0, 0.174, 0, 0.038, 0.066, 0.04)
    ball(hat, gold, 0, 0.198, 0, 0.022)
    for (let s of [-1, 1]) {
      let x = s * 0.315
      rod(hat, bronze, [x, 0, 0.035], [x, -0.135, 0.035], 0.0028)
      ball(hat, gold, x, -0.134, 0.035, 0.014)
      cyl(hat, red, x, -0.19, 0.035, 0.008, 0.019, 0.086)
    }
    pack(hat)
  } else {
    band(head, red, 0.146, 0.102, 0.112, 0.042)
    for (let s of [-1, 1]) {
      let h = boss ? 0.27 : 0.15
      rod(head, gold, [s * 0.068, 0.142, 0.064], [s * 0.145, h, 0.044], 0.036, 0.022)
      rod(head, pale, [s * 0.145, h, 0.044], [s * 0.175, h + 0.115, 0.065], 0.022, 0.001)
    }
    ball(head, hair, 0, 0.215, -0.048, 0.064, 0.074, 0.065)
  }

  if (boss) {
    for (let s of [-1, 1]) {
      let arm = limbs[s === 1 ? 1 : 0].arm
      for (let j = 0; j < 3; j++) {
        let x = s * (0.068 + j * 0.034),
          z = (j - 1) * 0.056
        rod(arm, bronze, [x, -0.068, z], [x + s * 0.095, 0.1, z], 0.04, 0.031)
        rod(arm, gold, [x + s * 0.095, 0.1, z], [x + s * 0.11, 0.198 - j * 0.022, z], 0.031, 0.002)
      }
      for (let j = 0; j < 4; j++) {
        let points = [
          [s * 0.022, 0.195, -0.048],
          [s * (0.06 + j * 0.019), 0.29 + j * 0.022, -0.16],
          [s * (0.14 + j * 0.038), 0.286, -0.3],
          [s * (0.158 + j * 0.048), 0.105, -0.415],
        ]
        tube(head, j % 2 ? 0xac1717 : 0xf33711, points, 0.021 - j * 0.002)
      }
    }
    jewel(head, 0, 0.15, 0.118, 0.06, glow(0xff2606))
  }

  // Sleek Long Tang-Style 横刀 (1.34m razor blade cleanly gripped in right hand)
  const sword = group(limbs[0].hand, 'Blade', -0.006, -0.062, 0.006)
  rod(sword, leather, [0, 0, -0.27], [0, 0, 0.118], 0.018, 0.018)
  for (let j = 0; j < 13; j++) {
    let z = -0.25 + j * 0.027
    rod(sword, j % 3 ? bronze : gold, [0, 0, z], [0, 0, z + 0.008], 0.02, 0.02)
  }
  rod(sword, gold, [0, 0, -0.292], [0, 0, -0.254], 0.025, 0.021)
  ball(sword, gold, 0, 0, 0.118, 0.048, 0.095, 0.016)
  ball(sword, armor, 0, 0, 0.127, 0.039, 0.082, 0.018)
  rod(sword, gold, [0, 0, 0.132], [0, 0, 0.2], 0.03, 0.025)
  for (let s of [-1, 1]) {
    grid(sword, steel, 1, 10, (u, t) => [
      s * (0.005 + 0.006 * u) * (1 - t * 0.65),
      0.045 * t * t + 0.028 * (1 - u) * (1 - t ** 15),
      bladeZ(t),
    ])
    grid(sword, pale, 1, bladeSteps, (u, t) => [
      s * (0.011 - 0.01 * u) * (1 - t * 0.65),
      bevel(t,u),
      bladeZ(t),
    ])
    grid(sword, jade, 1, 10, (u, t) => [s * 0.012 * (1 - t * 0.6), 0.045 * t * t - 0.003 * u, 0.21 + 1.04 * t])
  }
  if (boss) sword.scale.set(1.5, 1.52, 1.18)
  pack(sword)

  let tip = group(sword, 'Edge_tip', 0, 0.045, 1.32),
    base = group(sword, 'Edge_base', 0, 0, 0.22)

  for (let l of limbs) for (let o of [l.arm, l.fore, l.hand, l.thigh, l.shin, l.foot]) pack(o)
  for (let o of [hip, body, chest, head]) pack(o)
  if (boss) root.scale.setScalar(1.22)

  root.traverse((o) => { if (o.isMesh) o.castShadow = false })
  const actor={ root, hip, body, chest, head, limbs, flaps, tails, sword, tip, base, type };return type?actor:bindHero(actor)
}
