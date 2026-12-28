import { battle } from './battle.js'
import { T } from './mesh.js'
import * as valley from './valley.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
let buf = fs.readFileSync('../outputs/沈砚.glb')
let gltf = await new GLTFLoader().parseAsync(
  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  '',
)
let mixer = new T.AnimationMixer(gltf.scene)
for (const clip of gltf.animations) {
  mixer.clipAction(clip).play()
  mixer.setTime(clip.duration * 0.38)
  gltf.scene.updateMatrixWorld()
  gltf.scene.traverse((o) => assert(o.matrixWorld.elements.every(Number.isFinite)))
  mixer.stopAllAction()
}
console.log('Animation import verified', gltf.animations.length)
let seed = 4822
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
let end = null,
  scene = new T.Scene(),
  ui = {
    banner() {},
    remove() {},
    hint() {},
    number() {},
    flash() {},
    finish(win) {
      end = win
    },
  }
let game = battle(scene, ui),
  { st, h, enemies } = game
const press = (m) => game.request(m),
  step = (n) => {
    for (let i = 0; i < n; i++) game.update(1 / 60)
  }
function reset(practice = false) {
  game.reset(practice)
  end = null
}
reset(true)
for (let act of ['wave', 'hook', 'attack', 'attack', 'attack', 'storm']) {
  let before = st.damage
  press(act)
  step(act === 'storm' ? 120 : 53)
  console.log(act, st.damage - before)
  assert(st.damage > before)
  assert.equal(st.lock, null)
  assert.equal(st.yaw, 0)
}
press('jump')
step(16)
assert(h.p.y > 0.8)
step(45)
assert.equal(h.p.y, 0)
press('roll')
step(20)
assert(h.energy < 90)
reset()
for (let i = 0; i < 800 && end === null; i++) {
  if (enemies[0]?.warning.visible && enemies[0]?.u > 0.25 && !h.act) press('guard')
  step(1)
}
console.log('parries', st.parries)
assert(st.parries > 0)
reset()
for (let i = 0; i < 3600 && end === null; i++) step(1)
console.log('loss', end, st.time)
assert(end === false)
reset()
let round = 0
for (let i = 0; i < 5600 && end === null; i++) {
  let e = enemies.find((f) => !f.dead)
  if (st.round !== round) {
    assert.equal(st.lock, null)
    console.log('round', st.round, 'hp', h.hp)
    round = st.round
  }
  if (e) {
    let d = h.p.distanceTo(e.p)
    if (!st.lock) press('lock')
    if (!h.act && h.stun <= 0) {
      if (d > 4 && !h.cd.hook) press('hook')
      else if (d < 4.5 && !h.cd.storm) press('storm')
      else if (!h.cd.wave) press('wave')
      else if (d < 3) press('attack')
    }
  }
  step(1)
}
console.log('win', end, 'kills', st.kills, 'hp', h.hp, 'time', st.time, 'damage', st.damage)
assert(end === true)
assert.equal(st.kills, 4)
reset()
assert.equal(h.hp, 150)
assert.equal(st.round, 1)

