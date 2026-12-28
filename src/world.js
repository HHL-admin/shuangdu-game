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
  // Seamless 100m x 100m Open World Expansion (Painterly Wuxia Valley + Stream/Bridge)
  // Preserves exact valley.js walkable heights (deck y=0.20, weir/ferry/ground y=0.00) & colliders
  // ==========================================================================
  const openZone = group(scene, 'Open_Sanctuary')
  const openWaterUniforms = { uTime: { value: 0 } }

  // Shared procedural autumn earth & weathered stone shader for outer valley terrain
  function applyTerrainShader(material, mode = 'earth') {
    material.onBeforeCompile = (sh) => {
      sh.vertexShader =
        'varying vec3 vWp;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;')
      sh.fragmentShader =
        `varying vec3 vWp;
 float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
 float fbm2(vec2 p){return .62*vnoise(p)+.38*vnoise(p*2.7+vec2(17.3,9.2));}
 ` +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          mode === 'earth'
            ? `#include <color_fragment>
 vec2 wp=vWp.xz;
 float n1=fbm2(wp*.14), n2=vnoise(wp*.85), n3=vnoise(wp*5.5);
 // Subtle autumn moss, dry earth & damp riverbank moisture near Cold Stream (x=-24)
 float bankWet=1.-smoothstep(2.6,6.8,abs(wp.x+24.));
 vec3 mossTint=vec3(.24,.31,.23), dryTint=vec3(.44,.38,.30), dampTint=vec3(.20,.23,.22);
 diffuseColor.rgb=mix(diffuseColor.rgb*dryTint*1.85, diffuseColor.rgb*mossTint*1.9, smoothstep(.32,.74,n1));
 diffuseColor.rgb=mix(diffuseColor.rgb, dampTint, bankWet*.52);
 diffuseColor.rgb*=.84+.22*n2+.10*n3;`
            : `#include <color_fragment>
 vec2 wp=vWp.xz;
 float n1=fbm2(wp*.35), n2=vnoise(wp*4.5);
 vec2 tile=abs(fract(wp/vec2(1.9,1.65))-.5);
 float seam=smoothstep(.455,.495,max(tile.x,tile.y));
 diffuseColor.rgb*=(.86+.18*n1+.08*n2)*(1.-.28*seam);`,
        )
    }
  }

  // Expansive highland ground terrace (warm weathered autumn earth)
  const earthMat = new T.MeshLambertMaterial({ color: 0x6f6858 })
  applyTerrainShader(earthMat, 'earth')
  const baseGround = mesh(openZone, new T.BoxGeometry(118, 1.0, 118), earthMat, 0, -0.58, 0)
  baseGround.castShadow = false
  baseGround.receiveShadow = true

  // 4 Stone-paved cardinal avenues radiating from 枫隐台 (+-15 -> +-48) with flagstone shader & curbs
  const paveMat = new T.MeshLambertMaterial({ color: 0x928b81 })
  applyTerrainShader(paveMat, 'stone')
  const curb = 0x7c766d,
    moss = 0x455348,
    plaster = 0xd6cfc2

  for (const [x, z, w, d] of [
    [0, 31.5, 7.6, 34], // South Avenue (枫门古道)
    [0, -31.5, 7.6, 34], // North Avenue (镇关御阶)
    [-31.5, 0, 34, 7.6], // West Avenue (寒溪竹桥)
    [31.5, 0, 34, 7.6], // East Avenue (试剑石林)
    [0, -39, 24, 18], // North Grand Sanctuary Plaza
  ]) {
    const m = mesh(openZone, new T.BoxGeometry(w, 0.1, d), paveMat, x, -0.05, z)
    m.castShadow = false
    m.receiveShadow = true
  }
  // Low stone curbs framing South & North avenues (keeping south fork opening at z=27..32 clear!)
  for (const sx of [-3.95, 3.95]) {
    box(openZone, curb, sx, -0.01, -31.5, 0.34, 0.12, 33.5)
    box(openZone, curb, sx, -0.01, 21.0, 0.34, 0.12, 11.5)
    if (sx > 0) box(openZone, curb, sx, -0.01, 37.5, 0.34, 0.12, 21.0)
    else box(openZone, curb, sx, -0.01, 40.5, 0.34, 0.12, 15.0)
  }
  for (const sz of [-3.95, 3.95]) {
    box(openZone, curb, 31.5, -0.01, sz, 33.5, 0.12, 0.34)
    box(openZone, curb, -39.2, -0.01, sz, 18.5, 0.12, 0.34)
  }
  ring(openZone, trim, 0, 0.015, -39, 6.2, 0.12, 1, 24)
  // East Sword-Trial Clearing (东·试剑石林)
  const eastDisk = mesh(openZone, new T.CylinderGeometry(9.5, 9.8, 0.12, 24), paveMat, 34, -0.04, 0)
  eastDisk.castShadow = false
  eastDisk.receiveShadow = true
  ring(openZone, trim, 34, 0.02, 0, 6.6, 0.1, 1, 24)

  // West Frost Stream (寒溪): Dark pebbled riverbed + animated translucent ink-jade water surface
  box(openZone, 0x1e363e, -24, -0.22, 0, 7.6, 0.14, 102)
  // Riverbank mossy embankment boulders lining both shores (x ≈ -27.5 & -20.5)
  const bankR = rng(55109)
  for (let z = -48; z <= 48; z += 1.65) {
    // Keep bridge, weir, and ferry approaches clean
    if (Math.abs(z) < 4.3 || Math.abs(z - WEIR.z) < 1.6 || Math.abs(z - FERRY.z) < 1.8) continue
    for (const side of [-1, 1]) {
      const bx = -24 + side * (3.45 + (bankR() - 0.5) * 0.45)
      const bw = 0.45 + bankR() * 0.5,
        bh = 0.14 + bankR() * 0.14,
        bd = 0.55 + bankR() * 0.65
      const st = mesh(
        openZone,
        new T.DodecahedronGeometry(1, 0),
        bankR() > 0.45 ? 0x525856 : 0x434d46,
        bx,
        -0.08 + bh * 0.25,
        z + (bankR() - 0.5) * 0.6,
      )
      st.scale.set(bw, bh, bd)
      st.rotation.set((bankR() - 0.5) * 0.2, bankR() * TAU, (bankR() - 0.5) * 0.2)
    }
  }
  // Animated translucent cold-stream water plane (WebGL shader; riverbed below stays rich in #compat)
  const streamMesh = new T.Mesh(
    new T.PlaneGeometry(7.2, 100, 12, 64),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: openWaterUniforms,
      vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform float uTime;varying vec3 vW;
 float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
 void main(){
  vec2 p=vW.xz;
  float flow=uTime*1.35;
  float r1=vn(vec2(p.x*1.8, p.y*.65+flow));
  float r2=vn(vec2(p.x*3.4-flow*.25, p.y*1.45+flow*1.55));
  float rip=r1*.58+r2*.42;
  float bank=abs(p.x+24.)/3.4;
  // Foam ripples near banks, bridge (z=0), weir (z=21), and ferry (z=32.2)
  float foam=smoothstep(.68,.98,bank)*(.55+.45*r2);
  foam+=.55*exp(-pow(abs(p.y-21.)/1.15,2.))*(.5+.5*r2);
  foam+=.50*exp(-pow(abs(p.y-32.2)/1.25,2.))*(.5+.5*r2);
  foam+=.35*exp(-pow(abs(p.y)/3.8,2.))*smoothstep(.55,.9,r2);
  vec3 deep=vec3(.11,.26,.31), shallow=vec3(.24,.46,.49), skyRef=vec3(.88,.83,.76);
  vec3 col=mix(deep,shallow,clamp(bank*.65+rip*.35,0.,1.));
  float glint=smoothstep(.76,.93,rip)*(.55+.45*sin(p.y*2.2+flow*2.1));
  col=mix(col,skyRef,glint*.38);
  col=mix(col,vec3(.88,.94,.93),clamp(foam*.65,0.,.78));
  gl_FragColor=vec4(col,.82);
 }`,
    }),
  )
  streamMesh.rotation.x = -PI / 2
  streamMesh.position.set(-24, -0.075, 0)
  scene.add(streamMesh)

  // Traditional Jiangnan Vermilion Timber-and-Stone Bridge (寒溪竹桥, deck flush at EXACT y = 0.20m)
  // Stone piers descending into stream + timber crossbeams
  for (const px of [-26.8, -24, -21.2]) {
    for (const pz of [-2.9, 0, 2.9]) {
      box(openZone, 0x4b4e52, px, -0.18, pz, 0.56, 0.62, 0.56)
    }
    box(openZone, wood, px, 0.04, 0, 0.34, 0.22, 7.7)
  }
  // Weathered planked stone-timber deck (top surface flush at y = 0.20m, matching BRIDGE.y)
  for (let i = 0; i < 16; i++) {
    const bx = -28.35 + i * 0.58
    const tone = i % 3 === 0 ? 0x8d8579 : i % 2 ? 0x999083 : 0x857d72
    box(openZone, tone, bx, 0.145, 0, 0.54, 0.11, 7.64)
  }
  // Beveled stone approach ramps at both bridge ends (visually grounding the 0.20m elevation)
  for (const side of [-1, 1]) {
    const rx = -24 + side * 4.82
    const ramp = box(openZone, curb, rx, 0.075, 0, 0.62, 0.11, 7.56)
    ramp.rotation.z = -side * 0.26
  }
  // Vermilion lattice balustrades (寻杖栏杆) + 4 corner hanging lanterns
  for (const sz of [-3.6, 3.6]) {
    box(openZone, curb, -24, 0.24, sz, 9.2, 0.09, 0.34) // stone plinth
    box(openZone, lacquer, -24, 0.92, sz, 9.3, 0.1, 0.16) // top handrail
    box(openZone, lacquer, -24, 0.54, sz, 9.1, 0.07, 0.11) // mid rail
    box(openZone, trim, -24, 0.98, sz, 9.3, 0.03, 0.12) // gold ridge trim
    // Vertical balusters
    for (let bx = -27.7; bx <= -20.3; bx += 0.92) {
      box(openZone, wood, bx, 0.58, sz, 0.06, 0.62, 0.06)
    }
    // 4 main newel posts with brass caps + corner lanterns at ends
    for (const bx of [-28.4, -25.5, -22.5, -19.6]) {
      box(openZone, lacquer, bx, 0.6, sz, 0.22, 0.84, 0.22)
      box(openZone, trim, bx, 1.04, sz, 0.26, 0.06, 0.26)
      ball(openZone, trim, bx, 1.13, sz, 0.11, 0.12, 0.11, 8)
      if (bx === -28.4 || bx === -19.6) {
        cyl(openZone, wood, bx, 1.48, sz, 0.04, 0.05, 0.72, 6)
        lamp(openZone, bx, 1.72, sz + (sz > 0 ? 0.18 : -0.18), 0.56)
      }
    }
  }

  // South Maple Gate Torii-style Paifang (红枫门楼) & Lanterns along avenues
  for (let sx of [-4.4, 4.4]) {
    cyl(openZone, lacquer, sx, 2.5, 36, 0.24, 0.3, 5.0, 8)
    cyl(openZone, dark, sx, 0.28, 36, 0.36, 0.42, 0.56, 8)
    box(openZone, trim, sx, 4.8, 36, 0.92, 0.22, 0.92)
    for (let z of [20, 31, 42, -20, -31, -44]) {
      cyl(openZone, wood, sx * 1.1, 1.5, z, 0.075, 0.1, 3.0, 6)
      box(openZone, wood, sx * 1.1, 2.95, z, 0.45, 0.08, 0.12)
      ball(openZone, glow(0xff7738), sx * 1.1, 2.75, z, 0.18, 0.23, 0.18, 8)
    }
  }
  box(openZone, roof, 0, 5.18, 36, 11.4, 0.38, 1.35)
  box(openZone, tile, 0, 5.42, 36, 10.6, 0.14, 0.9)
  box(openZone, trim, 0, 4.82, 36, 9.8, 0.14, 0.6)

  // Layered Scholar-Rock Crags (山石峰簇 — stays strictly inside valley.js ROCKS radii!)
  const rockR = rng(33917)
  for (let [mx, mz, mh, mr] of ROCKS) {
    const baseCol = mh > 5 ? 0x4b535e : 0x575d64
    const main = mesh(openZone, new T.DodecahedronGeometry(1, 0), baseCol, mx, mh * 0.4, mz)
    main.scale.set(mr * 0.88, mh * 0.52, mr * 0.78)
    main.rotation.set((rockR() - 0.5) * 0.2, mx * 0.37 + mz * 0.19, (rockR() - 0.5) * 0.18)
    // Secondary shoulder crag + mossy base boulder
    const sub = mesh(openZone, new T.DodecahedronGeometry(1, 0), 0x3f474e, mx + mr * 0.32, mh * 0.2, mz - mr * 0.22)
    sub.scale.set(mr * 0.52, mh * 0.28, mr * 0.48)
    sub.rotation.y = rockR() * TAU
    const mossCap = mesh(openZone, new T.DodecahedronGeometry(1, 0), 0x445342, mx - mr * 0.24, mh * 0.13, mz + mr * 0.24)
    mossCap.scale.set(mr * 0.44, mh * 0.18, mr * 0.42)
  }

  // Traditional Jiangnan Courtyard Perimeter Walls (粉墙黛瓦 at +-52m)
  for (let side of [-1, 1]) {
    // Stone base + white-plaster wall + dark grey tile roof coping
    box(openZone, 0x4c5154, 0, 0.35, side * 52, 106, 0.7, 1.5)
    box(openZone, plaster, 0, 1.45, side * 52, 105.5, 1.65, 1.2)
    box(openZone, roof, 0, 2.38, side * 52, 106.4, 0.26, 1.85)
    box(openZone, tile, 0, 2.55, side * 52, 106.2, 0.12, 1.25)

    box(openZone, 0x4c5154, side * 52, 0.35, 0, 1.5, 0.7, 106)
    box(openZone, plaster, side * 52, 1.45, 0, 1.2, 1.65, 105.5)
    box(openZone, roof, side * 52, 2.38, 0, 1.85, 0.26, 106.4)
    box(openZone, tile, side * 52, 2.55, 0, 1.25, 0.12, 106.2)

    // Periodic dark-wood wall pilasters for architectural rhythm
    for (let k = -48; k <= 48; k += 12) {
      box(openZone, wood, k, 1.35, side * 51.35, 0.34, 2.1, 0.22)
      box(openZone, wood, side * 51.35, 1.35, k, 0.22, 2.1, 0.34)
    }
  }
  pack(openZone, true)
  openZone.children.forEach((o) => {
    o.castShadow = false
    o.receiveShadow = true
  })
  // ==========================================================================
  // 西南 · 芦滩旧渡（Southwest ferry — painterly wuxia ground, causeways, mast, bamboo & reeds）
  // 南门岔口 → 车辙入芦苇 → 旧渡汀步 → 西岸观桥处 → 旧石堰 → 东岸竹径 → 西门
  // ==========================================================================
  const valley = group(scene, 'Southwest_Ferry')
  const vr = rng(77041)
  const trailMat = new T.MeshLambertMaterial({ color: 0x8d7e65, side: T.DoubleSide })
  applyTerrainShader(trailMat, 'earth')
  const rutMat = new T.MeshLambertMaterial({ color: 0x4a3e31, side: T.DoubleSide })

  function ribbon(parent, pts, width, materialOrColor, y = 0.003, lateral = 0) {
    const curve = new T.CatmullRomCurve3(
      pts.map(([x, z]) => new T.Vector3(x, y, z)),
      false,
      'centripetal',
    )
    const n = Math.max(8, Math.ceil(curve.getLength() / 0.42))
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
    const m = mesh(parent, g, materialOrColor.isMaterial ? materialOrColor : mat(materialOrColor, true), 0, 0, 0)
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

  // Raised south-west ground with shared procedural earth/moss/riverbank moisture shader!
  for (const r of LAND) {
    const m = mesh(
      valley,
      new T.BoxGeometry(r.x2 - r.x1, 0.2, r.z2 - r.z1),
      earthMat,
      (r.x1 + r.x2) * 0.5,
      -0.11,
      (r.z1 + r.z2) * 0.5,
    )
    m.castShadow = false
    m.receiveShadow = true
  }

  // Old stone weir & shallow ferry stepping flagstones (flush at y = 0.00m + mossy stone edges & wooden mooring posts)
  function causeway(centerZ, half, palette, seed, isFerry = false) {
    const cr = rng(seed)
    const rows = [centerZ - half * 0.48, centerZ + half * 0.48]
    const cols = 8,
      gap = 0.06,
      span = 8.8
    const w = (span - gap * (cols - 1)) / cols
    const depth = half - 0.04
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < cols; i++) {
        const x = -28.4 + w * 0.5 + i * (w + gap)
        const col = palette[Math.floor(cr() * palette.length)]
        const m = box(valley, col, x, -0.055, rows[r], w, 0.11, depth)
        m.rotation.y = (cr() - 0.5) * 0.05
        m.castShadow = false
        m.receiveShadow = true
        // Subtle submerged stone plinth underneath each flagstone
        box(valley, 0x3b4442, x, -0.13, rows[r], w * 1.06, 0.08, depth * 1.06)
      }
    // Weathered mooring stakes flanking the ferry landing (outside walkable band)
    if (isFerry) {
      for (const px of [-28.5, -19.5]) {
        for (const sz of [-1, 1]) {
          const post = cyl(valley, wood, px, 0.35, centerZ + sz * (half + 0.32), 0.075, 0.095, 0.92, 6)
          post.rotation.z = (cr() - 0.5) * 0.12
        }
      }
    }
  }
  causeway(WEIR.z, WEIR.half, [0x7c7a71, 0x888378, 0x6c6e66, 0x8c8577], 8811, false)
  causeway(FERRY.z, FERRY.half, [0x827d6f, 0x8d8674, 0x767264, 0x918977], 8812, true)

  // Worn earth paths with soft shaded trail material + scattered edge pebbles
  ribbon(valley, PATHS.forkTrail.points, PATHS.forkTrail.width, trailMat, 0.003)
  ribbon(valley, PATHS.westBank.points, PATHS.westBank.width, trailMat, 0.003)
  ribbon(valley, PATHS.observationToWeir.points, PATHS.observationToWeir.width, trailMat, 0.0032)
  ribbon(valley, PATHS.eastBamboo.points, PATHS.eastBamboo.width, trailMat, 0.003)
  ribbon(valley, PATHS.fightTrail.points, PATHS.fightTrail.width, trailMat, 0.0034)
  // Soft recessed cart wheel ruts leading from South Avenue into the reed ferry
  const rutPoints = [
    [1.4, 28.55],
    [0, 28.95],
    ...PATHS.forkTrail.points,
  ]
  for (const side of [-0.46, 0.46])
    ribbon(valley, rutPoints, 0.13, rutMat, 0.005, side)
  // Scattered mossy path-edge pebbles & small stepping stones along trails (non-colliding ground detail)
  for (const p of pathEntries) {
    for (let i = 0; i < p.points.length - 1; i++) {
      const [ax, az] = p.points[i],
        [bx, bz] = p.points[i + 1]
      const tx = bx - ax,
        tz = bz - az,
        l = Math.hypot(tx, tz) || 1
      const nx = -tz / l,
        nz = tx / l
      for (let k = 0; k < 3; k++) {
        const t = vr(),
          side = vr() > 0.5 ? 1 : -1
        const px = ax + tx * t + nx * side * (p.width * 0.48 + vr() * 0.35)
        const pz = az + tz * t + nz * side * (p.width * 0.48 + vr() * 0.35)
        const st = box(valley, vr() > 0.4 ? 0x6f6c64 : 0x5c5e56, px, 0.015, pz, 0.18 + vr() * 0.24, 0.045, 0.16 + vr() * 0.22)
        st.rotation.y = vr() * TAU
      }
    }
  }

  // The two weathered mossy stones framing the fork ("石缝")
  for (const [i, s] of FORK_STONES.entries()) {
    const m = mesh(valley, new T.DodecahedronGeometry(1, 0), i ? 0x54595c : 0x606264, s.x, s.h * 0.32, s.z)
    m.scale.set(s.r * 1.12, s.h * 0.62, s.r * 0.92)
    m.rotation.y = 0.45 + i
    const cap = mesh(valley, new T.DodecahedronGeometry(1, 0), 0x465443, s.x + (i ? -0.14 : 0.14), s.h * 0.18, s.z + 0.1)
    cap.scale.set(s.r * 0.58, s.h * 0.28, s.r * 0.52)
  }

  // Broken Mast & Half-Sunken Wooden Ferry Wreck in the reeds (断桅沉舟)
  {
    const m = group(valley, 'Broken_Mast', MAST.x, 0, MAST.z)
    rod(m, 0x3b2a22, [0, 0.04, 0], [0.5, 4.05, 0.32], 0.18, 0.1, 7)
    rod(m, 0x2c1f19, [0.5, 4.05, 0.32], [0.68, 4.72, 0.43], 0.085, 0.02, 5)
    rod(m, 0x39281f, [0.3, 3.28, 0.2], [1.48, 3.0, 0.56], 0.055, 0.028, 5)
    // Tattered wind-worn linen sailcloth
    grid(m, 0xa89674, 6, 6, (u, v) => [
      0.48 + u * 0.94 + 0.08 * Math.sin(v * 3.4 + u * 2.8),
      3.18 - v * (1.22 - 0.34 * Math.abs(u - 0.5)),
      0.28 + u * 0.38 + v * 0.18,
    ])
    // Rigging rope & iron mast collar
    rod(m, 0x4b3b2b, [0.5, 4.0, 0.32], [-0.55, 0.42, 0.1], 0.018, 0.014, 4)
    cyl(m, 0x2a2f34, 0.25, 2.02, 0.16, 0.15, 0.15, 0.09, 8)
    // Half-sunken weathered wooden boat ribs & prow planks beside mast
    for (let i = 0; i < 4; i++) {
      const p = box(m, i % 2 ? 0x4c3727 : 0x3b2a1e, -0.45 - i * 0.45, 0.12 + i * 0.02, 0.2 + i * 0.16, 1.35, 0.09, 0.28)
      p.rotation.set(0.08, 0.32 - i * 0.22, 0.12)
    }
    pack(m, true)
    m.children.forEach((o) => {
      o.castShadow = false
      o.receiveShadow = true
    })
  }

  // Graceful Jiangnan Bamboo Groves (slender jointed culms + delicate lance-leaf sprays high above camera)
  function bamboo(c) {
    const g = group(valley, 'Bamboo', c.x, 0, c.z)
    const br = rng(c.seed)
    for (let i = 0; i < c.count; i++) {
      const a = br() * TAU,
        d = Math.sqrt(br()) * c.spread
      const px = Math.cos(a) * d,
        pz = Math.sin(a) * d
      const h = c.height * (0.86 + br() * 0.3)
      const tiltX = (br() - 0.5) * 0.06,
        tiltZ = (br() - 0.5) * 0.07
      const stalk = cyl(
        g,
        i % 3 ? (i % 2 ? 0x497343 : 0x3b5f39) : 0x557d49,
        px,
        h * 0.5,
        pz,
        0.032,
        0.056,
        h,
        6,
      )
      stalk.rotation.set(tiltX, 0, tiltZ)
      for (let y = 0.48; y < h - 0.25; y += 0.52)
        cyl(g, 0x2c472d, px + tiltZ * (y - h * 0.5), y, pz + tiltX * (y - h * 0.5), 0.06, 0.06, 0.028, 6)
      // Delicate arching lance-shaped bamboo leaf sprays near crown (y > 0.72*h so camera stays clear)
      const sprays = 6 + Math.floor(br() * 4)
      for (let k = 0; k < sprays; k++) {
        const ang = br() * TAU,
          ly = h * (0.76 + br() * 0.23),
          reach = 0.35 + br() * 0.55
        const lx = px + Math.cos(ang) * reach * 0.65,
          lz = pz + Math.sin(ang) * reach * 0.65
        const blade = mesh(
          g,
          geo(
            [
              [0, 0, 0],
              [0.14, 0.04, 0.28],
              [0, -0.06, 0.76],
              [-0.14, 0.04, 0.28],
            ],
            [0, 1, 2, 0, 2, 3],
          ),
          mat(br() > 0.45 ? 0x4b7742 : 0x5f894e, true),
          lx,
          ly,
          lz,
        )
        blade.rotation.set(0.18 + br() * 0.35, ang, (br() - 0.5) * 0.4)
        blade.scale.setScalar(0.8 + br() * 0.55)
      }
    }
    pack(g, true)
    g.children.forEach((o) => {
      o.castShadow = false
      o.receiveShadow = true
    })
  }
  for (const c of BAMBOO) bamboo(c)

  // Arching Autumn Reeds with Golden Plumes (芦苇荡 + 芦花)
  {
    const reedGeo = geo(
      [
        // Arching stalk + blade
        [-0.026, 0, 0],
        [0.026, 0, 0],
        [0.022, 0.52, 0.04],
        [-0.022, 0.52, 0.04],
        [0.008, 0.96, 0.14],
        [-0.008, 0.96, 0.14],
        // Cross blade
        [0, 0, -0.026],
        [0, 0, 0.026],
        [0.04, 0.48, 0.02],
        [0.04, 0.48, -0.02],
        [0.12, 0.88, 0.008],
        [0.12, 0.88, -0.008],
      ],
      [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5, 6, 7, 8, 6, 8, 9, 9, 8, 10, 9, 10, 11],
    )
    const regions = [
      { x1: -20.45, x2: -4.6, z1: 21.5, z2: 43 },
      { x1: -47.5, x2: -27.5, z1: 23, z2: 43 },
      { x1: -20.35, x2: -13.5, z1: 15.6, z2: 21.2 },
    ]
    const palette = [0x677246, 0x7b7849, 0x8b7e51, 0x57633e, 0x9b8a5b, 0x766744]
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
    const total = 1100
    const reeds = new T.InstancedMesh(
      reedGeo,
      new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide }),
      total,
    )
    const plumeGeo = new T.ConeGeometry(0.022, 0.22, 5)
    const plumes = new T.InstancedMesh(
      plumeGeo,
      new T.MeshLambertMaterial({ color: 0xc2b08e }),
      420,
    )
    const dummy = new T.Object3D()
    const color = new T.Color()
    let placed = 0,
      plumeCount = 0,
      attempts = 0
    while (placed < total && attempts++ < 20000) {
      const r = regions[Math.floor(vr() * regions.length)]
      const x = r.x1 + vr() * (r.x2 - r.x1),
        z = r.z1 + vr() * (r.z2 - r.z1)
      if (pathClearance(x, z) < 0.95) continue
      let ok = true
      for (const [bx, bz, br] of blocked) {
        if (Math.hypot(x - bx, z - bz) < br + 0.55) {
          ok = false
          break
        }
      }
      if (!ok) continue
      const h = 0.78 + vr() * 0.96,
        rotY = vr() * TAU,
        sc = 0.75 + vr() * 0.55
      dummy.position.set(x, -0.005, z)
      dummy.rotation.set((vr() - 0.5) * 0.14, rotY, (vr() - 0.5) * 0.14)
      dummy.scale.set(sc, h, sc)
      dummy.updateMatrix()
      reeds.setMatrixAt(placed, dummy.matrix)
      color.setHex(palette[Math.floor(vr() * palette.length)]).multiplyScalar(0.84 + vr() * 0.28)
      reeds.setColorAt(placed, color)
      // Add soft golden-white reed feather plumes on tall stalks
      if (h > 1.12 && plumeCount < 420) {
        dummy.position.set(x + Math.sin(rotY) * 0.12 * sc, h * 0.94, z + Math.cos(rotY) * 0.12 * sc)
        dummy.rotation.set(0.28, rotY, 0.14)
        dummy.scale.set(0.9 + vr() * 0.4, 0.9 + vr() * 0.45, 0.9 + vr() * 0.4)
        dummy.updateMatrix()
        plumes.setMatrixAt(plumeCount++, dummy.matrix)
      }
      placed++
    }
    reeds.count = placed
    reeds.instanceMatrix.needsUpdate = true
    if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true
    reeds.frustumCulled = false
    plumes.count = plumeCount
    plumes.instanceMatrix.needsUpdate = true
    plumes.frustumCulled = false
    valley.add(reeds, plumes)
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
  for (let i = 0; i < 1500; i++) {
    let a = rr(0, TAU),
      x,
      z,
      y = 0.019
    if (i < 950) {
      let r = 15 * (1 - rand() ** 3)
      x = Math.sin(a) * r
      z = Math.cos(a) * r
      if (rand() < 0.74) {
        x = rr(-14.9, 14.9)
        z = rr(-14.9, 14.9)
        if (Math.max(Math.abs(x), Math.abs(z)) < 10) continue
      }
    } else {
      // Scatter fallen autumn maple leaves across the outer valley, avenues & southwest ferry
      x = rr(-46, 44)
      z = rr(-44, 44)
      if (Math.abs(x) < 15 && Math.abs(z) < 15) continue
      if (x > -27.5 && x < -20.5) {
        if (Math.abs(z) < 3.4) y = 0.214
        else continue
      }
    }
    let l = rr(0.04, 0.16),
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
        y,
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
    openWaterUniforms.uTime.value = t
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
