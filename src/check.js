import { battle } from './battle.js'
import { T } from './mesh.js'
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