// Hero motion regression checks in the same coordinate system as gameplay.
const {pose,duration}=await import('./motion.js')
const {rollTravel}=await import('./mechanics.js')
const actor=h.a
const sole=l=>l.foot.localToWorld(new T.Vector3(0,-.075,0))
assert.equal(actor.skeleton.bones.length,90)
assert.equal(actor.flaps.filter(p=>p.hem?.isBone).length,8)
for(const name of ['cleave','guard']){
  let gap=0
  for(let i=0;i<=120;i++){
    const u=i/120
    pose(actor,u*duration[name],name,u)
    if(name==='cleave'?u<.14||u>.8:u<.12||u>.72)continue
    const palm=actor.limbs[1].hand.localToWorld(new T.Vector3(.006,-.062,.006))
    gap=Math.max(gap,palm.distanceTo(actor.sword.localToWorld(new T.Vector3(0,0,-.172))))
  }
  assert(gap<.0001)
  console.log(name,'max grip gap (mm)',(1000*gap).toFixed(4))
}
reset(true)
step(10)
game.keys.add('KeyW')
let previous=[null,null],drift=0,count=0
for(let i=0;i<63;i++){
  step(1)
  actor.limbs.forEach((l,j)=>{
    const point=sole(l)
    if(i>18&&l.contact.locked&&previous[j]){
      drift=Math.max(drift,point.distanceTo(previous[j]),Math.abs(point.y))
      count++
    }
    previous[j]=l.contact.locked?point:null
  })
}
console.log('plant comparisons',count,'max drift per step (mm)',(drift*1000).toFixed(4))
assert(count>7&&drift<.001)
game.keys.clear()
reset(true)
step(25)
const base=actor.hip.position.y
press('jump')
step(10)
while(h.p.y>0)step(1)
let dip=0
for(let i=0;i<18;i++){
  dip=Math.max(dip,base-actor.hip.position.y)
  for(const l of actor.limbs)assert(Math.abs(sole(l).y)<.002)
  step(1)
}
assert(dip>.16&&dip<.25&&Math.abs(actor.hip.position.y-base)<.02)
console.log('landing dip (cm)',(dip*100).toFixed(2))
const start=h.p.clone()
press('roll')
let inverted=false
for(let i=0;i<32;i++){
  step(1)
  if(new T.Vector3(0,1,0).applyQuaternion(actor.hip.quaternion).y<-.9)inverted=true
  for(const panel of actor.flaps)assert(panel.hem.quaternion.toArray().every(Number.isFinite))
}
assert(inverted&&Math.abs(h.p.distanceTo(start)-rollTravel(1))<.001)
assert.equal(h.act,'')
console.log('roll travel (m)',h.p.distanceTo(start).toFixed(2))

// Check the baked animation independently of the runtime combat controller.
const comboClip = gltf.animations.find(clip => clip.name === 'combo')
assert(comboClip && gltf.animations.some(clip => clip.name === 'stagger'))
const bladeTip = gltf.scene.getObjectByName('Edge_tip')
assert(bladeTip)
mixer.clipAction(comboClip).play()
const sampleTip = frame => {
  mixer.setTime(frame / 60)
  return bladeTip.getWorldPosition(new T.Vector3())
}
for (const [first, last] of [[13, 15], [38, 40], [76, 80]]) {
  const point = sampleTip(first)
  for (let frame = first + 1; frame <= last; frame++)
    assert(point.distanceTo(sampleTip(frame)) < .001, 'blade moves during baked contact')
}
mixer.stopAllAction()

function spar(distance = 2.2) {
  reset(true)
  enemies[0].p.z = h.p.z - distance
  step(15)
}
const hitTotals = [19, 41, 80]
for (const taps of [1, 2, 3]) {
  spar()
  for (let i = 0; i < taps; i++) press('attack')
  const totals = [], sides = [], pauses = [], entries = []
  let lift = 0
  for (let frame = 0; frame < 133; frame++) {
    const old = h.act, damage = st.damage
    const before = actor.tip.getWorldPosition(new T.Vector3())
    step(1)
    const delta = before.distanceTo(actor.tip.getWorldPosition(new T.Vector3()))
    if (h.act && h.act !== old) entries.push(h.act)
    if (h.act === 'cleave' && h.u < .3) lift = Math.max(lift, delta)
    if (st.damage !== damage) {
      totals.push(st.damage)
      pauses.push(st.freeze)
      sides.push(enemies[0].reaction.side)
      assert(h.contact && st.freeze > 0)
    }
  }
  assert.deepEqual(entries, ['cut', 'return', 'cleave'].slice(0, taps))
  assert.deepEqual(totals, hitTotals.slice(0, taps))
  if (taps === 3) {
    assert(sides[0] * sides[1] < 0)
    assert(pauses[0] < pauses[1] && pauses[1] < pauses[2])
    assert(lift > 0 && lift < .4, 'discontinuous transition to overhead strike')
    console.log('combo damage', totals, 'pauses (ms)', pauses.map(t => t*1000),
      'peak tip step while lifting (cm)', (lift*100).toFixed(1))
  }
}
spar(5)
press('attack')
for (let i = 0; i < 35; i++) {
  step(1)
  assert.equal(st.freeze, 0)
  assert.equal(h.contact, null)
}
assert.equal(st.damage, 0)
spar()
press('attack')
step(4)
press('attack')
press('attack')
press('roll')
assert.equal(h.act, 'roll')
assert.equal(st.buffer + st.follow, 0)
step(65)
assert.equal(st.damage, 0)
for (const heavy of [false, true]) {
  reset()
  const e = enemies[0]
  e.p.z = h.p.z - 2.2
  e.wait = .14
  e.attackCount = heavy ? 2 : 0
  for (let i = 0; i < 90 && h.hp === 150; i++) step(1)
  assert.equal(h.act, 'hurt')
  assert.equal(h.reaction.heavy, heavy)
  assert.equal(h.hp, heavy ? 127 : 135)
  assert(h.reaction.front < 0)
  const anchor = sole(actor.limbs[1])
  let maxStep = 0
  for (let i = 0; i < 24; i++) {
    const before = actor.limbs.map(sole)
    step(1)
    for (const [j, l] of actor.limbs.entries()) {
      const foot = sole(l)
      assert(foot.y > -.002)
      maxStep = Math.max(maxStep, foot.distanceTo(before[j]))
    }
    if (h.reaction && st.time - h.reaction.start < .04)
      assert(sole(actor.limbs[1]).distanceTo(anchor) < .001)
  }
  assert(maxStep < (heavy ? .19 : .09))
  assert.equal(h.act, '')
  press('attack')
  step(1)
  assert.equal(h.act, 'cut', 'recovery pose must not take control from player')
}
console.log('GLB holds, buffered attacks, misses, roll cancel and incoming impacts verified')

