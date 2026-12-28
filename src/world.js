import {
  T,
  PI,
  TAU,
  V,
  rng,
  group,
  mesh,
  mat,
  metal,
  glow,
  box,
  ball,
  cyl,
  form,
  ring,
  rod,
  tube,
  grid,
  geo,
  pack,
} from './mesh.js'
import {
  TREES,
  ROCKS,
  BAMBOO,
  FORK_STONES,
  MAST,
  LAND,
  PATHS,
  WEIR,
  FERRY,
  GUARDS,
  GATE_POSTS,
} from './valley.js'
export function world(scene) {
  const rand = rng(4837),
    rr = (a, b) => a + rand() * (b - a),
    pick = (a) => a[Math.floor(rand() * a.length)]
  scene.background = new T.Color(0xffebcd)
  scene.fog = new T.FogExp2(0xe7d9cb, 0.0135)
  scene.add(new T.HemisphereLight(0xffefe5, 0xc3c2e8, 1.62))
  const sun = new T.DirectionalLight(0xffdeb0, 2.43)
  sun.position.set(-16, 23, -11)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 71 })
  sun.shadow.bias = -0.00023
  sun.shadow.normalBias = 0.026
  sun.shadow.radius = 2
  scene.add(sun)
  let fill = new T.DirectionalLight(0xc7e4ff, 0.82)
  fill.position.set(4, 4, 8)
  scene.add(fill)
  const sky = new T.Mesh(
    new T.SphereGeometry(158, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;
 void main(){
 vec3 d=normalize(v);float h=max(d.y,0.);
 vec3 c=mix(vec3(1.,.819,.634),vec3(.136,.393,.54),smoothstep(.01,.66,h));
 float l=length(d-normalize(vec3(-.46,.355,-1.)));
 c+=vec3(.93,.56,.17)*exp(-l*5.)+vec3(2.)*(1.-smoothstep(.057,.061,l));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  scene.add(sky)
  const wood = 0x40191a,
    lacquer = 0xb22d19,
    trim = 0xc38744,
    roof = 0x202b36,
    tile = 0x354752,
    rock = 0x77777c,
    dark = 0x333846
  const back = group(scene, 'Cloud_sea'),
    stage = group(scene, 'Courtyard'),
    gates = [],
    trees = []
  function peak(a, r, h, w) {
    let x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      sh = rr(-0.31, 0.31) * w
    // Keep every background crag outside the 104m walled valley. Previously
    // the 34–53m inner ring could land on the walkable ring and hide the twin
    // guards / fill the follow camera.
    const keep = 56 + w * 1.35,
      span = Math.max(Math.abs(x), Math.abs(z))
    if (span < keep) {
      const k = (keep + 1.5) / Math.max(span, 0.001)
      x *= k
      z *= k
    }
    const c = pick([0x28505e, 0x304658, 0x385967, 0x53636a])
    let m = form(
      back,
      c,
      [
        [-8, w * 1.28, w],
        [h * 0.36, w * 0.77, w * 0.7, sh * 0.5],
        [h * 0.83, w * 0.55, w * 0.66, sh],
        [h, w * 0.31, w * 0.46, sh * 1.6],
        [h * 1.06, w * 0.11, w * 0.23, sh * 1.35],
      ],
      8,
    )
    m.position.set(x, 0, z)
    m.geometry = m.geometry.toNonIndexed()
    m.geometry.computeVertexNormals()
  }
  for (let i = 0; i < 86; i++) peak(rr(0, TAU), rr(42, 89), rr(6, 35), rr(4, 11))
  for (let i = 0; i < 26; i++) peak(rr(0, TAU), rr(34, 53), rr(2, 14), rr(3, 6))
  box(back, 0x38626c, 0, -2.6, 0, 145, 0.2, 145)
  for (let i = 0; i < 300; i++)
    box(back, 0xc4c3b0, rr(-38, 38), -2.487, rr(-38, 38), rr(0.38, 4), 0.012, rr(0.03, 0.16))
  pack(back)
  back.children.forEach((o) => (o.castShadow = false))
  // Large ashlar tiles, bevels and dry stone variation
  box(stage, dark, 0, -1.58, 0, 30.4, 3.1, 30.4)
  let stones = group(scene, 'Stone_tiles')
  for (let x = -9; x < 9; x++)
    for (let z = -10; z < 10; z++) {
      let w = 30 / 18,
        d = 1.5
      let col = new T.Color(
        pick([0x909093, 0x969599, 0x81888e, 0x87888c, 0x83868d, 0x8c8c8e, 0x89888b]),
      ).multiplyScalar(rr(0.91, 1.07))
      let m = box(
        stones,
        col,
        (x + 0.5) * w,
        -0.075 + rr(-0.002, 0.001),
        (z + 0.5) * d,
        w - 0.014,
        0.148,
        d - 0.014,
      )
      m.castShadow = false
    }
  pack(stones)
  let surface = (stones.children[0].material = stones.children[0].material.clone())
  surface.onBeforeCompile = (sh) => {
    sh.vertexShader =
      'varying vec3 wp;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wp=position;')
    sh.fragmentShader =
      `varying vec3 wp;
 float hash2(vec2 p){return fract(sin(dot(p,vec2(41.43,289.1)))*3147.32);}
 float grit(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);}
 ` +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 p=wp.xz;float n=.75+.26*grit(p*1.6)+.26*grit(p*83.);
 vec2 e=abs(fract(p/vec2(1.666667,1.5))-.5);
 n*=1.-.4*smoothstep(.47,.5,max(e.x,e.y));diffuseColor.rgb*=n;`,
      )
  }
  const emblem = group(scene, 'Bronze_Inlay'),
    brass = 0xbf985e,
    slate = 0x45434a
  function circle(r, t, c, y = 0.007) {
    let m = mesh(emblem, new T.RingGeometry(r - t, r, 144), c, 0, y, 0)
    m.rotation.x = -PI / 2
  }
  for (let r of [1.08, 4.7, 5.54, 10.83, 11.45]) {
    circle(r, 0.087, slate)
    circle(r - 0.028, 0.025, brass, 0.011)
  }
  for (let i = 0; i < 64; i++) {
    let a = (TAU * i) / 64,
      s = Math.sin(a),
      c = Math.cos(a)
    box(emblem, brass, s * 5.08, 0.008, c * 5.08, 0.047, 0.008, i % 4 ? 0.177 : 0.617).rotation.y = a
    box(emblem, slate, s * 11.1, 0.008, c * 11.1, 0.076, 0.008, i % 4 ? 0.21 : 0.49).rotation.y = a
    if (i % 8 === 0) {
      for (let k of [0, 1]) {
        let v = V(s, 0, c),
          w = V(c, 0, -s),
          p = [
            [1.19, 0],
            [3.52, k ? 0.22 : 0.4],
            [4.56, 0],
            [3.52, k ? -0.22 : -0.4],
          ].map(([r, d]) => v.clone().multiplyScalar(r).addScaledVector(w, d).toArray())
        mesh(emblem, geo(p, [0, 1, 2, 2, 3, 0]), k ? slate : brass, 0, 0.009 + k * 0.004, 0)
      }
    }
  }
  pack(emblem)
  emblem.children.forEach((o) => (o.castShadow = false))
  function lamp(p, x, y, z, k = 1) {
    let a = group(p, 'Lantern', x, y, z)
    a.scale.setScalar(k)
    cyl(a, wood, 0, 0.397, 0, 0.022, 0.02, 0.46)
    form(
      a,
      glow(0xff5021),
      [
        [-0.27, 0.119],
        [-0.208, 0.221],
        [-0.093, 0.255],
        [0.093, 0.255],
        [0.208, 0.221],
        [0.27, 0.119],
      ],
      8,
    )
    for (let i of [-1, 1]) {
      cyl(a, trim, 0, i * 0.253, 0, 0.164, 0.164, 0.06, 8)
      cyl(a, wood, 0, i * 0.196, 0, 0.224, 0.224, 0.022, 8)
    }
    for (let j = 0; j < 4; j++) {
      let t = (TAU * j) / 4
      tube(
        a,
        lacquer,
        [
          [0.23, 0.17],
          [0, 0.257],
          [-0.23, 0.17],
        ].map(([y, r]) => [r * Math.sin(t), y, r * Math.cos(t)]),
        0.008,
        4,
        4,
      )
    }
    cyl(a, lacquer, 0, -0.46, 0, 0.019, 0.041, 0.35)
  }
  function eaves(p, y, w, d, h, detail = 1) {
    let cap = group(p, 'Roof', 0, y, 0)
    for (let i = 0; i < 4; i++) {
      let side = group(cap, 'Side')
      side.rotation.y = (i * PI) / 2
      let width = i % 2 ? d : w,
        depth = i % 2 ? w : d,
        ridge = Math.max(0, width - depth)
      function pt(u, v, offset = 0) {
        let x = u * 2 - 1,
          z = v * depth,
          wide = ridge + (width - ridge) * v
        return [wide * x, h * (1 - v) ** 2 + 0.12 * v + 0.61 * Math.abs(x) ** 5 * v ** 3 + offset, z]
      }
      grid(side, roof, 10, 4, (u, v) => pt(u, v))
      grid(side, tile, 10, 1, (u, v) => pt(u, 1, -v * 0.18))
      grid(side, trim, 10, 1, (u, v) => pt(u, 1, -0.16 + v * 0.044))
      let count = Math.round(width * (detail ? 1.4 : 0.72))
      for (let j = 0; j <= count; j++) {
        let a = j / count
        tube(
          side,
          j === 0 || j === count ? trim : tile,
          [0, 0.33, 0.67, 1].map((v) => pt(a, v, 0.026)),
          j === 0 || j === count ? 0.08 : 0.037,
          4,
          4,
        )
      }
      let [x, b, z] = pt(1, 1)
      rod(side, trim, [x, b, z], [x * 1.036, b + 0.35, z * 1.037], 0.108, 0.018)
    }
    box(cap, roof, 0, h, 0, 2 * Math.max(0.2, w - d) + 0.45, 0.24, 0.32)
    box(cap, trim, 0, h + 0.11, 0, 2 * Math.max(0.2, w - d) + 0.53, 0.06, 0.35)
  }
  function hall(x, z, rot, n, size, gate = false) {
    let p = group(scene, 'Temple', x, 0, z)
    p.rotation.y = rot
    p.scale.setScalar(size)
    gates.push(p)
    // The two cardinal gates are open colonnades on the ground. Their old
    // raised base and full-width stairs blocked the south/north avenues and
    // dragged the follow camera into stone. Columns are extended to the ground,
    // so the gateway itself is the landmark and the road stays walkable.
    if (!gate) box(p, rock, 0, -0.41, 0, 12, 2.7, 7.4)
    if (!gate)
      for (let i = 0; i < 7; i++)
        box(p, 0x9c9790, 0, i * 0.144 + 0.048, 5.89 - i * 0.368, 7.38, 0.144, 0.42)
    for (let j = 0; j < n; j++) {
      let tower = group(p, 'Storey', 0, 1 + j * 3.32, 0),
        w = 5.53 - j * 0.55,
        d = 3.23 - j * 0.28
      if (j > 0 || !gate) box(tower, wood, 0, 1.64, 0, w * 1.57, 3.3, d * 1.4)
      for (let s of [-1, 1]) {
        for (let k of [-1, -0.51, 0.51, 1]) {
          let a = k * (w - 0.84),
            b = s * (d - 0.52)
          cyl(tower, lacquer, a, 1.63, b, 0.144, 0.214, 3.26)
          if (gate && j === 0) cyl(tower, lacquer, a, -0.56, b, 0.144, 0.214, 1.12)
          for (let y of [0.28, 0.47, 2.65, 2.91]) cyl(tower, trim, a, y, b, 0.222, 0.222, 0.083)
          cyl(tower, dark, a, 0.127, b, 0.29, 0.37, 0.34, 8)
          box(tower, wood, a, 3.02, b, 0.85, 0.23, 1.34)
          box(tower, trim, a, 3.18, b, 1.16, 0.12, 1.66)
          if (j === 0 && s === 1) lamp(tower, a * 0.875, 2.17, b + 0.59, 1.34)
        }
        box(tower, lacquer, 0, 2.963, s * (d - 0.59), w * 1.92, 0.41, 0.31)
        box(tower, trim, 0, 2.8, s * (d - 0.59), w * 1.95, 0.056, 0.36)
        if (j > 0 || !gate)
          for (let k = -4; k <= 4; k++) {
            let a = k * w * 0.157
            box(tower, 0xe49854, a, 1.654, s * d * 0.71, w * 0.113, 1.63, 0.07)
            box(tower, wood, a, 1.654, s * d * 0.74, 0.065, 1.69, 0.05)
            for (let u of [-1, 1]) box(tower, wood, a, 1.654 + u * 0.43, s * d * 0.74, w * 0.126, 0.06, 0.05)
          }
      }
      eaves(tower, 3.34, w + 0.78, d + 0.83, 2.08, j === 0)
    }
    if (gate) {
      box(p, trim, 0, 3.891, 2.956, 2.74, 1.04, 0.142)
      box(p, roof, 0, 3.891, 3.033, 2.62, 0.91, 0.06)
      const canvas = document.createElement('canvas')
      canvas.width = 768
      canvas.height = 256
      let ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffd187'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '202px STXingkai, KaiTi, serif'
      ctx.fillText('枫隐台', 384, 139)
      let map = new T.CanvasTexture(canvas)
      map.colorSpace = T.SRGBColorSpace
      let plaque = mesh(
        p,
        new T.PlaneGeometry(2.49, 0.84),
        new T.MeshBasicMaterial({ map, transparent: true }),
        0,
        3.89,
        3.069,
      )
      plaque.castShadow = false
    }
    pack(p, true)
  }
  hall(0, -24, 0, 2, 1, true)
  hall(-48, 0, PI / 2, 1, 1.05)
  hall(48, 0, -PI / 2, 2, 0.92)
  hall(0, 24, PI, 1, 1.05, true)
  hall(-24, -46, 0.18, 5, 0.87)
  hall(26, -44, -0.35, 4, 0.76)
  hall(28, 38, PI - 0.3, 3, 0.81)
  // Low stone rails and ornamental lantern posts
  for (let i = 0; i < 4; i++) {
    let side = group(stage, 'Rail')
    side.rotation.y = (PI * i) / 2
    for (let j = -7; j <= 7; j++) {
      let x = j * 2
      if (Math.abs(j) < 2) continue
      box(side, rock, x, 0.43, -14.77, 0.31, 0.96, 0.34)
      box(side, 0xb8aea2, x, 0.87, -14.77, 0.44, 0.11, 0.45)
      ball(side, rock, x, 1, -14.77, 0.173, 0.193, 0.173, 8)
      if (!(j >= -2 && j <= 1) && j !== 7) for (let y of [0.619, 0.21]) box(side, rock, x + 1, y, -14.77, 2, 0.17, 0.22)
      if (Math.abs(j) === 2 || Math.abs(j) === 6) {
        cyl(side, wood, x, 1.93, -15.38, 0.089, 0.123, 3.87)
        box(side, lacquer, x, 3.72, -15.29, 1.43, 0.134, 0.22)
        for (let s of [-1, 1]) lamp(side, x + s * 0.51, 3.07, -15.29, 0.94)
      }
    }
  }
  // Tiered stone lanterns and pennants at the outer corners. The old low-poly
  // garden crags and bushes were removed: they sat inside the new walkable
  // ring, blocked the southwest paths and filled the follow camera.
  for (let i = 0; i < 4; i++) {
    let edge = group(stage, 'Garden')
    edge.rotation.y = (i * PI) / 2
    for (let s of [-1, 1]) {
      let post = group(edge, 'Stone_light', s * 7, 0, -15.95)
      form(
        post,
        dark,
        [
          [-1, 0.54],
          [0.13, 0.54],
          [0.26, 0.39],
          [0.41, 0.26],
          [1.11, 0.19],
          [1.23, 0.47],
          [1.3, 0.47],
        ],
        8,
      )
      cyl(post, glow(0xffbd56), 0, 1.61, 0, 0.286, 0.284, 0.59, 6)
      for (let a = 0; a < 6; a++)
        cyl(
          post,
          dark,
          0.29 * Math.cos((a * PI) / 3),
          1.61,
          0.29 * Math.sin((a * PI) / 3),
          0.036,
          0.036,
          0.62,
          6,
        )
      form(
        post,
        dark,
        [
          [1.88, 0.57],
          [1.96, 0.56],
          [2.17, 0.19],
          [2.27, 0.098],
        ],
        6,
      )
      ball(post, trim, 0, 2.32, 0, 0.116)
      // Swallowtail pennants flanking the entrance
      let flag = group(edge, 'Standard', s * 5.7, 0, -17.1)
      cyl(flag, wood, 0, 2.55, 0, 0.05, 0.088, 5.8)
      rod(flag, trim, [-0.84, 5.18, 0], [0.84, 5.18, 0], 0.046)
      cyl(flag, trim, 0, 5.63, 0, 0.008, 0.126, 0.53, 6)
      function cloth(u, v, d = 0) {
        return [
          (u - 0.5) * 1.26 + s * 0.19 * v * v,
          5.14 - 3.54 * v + Math.min(u, 1 - u) * v ** 7,
          0.158 * Math.sin(v * 9 + u * 1.88) * v + 0.177 * v + d,
        ]
      }
      grid(flag, i % 2 ? 0x183f4a : 0x981d14, 8, 18, (u, v) => cloth(u, v))
      for (let a of [0.055, 0.906]) grid(flag, trim, 1, 18, (u, v) => cloth(a + u * 0.035, v, 0.01))
      for (let a of [0, 1])
        grid(flag, trim, 6, 1, (u, v) =>
          cloth(0.19 + 0.62 * u, 0.37 + (a ? 1 : -1) * (0.145 - 0.24 * Math.abs(u - 0.5)) + 0.016 * v, 0.015),
        )
      grid(flag, trim, 4, 1, (u, v) =>
        cloth(0.38 + 0.24 * u, 0.383 + (2 * v - 1) * (0.092 - 0.18 * Math.abs(u - 0.5)), 0.036),
      )
    }
  }
  pack(stage, true)
  // ==========================================================================
  // Seamless 100m x 100m Open World Expansion (4 Cardinal Zones + Stream/Bridge)
  // ==========================================================================
  const openZone = group(scene, 'Open_Sanctuary')
  // Expansive highland ground terrace so zero void exists across +-55m
  box(openZone, 0x625d58, 0, -0.58, 0, 118, 1.0, 118)
  // 4 Stone-paved cardinal avenues radiating from 枫隐台 (+-15 -> +-48)
  const pave = 0x8e867c,
    curb = 0xb5aa9b,
    moss = 0x455348,
    water = 0x4fa6ad
  // South Avenue (枫门古道) & North Avenue (镇关御阶)
  box(openZone, pave, 0, -0.05, 31.5, 7.6, 0.1, 34)
  box(openZone, pave, 0, -0.05, -31.5, 7.6, 0.1, 34)
  // West Avenue (寒溪竹桥) & East Avenue (试剑石林)
  box(openZone, pave, -31.5, -0.05, 0, 34, 0.1, 7.6)
  box(openZone, pave, 31.5, -0.05, 0, 34, 0.1, 7.6)
  // North Grand Sanctuary Plaza (镇关广场)
  box(openZone, pave, 0, -0.04, -39, 24, 0.12, 18)
  ring(openZone, trim, 0, 0.03, -39, 6.2, 0.12, 1, 24)
  // East Sword-Trial Clearing (东·试剑石林)
  cyl(openZone, pave, 34, -0.04, 0, 9.5, 9.8, 0.12, 20)
  ring(openZone, trim, 34, 0.03, 0, 6.6, 0.1, 1, 24)
  // West Frost Stream (寒溪) + Vermilion-Rail Stone Bridge (拱桥)
  box(openZone, glow(water), -24, -0.09, 0, 6.4, 0.06, 98)
  box(openZone, 0x9ef0f2, -24, -0.055, 0, 1.2, 0.02, 98)
  // Bridge deck & vermilion railings spanning x = -28..-20
  box(openZone, curb, -24, 0.08, 0, 9.2, 0.24, 7.8)
  for (let sz of [-3.6, 3.6]) {
    box(openZone, lacquer, -24, 0.72, sz, 9.2, 0.12, 0.18)
    for (let bx of [-28.2, -25.4, -22.6, -19.8]) {
      box(openZone, lacquer, bx, 0.48, sz, 0.24, 0.88, 0.24)
      ball(openZone, trim, bx, 0.96, sz, 0.14, 0.14, 0.14, 6)
    }
  }
  // South Maple Gate Pillars & Lanterns along all 4 avenues
  for (let sx of [-4.4, 4.4]) {
    cyl(openZone, lacquer, sx, 2.5, 36, 0.24, 0.3, 5.0, 8)
    box(openZone, trim, sx, 4.8, 36, 0.9, 0.22, 0.9)
    for (let z of [20, 31, 42, -20, -31, -44]) {
      cyl(openZone, wood, sx * 1.1, 1.5, z, 0.08, 0.1, 3.0, 6)
      ball(openZone, glow(0xff6b2e), sx * 1.1, 3.05, z, 0.22, 0.28, 0.22, 6)
    }
  }
  box(openZone, roof, 0, 5.15, 36, 11.2, 0.42, 1.3)
  box(openZone, trim, 0, 4.82, 36, 9.8, 0.14, 0.6)
  // East Sword-Trial Monoliths & Crags
  for (let [mx, mz, mh, mr] of ROCKS) {
    let rockCol = mh > 5 ? 0x4b525e : 0x595e66
    let m = mesh(openZone, new T.DodecahedronGeometry(1, 0), rockCol, mx, mh * 0.42, mz)
    m.scale.set(mr, mh * 0.55, mr * 0.85)
    m.rotation.y = mx * 0.37 + mz * 0.19
  }
  // Low mossy stone boundary walls at +-51m so the open valley feels naturally enclosed
  for (let side of [-1, 1]) {
    box(openZone, moss, 0, 0.8, side * 52, 106, 2.2, 2.4)
    box(openZone, moss, side * 52, 0.8, 0, 2.4, 2.2, 106)
  }
  pack(openZone, true)
  openZone.children.forEach((o) => {
    o.castShadow = false
    o.receiveShadow = true
  })
  // ==========================================================================
  // 西南 · 芦滩旧渡（Southwest ferry）
  // 南门岔口 → 车辙入芦苇 → 旧渡汀步 → 西岸观桥处 → 旧石堰 → 东岸竹径 → 西门
  // ==========================================================================
  const valley = group(scene, 'Southwest_Ferry')
  const vr = rng(77041)
  function ribbon(parent, pts, width, color, y = 0.002, lateral = 0) {
    const curve = new T.CatmullRomCurve3(
      pts.map(([x, z]) => new T.Vector3(x, y, z)),
      false,
      'centripetal',
    )
    const n = Math.max(6, Math.ceil(curve.getLength() / 0.45))
    const samples = curve.getSpacedPoints(n)
    const edges = [],
      idx = []
    for (let i = 0; i <= n; i++) {
      const p = samples[i],
        a = samples[Math.max(0, i - 1)],
        b = samples[Math.min(n, i + 1)]
      const tx = b.x - a.x,
        tz = b.z - a.z,
        l = Math.hypot(tx, tz) || 1
      const nx = -tz / l,
        nz = tx / l
      const cx = p.x + nx * lateral,
        cz = p.z + nz * lateral
      edges.push(
        [cx + nx * width * 0.5, y, cz + nz * width * 0.5],
        [cx - nx * width * 0.5, y, cz - nz * width * 0.5],
      )
      if (i < n) {
        const k = i * 2
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(edges.flat(), 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const m = mesh(parent, g, mat(color, true), 0, 0, 0)
    m.castShadow = false
    m.receiveShadow = true
    return m
  }
  function distToPolyline(x, z, pts) {
    let best = Infinity
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0],
        az = pts[i][1],
        bx = pts[i + 1][0],
        bz = pts[i + 1][1]
      const dx = bx - ax,
        dz = bz - az
      const l2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2))
      best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)))
    }
    return best
  }
  const pathEntries = Object.values(PATHS)
  function pathClearance(x, z) {
    let best = Infinity
    for (const p of pathEntries)
      best = Math.min(best, distToPolyline(x, z, p.points) - p.width * 0.5)
    return best
  }

  // Raised south-west ground. The stream strip between the two banks is left
  // open so the existing water surface remains visible.
  for (const r of LAND) {
    const m = box(
      valley,
      r.color,
      (r.x1 + r.x2) * 0.5,
      -0.11,
      (r.z1 + r.z2) * 0.5,
      r.x2 - r.x1,
      0.2,
      r.z2 - r.z1,
    )
    m.castShadow = false
    m.receiveShadow = true
  }

  // Old stone weir and shallow ferry causeway: flush stone tops at y = 0, deep
  // water still blocked outside the crossing bands by valley.js.
  function causeway(centerZ, half, palette, seed) {
    const cr = rng(seed)
    const rows = [centerZ - half * 0.5, centerZ + half * 0.5]
    const cols = 8,
      gap = 0.035,
      span = 8.8
    const w = (span - gap * (cols - 1)) / cols
    const depth = half - 0.02
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < cols; i++) {
        const x = -28.4 + w * 0.5 + i * (w + gap)
        const col = palette[Math.floor(cr() * palette.length)]
        const m = box(valley, col, x, -0.05, rows[r], w, 0.1, depth)
        m.rotation.y = (cr() - 0.5) * 0.035
        m.castShadow = false
        m.receiveShadow = true
      }
  }
  causeway(WEIR.z, WEIR.half, [0x7b786e, 0x878176, 0x706e65, 0x8c8475], 8811)
  causeway(FERRY.z, FERRY.half, [0x817b6c, 0x8b836f, 0x777162, 0x908773], 8812)

  // Worn dirt paths; the cart ruts only run from the south stone road into the
  // reed beds and stop at the east ferry landing.
  ribbon(valley, PATHS.forkTrail.points, PATHS.forkTrail.width, 0x8b795c, 0.002)
  ribbon(valley, PATHS.westBank.points, PATHS.westBank.width, 0x847354, 0.002)
  ribbon(valley, PATHS.observationToWeir.points, PATHS.observationToWeir.width, 0x827253, 0.0022)
  ribbon(valley, PATHS.eastBamboo.points, PATHS.eastBamboo.width, 0x7d7457, 0.002)
  ribbon(valley, PATHS.fightTrail.points, PATHS.fightTrail.width, 0x7c6e54, 0.0024)
  const rutPoints = [
    [1.4, 28.55],
    [0, 28.95],
    ...PATHS.forkTrail.points,
  ]
  for (const side of [-0.46, 0.46])
    ribbon(valley, rutPoints, 0.14, 0x3f3327, 0.004, side)

  // The two stones framing the fork ("石缝").
  for (const [i, s] of FORK_STONES.entries()) {
    const m = mesh(
      valley,
      new T.DodecahedronGeometry(1, 0),
      i ? 0x57585c : 0x616166,
      s.x,
      s.h * 0.33,
      s.z,
    )
    m.scale.set(s.r * 1.16, s.h * 0.63, s.r * 0.94)
    m.rotation.y = 0.45 + i
  }

  // Broken mast in the reeds beside the old ferry landing.
  {
    const m = group(valley, 'Broken_Mast', MAST.x, 0, MAST.z)
    rod(m, 0x3d2b23, [0, 0.05, 0], [0.5, 4.05, 0.32], 0.18, 0.1, 6)
    rod(m, 0x30221c, [0.5, 4.05, 0.32], [0.68, 4.7, 0.43], 0.085, 0.02, 5)
    rod(m, 0x3a2920, [0.3, 3.28, 0.2], [1.46, 3.0, 0.56], 0.055, 0.028, 5)
    rod(m, 0x2b201a, [0.03, 0.3, 0], [0.42, 0.14, 0.1], 0.1, 0.035, 5)
    grid(m, 0x9c8a68, 5, 5, (u, v) => [
      0.48 + u * 0.9 + 0.07 * Math.sin(v * 3 + u * 2.6),
      3.18 - v * (1.14 - 0.3 * Math.abs(u - 0.5)),
      0.28 + u * 0.36 + v * 0.16,
    ])
    grid(m, 0x6f6047, 1, 4, (u, v) => [
      0.48 + 0.04 * u + 0.07 * Math.sin(v * 3),
      3.18 - v * 1.14,
      0.28 + 0.02 * v,
    ])
    rod(m, 0x4b3b2b, [0.5, 4.0, 0.32], [-0.5, 0.45, 0.1], 0.018, 0.014, 4)
    for (let i = 0; i < 3; i++) {
      const p = box(m, i ? 0x4a3525 : 0x3b2a1e, -0.55 - i * 0.6, 0.13, 0.25 + i * 0.16, 1.1, 0.09, 0.28)
      p.rotation.y = 0.35 - i * 0.42
      p.rotation.z = 0.05
    }
    pack(m, true)
    m.children.forEach((o) => {
      o.castShadow = false
      o.receiveShadow = true
    })
  }

  // Simple bamboo groves; each clump gets one small collision core in valley.js.
  function bamboo(c) {
    const g = group(valley, 'Bamboo', c.x, 0, c.z)
    const br = rng(c.seed)
    for (let i = 0; i < c.count; i++) {
      const a = br() * TAU,
        d = Math.sqrt(br()) * c.spread
      const px = Math.cos(a) * d,
        pz = Math.sin(a) * d
      const h = c.height * (0.82 + br() * 0.32)
      const stalk = cyl(
        g,
        i % 3 ? (i % 2 ? 0x4e7745 : 0x41683d) : 0x587f4a,
        px,
        h * 0.5,
        pz,
        0.035,
        0.062,
        h,
        6,
      )
      stalk.rotation.z = (br() - 0.5) * 0.07
      stalk.rotation.x = (br() - 0.5) * 0.05
      for (let y = 0.48; y < h - 0.2; y += 0.56)
        cyl(g, 0x2f4b31, px, y, pz, 0.066, 0.066, 0.032, 6)
      const leaves = 4 + Math.floor(br() * 3)
      for (let k = 0; k < leaves; k++) {
        const leaf = mesh(
          g,
          new T.DodecahedronGeometry(1, 0),
          br() > 0.52 ? 0x4f7b44 : 0x60884f,
          px + (br() - 0.5) * 0.8,
          h * (0.82 + br() * 0.17),
          pz + (br() - 0.5) * 0.8,
        )
        leaf.scale.set(0.34 + br() * 0.3, 0.075 + br() * 0.09, 0.18 + br() * 0.18)
        leaf.rotation.y = br() * TAU
        leaf.rotation.z = (br() - 0.5) * 0.65
      }
    }
    pack(g, true)
    g.children.forEach((o) => {
      o.castShadow = false
      o.receiveShadow = true
    })
  }
  for (const c of BAMBOO) bamboo(c)

  // Reeds keep the path ribbons and landmark bases readable.
  {
    const reedGeo = geo(
      [
        [-0.028, 0, 0],
        [0.028, 0, 0],
        [0.018, 0.82, 0.015],
        [-0.018, 0.82, 0.015],
        [0, 0, -0.028],
        [0, 0, 0.028],
        [0.018, 0.82, 0.02],
        [0.018, 0.82, -0.02],
      ],
      [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7],
    )
    const regions = [
      { x1: -20.45, x2: -4.6, z1: 21.5, z2: 43 },
      { x1: -47.5, x2: -27.5, z1: 23, z2: 43 },
      { x1: -20.35, x2: -13.5, z1: 15.6, z2: 21.2 },
    ]
    const palette = [0x5d6b3d, 0x6d703f, 0x787044, 0x4f5e38, 0x8b7c50, 0x6c5d3c]
    const blocked = [
      ...TREES.map(([x, z, k]) => [x, z, 0.52 * k + 0.1]),
      ...ROCKS.map(([x, z, mh, mr]) => [x, z, 0.78 * mr]),
      ...BAMBOO.map((c) => [c.x, c.z, 0.36]),
      ...FORK_STONES.map((s) => [s.x, s.z, s.r]),
      [MAST.x, MAST.z, MAST.r],
      ...GATE_POSTS.map((p) => [p.x, p.z, p.r]),
      ...GUARDS.map((g) => [g.x, g.z, 1.25]),
      [-40, 21, 1.8],
    ]
    const total = 900
    const reeds = new T.InstancedMesh(
      reedGeo,
      new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
      total,
    )
    const dummy = new T.Object3D()
    const color = new T.Color()
    let placed = 0,
      attempts = 0
    while (placed < total && attempts++ < 16000) {
      const r = regions[Math.floor(vr() * regions.length)]
      const x = r.x1 + vr() * (r.x2 - r.x1),
        z = r.z1 + vr() * (r.z2 - r.z1)
      if (pathClearance(x, z) < 1.0) continue
      let ok = true
      for (const [bx, bz, br] of blocked) {
        if (Math.hypot(x - bx, z - bz) < br + 0.55) {
          ok = false
          break
        }
      }
      if (!ok) continue
      const h = 0.72 + vr() * 0.94
      dummy.position.set(x, -0.005, z)
      dummy.rotation.y = vr() * TAU
      dummy.scale.set(0.7 + vr() * 0.55, h, 0.7 + vr() * 0.55)
      dummy.updateMatrix()
      reeds.setMatrixAt(placed, dummy.matrix)
      color.setHex(palette[Math.floor(vr() * palette.length)]).multiplyScalar(0.82 + vr() * 0.32)
      reeds.setColorAt(placed, color)
      placed++
    }
    reeds.count = placed
    reeds.instanceMatrix.needsUpdate = true
    if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true
    reeds.frustumCulled = false
    valley.add(reeds)
  }
  // Gnarled limbs and layered, faceted maple crowns
  function maple(x, z, k) {
    let p = group(scene, 'Maple', x, -0.54, z)
    trees.push(p)
    p.scale.setScalar(k)
    let bark = 0x37222a
    function branch(a, b, r, end) {
      rod(p, bark, a, b, r, end, 5)
    }
    branch([0, -2, 0], [0.39, 2.1, 0], 0.71, 0.44)
    branch([0.39, 2.1, 0], [-0.21, 3.76, 0.13], 0.46, 0.31)
    let points = [],
      ids = [],
      colors = []
    function leaf(a, b, c, col) {
      let i = points.length / 3
      points.push(...a, ...b, ...c)
      ids.push(i, i + 1, i + 2)
      for (let j = 0; j < 3; j++) colors.push(...col.toArray())
    }
    let family = pick([
      [0x851121, 0xce1e0a, 0xff3c0a, 0xff892e],
      [0x98211c, 0xe54415, 0xf97419, 0xffb021],
      [0x6c1121, 0xb60a17, 0xe0130a, 0xff5110],
    ])
    for (let i = 0; i < 13; i++) {
      let a = i * 2.4,
        d = rr(2.54, 4.66) * (1 - i * 0.052),
        b = [Math.sin(a) * d, rr(3.48, 4.3) + i * 0.303, Math.cos(a) * d],
        m = [b[0] * 0.69, b[1] - 0.96, b[2] * 0.57]
      branch(i < 4 ? [0.39, 2.02, 0] : [-0.205, 3.68, 0.13], m, 0.208, 0.107)
      branch(m, b, 0.119, 0.039)
      for (let j = 0; j < 4; j++) {
        let center = b.map((v, k) => v + (k === 1 ? rr(-0.48, 0.61) : rr(-1.22, 1.22)))
        branch(m, center, 0.065, 0.025)
        let [u, v, w] = center,
          width = rr(0.86, 1.64),
          h = rr(0.34, 0.79)
        let tone = Math.floor(rr(0, 2.74))
        let m1 = mesh(p, new T.DodecahedronGeometry(1, 0), family[tone], u, v, w)
        m1.scale.set(width, h, width * 0.93)
        m1.rotation.y = a
        for (let l = 0; l < 14; l++) {
          let angle = rr(0, TAU),
            rad = rr(0.55, 1.32),
            x = u + width * rad * Math.sin(angle),
            z = w + width * rad * Math.cos(angle),
            y = v + h * (1.13 - rad * rad) + rr(-0.26, 0.3),
            r = rr(0.057, 0.29)
          let col = new T.Color(family[Math.min(3, tone + (rad < 1 ? 1 : 0))]).multiplyScalar(rr(0.78, 1.21))
          leaf(
            [x - r, y, z],
            [x + r, y + rr(-0.29, 0.29), z + r * 0.62],
            [x, y + rr(-0.31, 0.21), z - r * 1.32],
            col,
          )
        }
      }
    }
    pack(p, true)
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(ids)
    g.computeVertexNormals()
    mesh(p, g, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }))
  }
  for (let row of TREES) maple(...row)
  let scatter = group(scene, 'Scattered_Leaves')
  for (let i = 0; i < 950; i++) {
    let a = rr(0, TAU),
      r = 15 * (1 - rand() ** 3),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r
    if (rand() < 0.74) {
      x = rr(-14.9, 14.9)
      z = rr(-14.9, 14.9)
      if (Math.max(Math.abs(x), Math.abs(z)) < 10) continue
    }
    let l = rr(0.034, 0.145),
      m = mesh(
        scatter,
        geo(
          [
            [0, 0, -l],
            [l * 0.58, 0, 0],
            [0, 0.023, l],
            [-l * 0.48, 0, 0],
          ],
          [0, 1, 2, 0, 2, 3],
        ),
        pick([0xba3118, 0xe88221, 0x8b2b19, 0xbb571e]),
        x,
        0.019,
        z,
      )
    m.rotation.y = a
  }
  pack(scatter)
  scatter.children.forEach((o) => (o.castShadow = false))
  let leaves = [],
    dummy = new T.Object3D(),
    flying = new T.InstancedMesh(
      geo(
        [
          [0, 0, -0.1],
          [0.057, 0, 0],
          [0.04, 0, 0.043],
          [0.066, 0, 0.092],
          [0.014, 0.016, 0.066],
          [0, 0.026, 0.128],
          [-0.04, 0, 0.065],
          [-0.069, 0, 0.091],
          [-0.047, 0, 0.014],
        ],
        [0, 1, 8, 1, 2, 8, 2, 3, 4, 2, 4, 8, 4, 5, 6, 4, 6, 8, 6, 7, 8],
      ),
      new T.MeshBasicMaterial({ side: T.DoubleSide }),
      56,
    )
  for (let i = 0; i < 56; i++) {
    leaves.push([rr(0, 38), rr(0, 12), rr(-19, 19), rr(0.41, 1.23)])
    flying.setColorAt(i, new T.Color(pick([0xdc3920, 0xffb22a, 0xf0631b, 0xb72d1e])))
  }
  flying.frustumCulled = false
  scene.add(flying)
  return function update(t, camera) {
    sky.position.copy(camera.position)
    for (let p of trees)
      p.visible = Math.hypot(camera.position.x - p.position.x, camera.position.z - p.position.z) > 3.1
    const cx = camera.position.x,
      cz = camera.position.z
    for (let i = 0; i < leaves.length; i++) {
      let [x, y, z, k] = leaves[i]
      dummy.position.set(
        cx + (((x + t * 1.29 * k) % 38) - 19),
        12 - ((y + t * k) % 12),
        cz + (((z + Math.sin(t + i) * 0.88 + 19) % 38) - 19),
      )
      dummy.rotation.set(t * 1.81 + i, i + t * k, t + i * 0.34)
      dummy.scale.setScalar(k)
      dummy.updateMatrix()
      flying.setMatrixAt(i, dummy.matrix)
    }
    flying.instanceMatrix.needsUpdate = true
  }
}
