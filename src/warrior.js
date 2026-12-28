import {bladeSteps,bevel,bladeZ} from './edge.js'
import {
  T,
  PI,
  TAU,
  group,
  metal,
  glow,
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
// 《霜渡》真人比例武侠建模 (7.7-Head Athletic Human Proportions + Articulated Spine)
// 100% compatible with original warrior(type) return contract & export.js GLTF
// ============================================================================
import {bindHero} from './rig.js'
export function warrior(type = 0) {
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