// Sample each incoming blade, including a parry entered on the very last
// simulation tick. The flash and number are placed on the crossing frame.
const { bindAt } = await import('./combat.js')
const { number } = ui
const fans = []
scene.getObjectByName('FX').traverse(o => {
  if (o.material?.uniforms?.uWrap) fans.push(o)
})
assert(fans.length > 0)
let trials = 0, maxError = 0
for (const hz of [60, 90, 120, 144, 240]) {
  for (const attack of [0, 1, 2]) {
    for (const lead of [0, .006, .012, .018, .024, .032, .053, .064, .071, .082, .091, .10, .13, .18, .27, .321]) {
      reset()
      const e = enemies[0]
      e.p.z = h.p.z - 2.2
      if (lead === .27) e.hp = 32
      e.wait = .21
      e.attackCount = attack
      let raised = false, events = 0
      ui.number = (point, damage) => {
        events++
        assert.equal(damage, 32)
        for (const a of [h.a, e.a]) {
          const edge = new T.Line3(a.base.getWorldPosition(new T.Vector3()), a.tip.getWorldPosition(new T.Vector3()))
          const nearest = edge.closestPointToPoint(point, true, new T.Vector3())
          maxError = Math.max(maxError, nearest.distanceTo(point))
        }
      }
      for (let i = 0; i < hz * 1.4; i++) {
        if (!raised && e.act && (bindAt(e.act) - e.u) * e.dur <= lead + 1/hz) {
          press('guard')
          raised = true
        }
        const before = h.a.tip.getWorldPosition(new T.Vector3())
        game.update(1/hz)
        if (raised) assert(before.distanceTo(h.a.tip.getWorldPosition(new T.Vector3())) < 1.55)
        if (st.parries && !st.freeze) break
      }
      assert.equal(st.parries, 1)
      assert.equal(events, 1)
      assert.equal(h.hp, 150)
      assert.equal(e.dead, lead === .27)
      assert(!fans.some(f => f.visible), 'deflected strike left an arc behind the guard')
      trials++
    }
  }
}
ui.number = number
assert(maxError < .01)
console.log('parry timings', trials, 'max distance to blade (mm)', (1000 * maxError).toFixed(2))

const {sweepPair,bevel,bladeZ,bladeSteps}=await import('./edge.js')
const v=(x,y,z)=>new T.Vector3(x,y,z)
// A blade crosses an arm entirely between frames. Moving both segments
// must detect that contact while a parallel sweep outside the radius misses.
const sweep=y=>sweepPair(v(-1,y,0),v(-1,y,1),v(1,y,0),v(1,y,1),
  v(.15,0,.5),v(.15,0,1.2),v(-.15,0,.5),v(-.15,0,1.2),.06)
assert(Math.abs(sweep(0).time-(1.15-.06)/2.3)<.001)
assert.equal(sweep(.065),null)
let maxEdgeGap=0
const testRoutes=[
  ['high',['头部','胸部','头部']],
  ['mid',['左臂','右臂','头部']],
  ['waist',['腹部','右臂','头部']],
  ['low',['左腿','右腿','头部']],
]
for(const hz of [60,120,240]){
  for(const [route,expected] of testRoutes){
    spar()
    press(route)
    for(let i=0;i<3;i++)press('attack')
    let last,actual=[]
    for(let frame=0;frame<hz*2;frame++){
      game.update(1/hz)
      if(!st.lastHit||last===st.lastHit)continue
      last=st.lastHit
      actual.push(last.part)
      let start=h.a.sword.localToWorld(v(0,bevel(0,1),bladeZ(0))),gap=Infinity
      for(let i=1;i<=bladeSteps;i++){
        const t=i/bladeSteps
        const end=h.a.sword.localToWorld(v(0,bevel(t,1),bladeZ(t)))
        const point=new T.Line3(start,end).closestPointToPoint(last.point,true,v(0,0,0))
        gap=Math.min(gap,last.point.distanceTo(point))
        start=end
      }
      maxEdgeGap=Math.max(maxEdgeGap,gap)
    }
    assert.deepEqual(actual,expected)
    assert.equal(st.damage,80)
  }
}
assert(maxEdgeGap<.002)
// Within the original fan's reach, extra space beyond the real blade
// still allows a near miss. A distant hook also stays a visual-only miss.
spar(2.95)
press('attack')
step(48)
assert.equal(st.damage,0)
assert.equal(st.lastHit,null)
spar(2.2)
enemies[0].inv=2
press('attack')
step(48)
assert.equal(st.damage,0)
console.log('12 routed chains covered seven zones, maximum first contact gap (mm)',(maxEdgeGap*1000).toFixed(2))

// ---------------------------------------------------------------------------
// 西南寒溪旧渡：路线、警戒线、桥面高度与开放探索回守
// ---------------------------------------------------------------------------
function sampleRoute(points, step = 0.25) {
  const out = []
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i],
      [x1, z1] = points[i + 1]
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step))
    for (let k = 0; k < n; k++) out.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n])
  }
  const last = points[points.length - 1]
  out.push([last[0], last[1]])
  return out
}
const avoidSamples = sampleRoute(valley.AVOID_ROUTE)
let routeAlertMargin = Infinity
for (const [x, z] of avoidSamples) {
  assert(
    !valley.isBlocked(x, z, 0.46),
    `避战路线被阻挡 ${x.toFixed(2)}, ${z.toFixed(2)}`,
  )
  for (const g of valley.GUARDS)
    routeAlertMargin = Math.min(routeAlertMargin, Math.hypot(x - g.x, z - g.z) - g.alert)
}
assert(routeAlertMargin > 2, '避战路线需在警戒圈外保留两米以上余量')
assert(Math.hypot(-40 - valley.GUARDS[2].x, 21 - valley.GUARDS[2].z) > valley.GUARDS[2].alert + 2)
assert(valley.heightAt(-24, 0) === 0.2, '竹桥桥面高度')
assert(valley.heightAt(0, 0) === 0, '平地高度')
assert(valley.isBlocked(-24, 10, 0.34), '深水应阻挡')
assert(!valley.isBlocked(-24, 21, 0.34), '旧石堰应可通行')
assert(!valley.isBlocked(-24, 32.2, 0.34), '旧渡汀步应可通行')
const longMove = valley.resolve(-24, 2.0, -24, 9.0, 0.34)
assert(longMove.z > 2.9 && longMove.z < 3.2, '单次六米位移仍须按小步停在桥栏前')
for (let z = 15.2; z <= 29; z += 0.2) assert(!valley.isBlocked(0, z, 0.5), '南门楼中轴通道不应被台阶/柱基挡住')
const westGuards = valley.GUARDS.filter((g) => g.id.startsWith('west'))
assert(
  valley.PATHS.fightTrail.points.some(([x, z]) =>
    westGuards.some((g) => Math.hypot(x - g.x, z - g.z) < g.alert),
  ),
  '接战小径应进入桥头双卫警戒圈',
)
console.log('southwest route samples', avoidSamples.length, 'min alert margin', routeAlertMargin.toFixed(2))

// 开放探索守位、追击、脱战回守与旧伤不再追击
game.reset(false, 99)
end = null
step(2)
assert(st.open && !st.cleared)
assert.equal(enemies.length, 5)
for (let i = 0; i < valley.GUARDS.length; i++) {
  const g = valley.GUARDS[i],
    e = enemies[i]
  assert.equal(e.name, g.name)
  assert(Math.hypot(e.p.x - g.x, e.p.z - g.z) < 0.06)
  assert.equal(e.state, 'post')
  assert.equal(e.alert, g.alert)
  assert.equal(e.leash, g.leash)
}
h.p.set(0, 0, 29)
step(4)
assert(enemies.every((e) => e.state === 'post'), '南门岔口不应引敌')
h.p.set(-40, 0, 21)
step(4)
assert(enemies.every((e) => e.state === 'post'), '西岸观桥处不应引敌')
const hpBefore = h.hp
const bridgePair = enemies.filter((e) => e.name.startsWith('寒溪'))
h.p.set(-30, 0, 0)
step(4)
assert(bridgePair.every((e) => e.state === 'chase'), '桥头应引到双卫')
h.p.set(-40, 0, 21)
let sawCloseReturn = false,
  returnToChase = 0
let previousStates = bridgePair.map((e) => e.state)
for (let i = 0; i < 1400; i++) {
  step(1)
  bridgePair.forEach((e, j) => {
    const playerToGuard = Math.hypot(e.p.x - h.p.x, e.p.z - h.p.z)
    if (e.state === 'return' && playerToGuard < e.alert) sawCloseReturn = true
    if (previousStates[j] === 'return' && e.state === 'chase') returnToChase++
    previousStates[j] = e.state
  })
}
assert(sawCloseReturn, '回撤期间玩家可能仍与守卫相距不到15.5米，本测试必须覆盖')
assert.equal(returnToChase, 0, '回守途中不得因距离接近而在追击/回撤间反复切换')
assert(bridgePair.every((e) => e.state === 'post'), '双卫应脱战并回到守位')
for (const e of bridgePair)
  assert(Math.hypot(e.p.x - e.home.x, e.p.z - e.home.z) < 0.07, '回守必须到点')
assert.equal(h.hp, hpBefore, '撤到脱战点不应挨打')
for (const e of bridgePair) e.hp = e.max - 1
step(700)
assert(bridgePair.every((e) => e.state === 'post'), '旧伤不应在脱战区重新引敌')
assert(bridgePair.every((e) => e.hp === e.max - 1))
assert.equal(h.hp, hpBefore)
h.p.set(-30, 0, 0)
step(8)
assert(bridgePair.every((e) => e.state === 'chase'), '回到桥头应可再接战')
console.log('open guard aggro/leash/return/re-engage verified; returning guard overlap covered')

// 清场后留场游览，主动结算；不得自动重刷守敌
game.reset(false, 99)
end = null
step(2)
for (const e of enemies) {
  e.dead = true
  e.act = 'fall'
  e.elapsed = 1
  e.u = 1
  e.dur = 1
}
st.kills = 5
step(4)
assert.equal(enemies.length, 0, '五敌清场后不应重刷')
assert(st.cleared)
assert.equal(st.ended, 0, '清场后先留场游览')
step(180)
assert.equal(enemies.length, 0)
assert.equal(game.settle(), true)
assert.equal(st.ended, 1)
assert.equal(game.settle(), false)
console.log('open clear: no respawn, settle-on-demand verified')

// 竹桥落脚面、翻滚、跳跃与桥栏碰撞
game.reset(false, 99)
end = null
step(2)
h.p.set(-24, 0.2, 0)
h.vy = 0
step(2)
assert(Math.abs(h.p.y - 0.2) < 1e-6, '桥面落脚高度')
assert.equal(h.ground, 0.2)
assert.equal(h.airHeight, 0)
assert(Math.abs(h.shadow.position.y - 0.226) < 1e-4, '桥面影子贴地')
press('roll')
for (let i = 0; i < 40; i++) {
  step(1)
  assert(h.airHeight < 0.001, '桥上翻滚不应腾空')
}
assert(Math.abs(h.p.y - 0.2) < 1e-6)
press('jump')
step(12)
assert(h.airHeight > 0.7, '桥上起跳')
step(60)
assert(Math.abs(h.p.y - 0.2) < 1e-6 && h.airHeight === 0, '落回桥面')
h.p.set(-24, 0.2, 3.0)
h.vy = 0
st.yaw = Math.PI
step(2)
game.keys.add('KeyW')
step(40)
game.keys.clear()
step(2)
assert(h.p.z > 2.8 && h.p.z < 3.2, '桥栏阻挡')
console.log('west bridge foot plane, roll, jump and rail collision verified')

// 贴着桥栏朝栏外：翻滚、牵星、击退在 60Hz 与低帧率 15Hz 下都不能穿栏。
// 注：主循环会把显示帧拆成不超过 1/60 秒的物理小步；这里直接用 1/15 秒
// 调用 update，刻意加大单步位移，验证 valley.resolve 的小步碰撞仍保留。
function openCase() {
  game.reset(false, 99)
  end = null
  step(2)
}
function quiet() {
  for (const e of enemies) e.stun = 99
}
function putHero(z, face = 0) {
  h.p.set(-24, 0.2, z)
  h.vy = 0
  h.airHeight = 0
  h.grounded = true
  h.o.rotation.y = face
  h.act = ''
  h.elapsed = 0
  h.u = 0
  h.reaction = null
  h.push.set(0, 0, 0)
  h.hp = 150
  h.energy = 100
  h.inv = 0
  st.lock = null
  st.freeze = 0
}
function runFrames(dt, seconds, check) {
  const n = Math.ceil(seconds / dt)
  for (let i = 0; i < n; i++) {
    game.update(dt)
    assert(!valley.isBlocked(h.p.x, h.p.z, h.radius), '主角不得进入桥栏碰撞体')
    check?.(i)
  }
}
for (const hz of [60, 15]) {
  const dt = 1 / hz
  openCase()
  quiet()
  putHero(3.0, 0)
  step(2)
  game.request('roll')
  let rollMax = h.p.z
  runFrames(dt, 0.8, () => (rollMax = Math.max(rollMax, h.p.z)))
  assert(rollMax > 3.0 && rollMax < 3.16, `翻滚在${hz}Hz下应被桥栏挡住`)

  openCase()
  quiet()
  putHero(3.0, 0)
  const target = enemies.find((e) => e.name === '石林刀卫')
  target.p.set(-19, 0, 4.5) // 东岸；直线路径会先撞上北侧朱栏
  st.lock = target
  step(2)
  game.request('hook')
  let hookMaxInterior = h.p.z
  runFrames(dt, 0.9, () => {
    // Only measure while the hero is still inside the rail's own x span; it is
    // allowed to slide around the open end onto the east-bank land.
    if (h.p.x > -28.8 && h.p.x < -19.2) hookMaxInterior = Math.max(hookMaxInterior, h.p.z)
  })
  assert(hookMaxInterior > 3.0 && hookMaxInterior < 3.16, `牵星在${hz}Hz下应被桥栏挡住`)
  assert(h.p.z < 3.5 || h.p.x > -18.9, '牵星不得穿入栏内')

  openCase()
  quiet()
  putHero(2.5, 0)
  const attacker = enemies.find((e) => e.name === '寒溪右卫')
  attacker.stun = 0
  attacker.p.set(-24, 0.2, 1.2)
  attacker.state = 'chase'
  attacker.aggro = true
  attacker.wait = 0
  attacker.attackCount = 2 // 重斩，击退位移足够跨过栏线
  let knockMax = h.p.z,
    hit = false
  const hp0 = h.hp
  runFrames(dt, 3.2, () => {
    knockMax = Math.max(knockMax, h.p.z)
    if (h.hp < hp0) hit = true
  })
  assert(hit, `${hz}Hz下重斩应命中`)
  assert(knockMax > 2.5 && knockMax < 3.16, `击退在${hz}Hz下应被桥栏挡住`)
  console.log(`bridge rail boundary ${hz}Hz: rollMax=${rollMax.toFixed(3)} hookMax=${hookMaxInterior.toFixed(3)} knockMax=${knockMax.toFixed(3)}`)
}
console.log('bridge rail boundary: roll, hook and knockback stay inside at 60/15Hz')
