import {examples,localResponse} from './regions.js'
import {isStroke,beatOf,bindAt,comboLength,comboSample,strokePose,reactionPose} from './combat.js'
import {plant,curve,flight,landing,period,drape,hemContact} from './mechanics.js'
import {tumble} from './kinetics.js'
import { T, PI, TAU, V, clamp, smooth, mix } from './mesh.js'

import capture from './capture.js'
function mocap(frames,t,k){
 const v=clamp(t)*(frames.length-1),i=Math.min(frames.length-2,Math.floor(v))
 return mix(frames[i][k],frames[i+1][k],v-i)
}
import weights from './weight.js'
export function transfer(t,channel){
  let x=clamp(t)*100,i=Math.min(99,Math.floor(x))
  return mix(weights[i][channel],weights[i+1][channel],x-i)
}
export const duration = {
  idle: 3.2,
  run: period,
  jump: 1.04,
  cut: 0.48,
  return: 0.5,
  cleave: 0.74,
  guard: 0.55,
  roll: 0.52,
  hook: 0.56,
  wave: 0.81,
  storm: 1.32,
  hurt: 0.37,
  fall: 1.16,
  combo: comboLength,
  stagger: .58,
  ...Object.fromEntries(Object.entries(examples).map(([id,part])=>[id,part[3]])),
}

export const names = {
  idle: '静立',
  run: '疾行',
  jump: '腾空',
  cut: '横斩',
  return: '回锋',
  cleave: '劈山',
  guard: '振刀',
  roll: '翻滚',
  hook: '牵星',
  wave: '破浪',
  storm: '卷霜',
  hurt: '受击',
  fall: '倒地',
  combo: '连斩',
  stagger: '重创',
}

// ============================================================================
// Non-melee poses. The primary blade curves and impacts are in combat.js.
// The channels below use hip-relative hand targets.
// Channels (13):
// [0:t, 1:hipYaw, 2:waistTwist, 3:lean, 4:bank, 5:wristX, 6:wristY, 7:wristZ,
//  8:bladeYaw, 9:bladeElev, 10:bladeRoll, 11:crouch, 12:stride]
// ============================================================================
const ready = [0, -0.24, -0.14, 0.06, 0.02, -0.30, 0.11, 0.24, -0.78, -0.34, 0.12, 0.06, 0.24]

const clips = {
  // 振刀: side-on high diagonal two-handed guard -> sharp deflection flick
  guard: [
    ready,
    [0.15, 0.34, 0.20, 0.04, -0.06, -0.14, 0.38, 0.48, 1.48, 0.52, -0.55, 0.16, 0.38],
    [0.54, 0.38, 0.24, 0.07, -0.05, -0.16, 0.40, 0.46, 1.52, 0.54, -0.52, 0.15, 0.38],
    [0.72, -0.32, -0.46, 0.14, 0.09, 0.40, 0.44, 0.52, 1.88, 0.20, 0.52, 0.12, 0.50],
    [1.00, ...ready.slice(1)],
  ],

  // 牵星 (hit ~0.74): low streamlined dash (blade cleanly outside right hip) -> rising cross-slash
  hook: [
    ready,
    [0.18, 0.38, 0.44, 0.32, -0.09, -0.42, 0.20, -0.02, -2.50, -0.40, -0.28, 0.22, 0.54],
    [0.58, 0.42, 0.50, 0.38, -0.10, -0.48, 0.16, -0.10, -2.20, -0.30, -0.36, 0.20, 0.66],
    [0.78, -0.44, -0.68, 0.15, 0.12, 0.34, 0.36, 0.60, 1.15, 0.34, 0.62, 0.12, 0.54],
    [1.00, ...ready.slice(1)],
  ],

  // 破浪 (hit ~0.49): deep low iaido hip coil -> explosive rising crescent release
  wave: [
    ready,
    [0.20, 0.50, 0.64, 0.22, -0.12, -0.46, 0.06, 0.00, -1.96, -0.34, -0.50, 0.22, -0.28],
    [0.36, 0.62, 0.76, 0.18, -0.14, -0.50, 0.02, 0.10, -1.62, -0.22, -0.58, 0.24, -0.34],
    [0.54, -0.46, -0.72, -0.06, 0.14, 0.30, 0.64, 0.58, 0.72, 0.72, 0.68, 0.06, 0.64],
    [0.78, -0.50, -0.74, 0.02, 0.09, 0.36, 0.58, 0.48, 1.24, 0.92, 0.50, 0.08, 0.50],
    [1.00, ...ready.slice(1)],
  ],

  // 卷霜: athletic crouched windup -> flexed-elbow cyclone sweep (NO straight-arm stick!) -> grounded brake
  storm: [
    ready,
    [0.16, 0.62, 0.72, 0.30, -0.16, -0.44, 0.12, 0.08, -2.50, 0.24, -0.52, 0.28, -0.34],
    [0.38, 0.26, 0.38, 0.24, 0.18, -0.48, 0.24, 0.36, -1.42, -0.08, 0.72, 0.22, 0.42],
    [0.64, -0.22, -0.34, 0.22, 0.20, -0.48, 0.34, 0.42, -1.16, 0.10, 0.78, 0.18, 0.48],
    [0.82, -0.54, -0.74, 0.32, 0.10, 0.44, 0.16, 0.48, 1.62, -0.18, 0.58, 0.26, 0.62],
    [1.00, ...ready.slice(1)],
  ],

  // 受击: sharp chest snap-back & grounded stagger
  hurt: [
    ready,
    [0.18, -0.26, -0.42, -0.30, -0.14, -0.48, 0.30, 0.02, -1.58, -0.40, -0.24, 0.18, -0.42],
    [0.54, -0.18, -0.26, -0.14, -0.06, -0.42, 0.18, 0.14, -1.32, -0.54, -0.08, 0.14, -0.24],
    [1.00, ...ready.slice(1)],
  ],

  // Arm path for the roll. Pelvis and tuck use Blender curves.
  roll: [
    ready,
    [0.18, 0.40, 0.50, 0.46, -0.12, -0.40, 0.16, 0.02, -2.48, -0.12, -0.34, 0.30, 0.58],
    [0.60, 0.30, 0.38, 0.56, -0.08, -0.42, 0.12, -0.10, -2.38, -0.30, -0.26, 0.32, 0.64],
    [1.00, ...ready.slice(1)],
  ],

  // 腾空: spring takeoff -> tucked airborne arch -> cushioned landing
  jump: [
    ready,
    [0.18, 0.24, 0.32, 0.20, -0.04, -0.42, 0.14, 0.12, -1.80, 0.02, -0.18, 0.18, 0.26],
    [0.58, -0.32, -0.42, 0.08, 0.06, -0.46, 0.48, 0.20, -1.26, 0.44, 0.22, 0.14, 0.50],
    [0.88, -0.18, -0.22, 0.26, 0.02, -0.34, 0.08, 0.34, -0.68, -0.44, 0.08, 0.26, 0.34],
    [1.00, ...ready.slice(1)],
  ],

  // 倒地
  fall: [
    ready,
    [0.27, 0.12, 0.16, -0.34, -0.08, -0.44, 0.18, 0.24, -1.56, -0.18, -0.12, 0.34, -0.24],
    [0.72, 0.10, 0.14, 0.02, -0.04, -0.50, 0.12, 0.20, -1.39, -0.14, 0.00, 0.72, 0.05],
    [1.00, 0.08, 0.12, 0.00, 0.00, -0.50, 0.08, 0.14, -1.41, 0.00, 0.00, 0.78, 0.05],
  ],
}

// Continuous C1 Catmull-Rom spline with non-uniform time parameterization
function sampleSpline(seq, u) {
  u = clamp(u)
  const n = seq.length
  let i = 1
  while (i < n - 1 && u > seq[i][0]) i++
  const p0 = seq[Math.max(0, i - 2)]
  const p1 = seq[i - 1]
  const p2 = seq[i]
  const p3 = seq[Math.min(n - 1, i + 1)]

  const dt = Math.max(1e-5, p2[0] - p1[0])
  const t = clamp((u - p1[0]) / dt)
  const t2 = t * t
  const t3 = t2 * t

  const h00 = 2 * t3 - 3 * t2 + 1
  const h10 = t3 - 2 * t2 + t
  const h01 = -2 * t3 + 3 * t2
  const h11 = t3 - t2

  const dt0 = Math.max(1e-5, p2[0] - p0[0])
  const dt1 = Math.max(1e-5, p3[0] - p1[0])
  const tens = 0.72

  const out = new Array(13)
  out[0] = u
  for (let k = 1; k < 13; k++) {
    const m1 = i === 1 ? (p2[k] - p1[k]) * 0.65 : ((p2[k] - p0[k]) / dt0) * dt * tens
    const m2 = i === n - 1 ? (p2[k] - p1[k]) * 0.5 : ((p3[k] - p1[k]) / dt1) * dt * tens
    out[k] = h00 * p1[k] + h10 * m1 + h01 * p2[k] + h11 * m2
  }
  return out
}

const down = V(0, -1, 0)
const _orient = new T.Quaternion()
const _invOrient = new T.Quaternion()
const _origin = new T.Vector3()
const _dif = new T.Vector3()
const _dir = new T.Vector3()
const _pole = new T.Vector3()
const _upper = new T.Vector3()
const _lower = new T.Vector3()
const _localT = new T.Vector3()

// Safe 2-bone arm IK with clavicle protraction/shrug AND natural elbow flexion limit (never locks straight!)
function reach(l, parentQuat, parentPos, target, poleVec, baseShoulderX, baseShoulderY, baseShoulderZ) {
  const L1 = 0.325,
    L2 = 0.295
  _orient.copy(parentQuat)
  _invOrient.copy(_orient).invert()

  // Clavicle / shoulder dynamic protraction & elevation toward target
  _localT.copy(target).sub(parentPos).applyQuaternion(_invOrient)
  const dx = _localT.x - baseShoulderX
  const dy = _localT.y - baseShoulderY
  const dz = _localT.z - baseShoulderZ
  const protractZ = clamp(dz * 0.085, -0.02, 0.036)
  const shrugY = clamp((dy + 0.14) * 0.065, -0.012, 0.036)
  const pullInX = clamp(dx * 0.05, -0.02, 0.02)
  l.arm.position.set(baseShoulderX + pullInX, baseShoulderY + shrugY, baseShoulderZ + protractZ)

  _origin.copy(l.arm.position).applyQuaternion(_orient).add(parentPos)
  _dif.copy(target).sub(_origin)
  const rawLen = _dif.length()
  // Cap reach at 94.5% of max arm length so the elbow ALWAYS keeps a soft human athletic bend!
  const d = clamp(rawLen, 0.14, (L1 + L2) * 0.945)
  if (rawLen > 1e-5) _dir.copy(_dif).divideScalar(rawLen)
  else _dir.set(0, -1, 0)

  const k = (d * d + L1 * L1 - L2 * L2) / (2 * d)
  const h = Math.sqrt(Math.max(0, L1 * L1 - k * k))

  _pole.copy(poleVec)
  _pole.addScaledVector(_dir, -_dir.dot(_pole))
  if (_pole.lengthSq() < 1e-6) _pole.set(0, 0, -1)
  _pole.normalize()

  _upper.copy(_dir).multiplyScalar(k).addScaledVector(_pole, h)
  _lower.copy(_dir).multiplyScalar(d).sub(_upper)
  if (_upper.lengthSq() < 1e-6) _upper.set(0, -1, 0)
  if (_lower.lengthSq() < 1e-6) _lower.set(0, -1, 0)

  l.arm.quaternion.setFromUnitVectors(down, _upper.normalize()).premultiply(_invOrient)
  _invOrient.copy(_orient).multiply(l.arm.quaternion).invert()
  l.fore.quaternion.setFromUnitVectors(down, _lower.normalize()).premultiply(_invOrient)
}

function collectPoseNodes(a) {
  const nodes = [a.hip, a.body]
  if(a.sheath)nodes.push(a.sheath)
  if (a.chest) nodes.push(a.chest);if(a.neck)nodes.push(a.neck,...a.limbs.map(l=>l.clav))
  nodes.push(a.head, a.sword)
  for (const l of a.limbs) nodes.push(l.thigh, l.shin, l.foot, l.arm, l.fore, l.hand)
  return nodes
}

// A last-instant guard is already successful in the simulation. Spend part
// of the parry pause drawing both blades to the crossing before holding it.
// Capture only the two moving rigs, only for a late guard.
export function prepareCatch(defender, attacker) {
  const nodes=[...collectPoseNodes(defender),...collectPoseNodes(attacker)]
  const read=()=>nodes.map(n=>({p:n.position.clone(),q:n.quaternion.clone()}))
  const before=read()
  let after
  return weight=>{
    after??=read()
    for(let i=0;i<nodes.length;i++){
      nodes[i].position.lerpVectors(before[i].p,after[i].p,weight)
      nodes[i].quaternion.slerpQuaternions(before[i].q,after[i].q,weight)
    }
  }
}

function getAnimState(a) {
  if (a._anim) return a._anim
  const nodes = collectPoseNodes(a)
  a._anim = {
    nodes,
    lastTime: -1,
    lastAction: null,
    blendT: 1,
    blendDur: 0.11,
    prevHipPos: a.hip.position.clone(),
    prevQuats: nodes.map((n) => n.quaternion.clone()),
    prevArmPos: a.limbs.map((l) => l.arm.position.clone()),
    baseArmPos: a.limbs.map(l=>l.arm.position.clone().add(l.clav?.position||V())),
    prevYaw: 0,
    prevHipY: a.hip.position.y,
    whipVel: 0,
    whipAngle: 0,
    bounceVel: 0,
    bounceVal: 0,
  }
  return a._anim
}

const _parentWorldQ = new T.Quaternion()
const _parentWorldP = new T.Vector3()
const _bladeQ = new T.Quaternion()
const _armChainInv = new T.Quaternion()
const _euler = new T.Euler()
const _offGrip = new T.Quaternion()
const _reverse = new T.Quaternion().setFromAxisAngle(V(0,0,1),PI)
const _pommelOffset = new T.Vector3()
const _pommelTarget = new T.Vector3()
const _rWristPos = new T.Vector3()
const _foreWorldQ = new T.Quaternion()

export function pose(a, time, action = 'idle', u = 0, speed = 0, phase = time * TAU / duration.run, live = null) {
  const demo=action==='combo'?comboSample(u):null
  const example=examples[action]
  const stagger=action==='stagger'||!!example
  const exampleForce=example&&{zone:example[1],limb:example[2],side:.26*(example[2]||1),
    front:-.95,slash:example[2]||1,down:example[1]==='head'?.68:0}
  if(demo){action=demo.name;u=demo.t}
  if(stagger)action='hurt'
  if(action==='guard'&&(live?.block!=null||live?.bracing))u=Math.max(u,.175)
  const { hip, body, chest, head, sword, limbs, flaps, tails } = a
  const sn = Math.sin,
    cs = Math.cos
  const hasChest = !!chest
  const st = getAnimState(a)

  const dt = time - st.lastTime
  const isRealtime = st.lastTime >= 0 && dt > 0.0001 && dt < 0.15

  const strike=isStroke(action)
  const deflected=strike && live?.reaction?.deflected===action
  const changed=st.lastAction!==action || (!deflected && live && st.serial!==live.serial)
  const swingPose=strike?strokePose(st,action,u,dt,live,demo,changed):null
  const injuredTime=live?.reaction ? .04+.96*u : u
  const force=live?.reaction||exampleForce
  const local=action==='hurt'&&force?localResponse(force,injuredTime):null
  const reaction=action==='hurt'?reactionPose(injuredTime,force || (stagger ?
    {heavy:true,side:.54,front:-.84,slash:1} : {side:-.38,front:-.92,slash:-1})):null
  if (isRealtime && st.lastAction !== null && changed && !swingPose?.link) {
    st.from=st.lastAction
    st.prevHipPos.copy(hip.position)
    for (let i = 0; i < st.nodes.length; i++) st.prevQuats[i].copy(st.nodes[i].quaternion)
    for (let i = 0; i < limbs.length; i++) st.prevArmPos[i].copy(limbs[i].arm.position)
    st.blendT = 0
    st.blendDur = reaction ? .067 : action==='roll' ? .055 : st.lastAction==='jump' ? .092 :
      action==='guard' ? (st.from==='idle'&&speed<.05?.032:.068) : action==='idle' ? .143 : strike ? .082 : .105
  } else if (!isRealtime) {
    st.blendT = 1
    st.whipVel = 0
    st.whipAngle = 0
    st.bounceVel = 0
    st.bounceVal = 0
  }
  st.serial=live?.serial
  st.lastTime = time
  st.lastAction = action

  const isClip = strike || !!clips[action]
  const roll=a.skeleton&&action==='roll'
  const rollAt=k=>curve(tumble,u,k)
  const fold=roll?rollAt(3):0
  const catchTime=live?(live.landing??1):action==='jump'?(u-flight)/(1-flight):1
  const strength=live?(live.impact??1):1
  const impact = a.skeleton && !roll && !(live?.airHeight > 0) && action !== 'fall' ? strength : 0
  const compress=landing(catchTime,0)*impact
  const flex=landing(catchTime,1)*impact
  const grip=swingPose?.release?(1-smooth(u/.21)):action==='cleave'?smooth(u/.14)*(1-smooth((u-.80)/.20)):
    action==='guard'?smooth(u/.12)*(1-smooth((u-.72)/.22)):0
  const run = action === 'run' ? 1 : speed * (isClip ? 0.06 : 1)
  const idleFactor = clamp(1 - run) * (isClip ? 0 : 1)
  const swing = sn(phase) * run
  const swingCos = cs(phase) * run

  const breathe = sn((time * TAU) / 3.1)
  const breatheLag = sn((time * TAU) / 3.1 - 0.55)
  const weightShift = sn((time * TAU) / 5.4)
  const microLook = sn((time * TAU) / 4.3)
  const jump = action === 'jump' ? sn(clamp(u/flight) * PI) : 0
  const dash = action === 'roll' || action === 'hook' ? sn(PI * u) : 0

  // Kinetic Chain Lead-Lag: Hips lead -> Spine follows -> Chest & Blade trail slightly
  let hipYaw, twist, chestTwist, lean, bank, x, y, z, yaw, elev, bladeRoll, crouch, stride
  if (strike) {
    const p=swingPose.pose
    ;[hipYaw,twist,lean,bank,x,y,z,yaw,elev,bladeRoll,crouch,stride]=p
    const heavy=action==='cleave'
    const {load,brace,torsion}=swingPose
    // Slight follow-through in the pelvis while the wrists decelerate.
    hipYaw+=torsion*(heavy?.036:.064)
    chestTwist=twist*1.06-torsion*.123
    lean+=load*(heavy?.088:.044)
    bank+=torsion*.037
    crouch+=load*(heavy?.047:.024)
    z-=brace*(heavy?.046:.028)
    y+=brace*(heavy?.034:.014)
    if(heavy)elev+=brace*.051
    else yaw-=brace*(action==='cut'?.045:-.045)
    bladeRoll+=torsion*.061
  } else if (isClip) {
    const clipTime=action==='jump'?clamp(u/flight):u
    const lead = sampleSpline(clips[action], clamp(clipTime + 0.032))
    const mid = sampleSpline(clips[action], clipTime)
    const lag = sampleSpline(clips[action], clamp(clipTime - 0.024))
    const prev = sampleSpline(clips[action], clamp(clipTime - 0.04))

    hipYaw = lead[1]
    twist = mid[2]
    chestTwist = lag[2] * 1.06
    lean = mid[3]
    bank = lag[4]
    x = mid[5]
    y = mid[6]
    z = mid[7]
    yaw = mid[8]
    elev = mid[9]
    bladeRoll = mid[10]
    crouch = lead[11]
    stride = lead[12]

    if (action === 'wave' || action === 'storm') {
      const arcReach = Math.sin(clamp((u - 0.16) / 0.52) * PI)
      z += arcReach * 0.14
      y += Math.sin(u * PI) * 0.03
    }

    const dyaw = clamp(yaw - prev[8], -1.2, 1.2)
    const delev = clamp(elev - prev[9], -1.2, 1.2)
    yaw -= dyaw * 0.13
    elev -= delev * 0.10
    bladeRoll += dyaw * 0.15
  } else {
    ;[, hipYaw, twist, lean, bank, x, y, z, yaw, elev, bladeRoll, crouch, stride] = ready
    chestTwist = twist

    const doubleFreq = cs(phase * 2)
    hipYaw += -swing * 0.22 + weightShift * 0.055 * idleFactor
    twist += swing * 0.26 - weightShift * 0.04 * idleFactor
    chestTwist += swing * 0.40 - weightShift * 0.06 * idleFactor

    lean += 0.26 * run + 0.014 * breathe * idleFactor + 0.028 * doubleFreq * run
    bank += -swing * 0.10 + weightShift * 0.028 * idleFactor

    // Clean agile wuxia running carry: hand OUTSIDE right hip, blade angled safely back-outward (zero leg clipping!)
    x = mix(x + weightShift * 0.018 * idleFactor, -0.37 + 0.03 * swing, run)
    y = mix(y + (live ? .087 : 0) * idleFactor + 0.015 * breatheLag * idleFactor, 0.14 + 0.045 * swingCos, run)
    z = mix(z + 0.012 * breathe * idleFactor, -0.06 - 0.18 * swing, run)
    yaw = mix(yaw + 0.04 * weightShift * idleFactor, -2.38 - 0.14 * swing, run)
    elev = mix(elev + 0.05 * breatheLag * idleFactor, -0.22 - 0.08 * swingCos, run)
    bladeRoll = mix(bladeRoll + 0.05 * breathe * idleFactor, -0.22, run)

    crouch = mix(crouch + idleFactor * 0.01 * weightShift * weightShift, 0.08, run)
    stride = mix(stride + weightShift * 0.05 * idleFactor, 0, run)
  }

  const cycle=((phase/TAU)%1+1)%1
  const gait=k=>mocap(capture.run,cycle,k)
  if(a.skeleton&&run>0){
    hipYaw+=run*.5*(gait(4)+.07)
    chestTwist+=run*.39*(gait(5)+gait(6)+gait(7))
  }
  const motion=action==='cut'?capture.cut:action==='return'?capture.back:action==='cleave'?capture.heavy:null
  if(a.skeleton&&motion){
    const pivot=beatOf(action)
    const cursor=swingPose.time
    const t=cursor<pivot?.58*smooth(cursor/pivot):.58+.42*smooth((cursor-pivot)/(1-pivot))
    const raw=k=>mocap(motion,t,k)
    const influence=Math.sin(PI*u)**2*.58*(1-smooth((u-.612)/.155))
    const yawOffset=raw(0)-(motion[0][0]+motion.at(-1)[0])*.5
    hipYaw+=clamp(yawOffset,-.64,.64)*.38*influence
    chestTwist+=clamp(raw(1)+raw(2)+raw(3),-.58,.58)*.55*influence
    bank+=raw(4)*.27*influence
    lean+=clamp(raw(5),-.3,.3)*.32*influence
  }
  // Change actual wrist height, blade pitch and stance, never the hit result.
  if(strike&&live?.level&&action!=='cleave'){
    const w=smooth((u-.16)/.21)*(1-smooth((u-.535)/.2))
    const high=live.level===1
    const low=live.level===-1
    crouch+=w*(high?-.042:low?.133:.035)
    lean+=w*(high?-.096:low?.234:.068)
    y+=w*(high?.203:low?-.16:-.04)
    elev+=w*(high?.295:low?-.392:-.052)
    if(!high&&!low)elev+=w*(a.type ? .048 : .074)
    if(high&&action==='return'){
      const drop=smooth((u-(a.type ? .396 : .4))/.054)*(1-smooth((u-.47)/.129))
      elev-=w*drop*.245
    }
    bank+=w*(action==='cut'?-1:1)*(high?.088:low?-.12:-.04)
  }
  if(reaction){
    const {hit,side,front,head:lag,load,arm,hips,twist:torque,heavy}=reaction
    hipYaw=-.24+torque*.18*hips
    twist=-.14+torque*(.26*hit+.08*hips)
    chestTwist=-.14+torque*.48*hit
    lean=.06+front*.35*hit+.154*load
    bank=.02-side*(.31*hit+.072*load)-torque*.08*hit
    crouch=.06+load*(heavy?.18:.129)
    stride=.24-.32*hips
    x=-.30-.143*arm+.049*side*lag
    y=.11+.15*arm-.063*load
    z=.24-.205*arm
    yaw=-.78-.81*arm+torque*.19*hit
    elev=-.34+.264*arm+.201*hit
    bladeRoll=.12+torque*.4*lag
    if(local){
      const {zone,dir,shock,turn,fold,load,balance,down}=local
      if(zone==='head'){
        lean+=.167*hit-.09*turn+.182*fold*down
        chestTwist+=dir*.136*turn
        crouch+=.052*load
        y+=.087*balance
      }else if(zone==='chest'){
        lean-=.185*shock
        chestTwist+=dir*.14*turn
        bank-=side*.09*turn
        z-=.065*turn
      }else if(zone==='abdomen'){
        // Fold over the belt while the pelvis retreats, free hand protects it.
        lean=.063+.474*fold-.032*shock
        twist=-.14+torque*.154*turn
        chestTwist=-.14+torque*.24*turn
        crouch+=.067*load
        y-=.086*fold
        elev-=.181*turn
      }else if(zone==='arm'){
        lean=.06+front*.16*hit+.109*load
        chestTwist=-.14+dir*.433*turn
        bank+=dir*.135*shock
        crouch-=.044*load
        if(dir<0){
          x-=.097*shock
          y+=.122*shock-.102*fold
          z-=.13*turn
          elev+=.29*shock-.34*fold
          bladeRoll-=.37*turn
        }else{
          x-=.09*balance
          z+=.108*balance
        }
      }else if(zone==='leg'){
        lean=.06+.302*fold-.056*shock
        bank+=dir*.216*turn
        crouch+=.116*load
        x-=.12*balance
        y+=.102*balance
        hipYaw+=dir*.16*turn
      }
      reaction.local=local
    }
  }
  if(action==='guard'){
    // Align the flat of the blade across the front shoulder. Face +Z while
    // the hips turn underneath, so a clash reads in front of the torso.
    const cover=smooth((u-.085)/.055)*(1-smooth((u-.54)/.285))
    hipYaw=mix(hipYaw,.135,cover)
    twist=mix(twist,.22,cover)
    chestTwist=mix(chestTwist,.18,cover)
    x=mix(x,-.226,cover); y=mix(y,.278,cover); z=mix(z,.493,cover)
    yaw=mix(yaw,1.186,cover); elev=mix(elev,.248,cover)
    bladeRoll=mix(bladeRoll,-.29,cover)
    if(u<.14){
      // Avoid doubling the spline's acceleration with a second ease-in.
      const lift=smooth(u/.14)
      hipYaw=mix(ready[1],.135,lift)
      twist=mix(ready[2],.22,lift)
      chestTwist=mix(ready[2],.18,lift)
      x=mix(ready[5],-.226,lift)
      y=mix(ready[6],.278,lift)
      z=mix(ready[7],.493,lift)
      yaw=mix(ready[8],1.186,lift)
      elev=mix(ready[9],.248,lift)
      bladeRoll=mix(ready[10],-.29,lift)
    }
    if(live?.crossGuard){
      // Catch a reverse cut on the weapon side, before it can reach the wrist.
      const cross=smooth(u/.14)*(1-smooth((u-.54)/.285))
      x=mix(x,.177,cross)
      z=mix(z,.425,cross)
      yaw=mix(yaw,-1.161,cross)
      hipYaw=mix(hipYaw,-.18,cross)
      twist=mix(twist,-.19,cross)
      chestTwist=mix(chestTwist,-.163,cross)
    }
  }
  if(action==='guard'&&live?.block!=null){
    const parryT=clamp((time-live.block)/.205)
    const shock=Math.exp(-5*parryT)*Math.cos(8.4*parryT)
    const absorb=sn(PI*parryT)*(1-parryT)
    z-=shock*.057
    elev+=shock*.123
    twist-=.16*absorb
    lean-=.138*shock
    crouch+=.098*absorb
  }
  // Non-interruptible armour absorbs the blow without cancelling its attack.
  const flinch=live?.flinch
  if(flinch){
    const k=clamp((time-flinch.start)/.235)
    const recoil=sn(PI*k)*(1-k)*flinch.power
    bank-=flinch.side*.16*recoil
    lean+=flinch.front*.135*recoil
    chestTwist+=flinch.slash*.215*recoil
  }
  if(flinch?.zone){
    const r=localResponse(flinch,clamp((time-flinch.start)/.262))
    if(r.zone==='head')chestTwist+=.12*r.dir*r.shock
    if(r.zone==='leg')crouch+=.073*r.load
    if(r.zone==='arm')bank+=r.dir*.09*r.turn
    if(r.zone==='abdomen')lean+=.153*r.fold
  }
  lean+=flex
  if(roll){
    hipYaw=mix(hipYaw,0,fold);twist=mix(twist,-.13,fold);chestTwist=mix(chestTwist,-.21,fold)
    lean=mix(lean,.94,rollAt(2));bank=rollAt(4)
    x=mix(x,-.44,fold);y=mix(y,.12,fold);z=mix(z,.265,fold)
    yaw=mix(yaw,-PI/2,fold);elev=mix(elev,0,fold);bladeRoll*=1-fold
  }

  const downBlend = action === 'fall' ? smooth((u - 0.39) * 2.38) : 0
  lean += 0.28 * downBlend

  const stormSpin = action === 'storm' ? -TAU * 2 * smooth((u - 0.14) / 0.68) : 0
  const lungeZ = reaction ? reaction.front*.106*reaction.hips-(local?.zone==='abdomen'?.065*local.shock:0) :
    isClip ? stride * 0.14 * (1 - downBlend) : 0
  const drive = action==='cleave'?clamp(u*.45/.56):u
  const shift = strike ? (transfer(drive,0)-.04*(1-drive))*(action==='return'?1:-1)*.55*(1-u**6) : 0
  if(strike){crouch+=transfer(drive,1)*.27*(1-u**6);bank+=shift*.75}
  const swayX = (local?.zone==='leg'?-local.dir*.123*local.load:reaction?reaction.side*.1*reaction.hips:shift) + idleFactor * weightShift * 0.028 - swing * 0.028 * run

  // Spine & Head Rotations
  hip.rotation.set(
    action === 'fall' ? -1.57 * smooth((u - 0.32) * 2.55) : lean * 0.16,
    hipYaw + stormSpin,
    bank * 0.40 + swing * 0.06 * run,
    'YXZ',
  )
  if(roll)hip.rotation.set(rollAt(0)*TAU+lean*.16*(1-fold),hipYaw,bank,'YZX')
  if(a.sheath){
    a.sheath.rotation.set(-.32,.22,.05)
    if(roll)a.sheath.quaternion.slerp(new T.Quaternion().setFromAxisAngle(V(0,1,0),-PI/2),fold)
  }
  if (hasChest) {
    body.rotation.set(lean * 0.42 + 0.008 * breathe * idleFactor, twist * 0.44, bank * 0.32, 'YXZ')
    chest.rotation.set(
      lean * 0.58 + 0.020 * breatheLag * idleFactor,
      chestTwist * 0.58,
      bank * 0.68 - 0.08 * swing,
      'YXZ',
    )
  } else {
    body.rotation.set(lean + 0.012 * breathe, twist, bank - 0.07 * swing, 'YXZ')
  }

  const totalYaw = hipYaw + twist * 0.44 + chestTwist * 0.58
  const hurtSnap = reaction ? .24*reaction.front*reaction.head : 0
  head.rotation.set(
    -lean * 0.70 - 0.03 + 0.020 * breatheLag * idleFactor + hurtSnap,
    clamp(-totalYaw * 0.78, -0.82, 0.82) + 0.055 * microLook * idleFactor,
    -bank * 0.50 + 0.025 * weightShift * idleFactor,
    'YXZ',
  )

  // ==========================================================================
  // Lower Body Biomechanics + Analytical Ground-Contact Hip Solver!
  // ==========================================================================
  if(reaction){
    head.rotation.z-=.16*reaction.side*reaction.head
    head.rotation.y+=.23*reaction.twist*reaction.head
    if(local?.zone==='head'){
      head.rotation.x+=(-.316+.55*local.down)*local.shock+.151*local.fold
      head.rotation.y+=local.dir*.471*local.shock
      head.rotation.z-=local.dir*.219*local.turn
    }else if(local?.zone==='abdomen')head.rotation.x+=.33*local.fold
    else if(local?.zone==='leg')head.rotation.z-=local.dir*.16*local.balance
  }
  if(roll){
    head.rotation.x=mix(head.rotation.x,.51,fold)
    head.rotation.y=mix(head.rotation.y,-.26,fold)
  }
  const lThigh = hasChest ? 0.445 : 0.413
  const lShin = hasChest ? 0.435 : 0.394
  const legLen = lThigh + lShin
  const footSole = hasChest ? 0.070 : 0.088
  let maxLegDrop = 0

  for (let i = 0; i < limbs.length; i++) {
    const l = limbs[i]
    const s = l.s // -1 = right, +1 = left
    const legPhase = phase + (s === 1 ? 0 : PI)
    const sinP = sn(legPhase)
    const cosP = cs(legPhase)

    // Biomechanical sprint gait (forward knee drive, rear push-off, recovery heel-curl)
    const forwardSwing = Math.max(0, sinP)
    const rearPush = Math.max(0, -sinP)
    const heelRecovery = Math.max(0, -cosP)
    // Recover the heel behind the knee; drive the planted foot backwards at travel speed.
    const ankleZ=.55*sinP
    const heelLift=(.5+.5*cosP)**2*(.32-.16*sinP)
    const pelvisY=.884+.082*sinP*sinP
    const ankleDrop=Math.min(pelvisY-.11-heelLift,Math.sqrt(Math.max(.04,(legLen-.012)**2-ankleZ**2)))
    let runKnee=Math.acos(clamp((ankleZ**2+ankleDrop**2-lThigh**2-lShin**2)/(2*lThigh*lShin),-1,1))
    let runThigh=-Math.atan2(ankleZ,ankleDrop)-Math.atan2(lShin*sn(runKnee),lThigh+lShin*cs(runKnee))
    if(a.skeleton&&run>0){
      const offset=s>0?0:2
      const blend=.16+.56*(.5+.5*cosP)**2
      runThigh=mix(runThigh,gait(offset),blend)
      runKnee=mix(runKnee,gait(offset+1),blend)
      l.toe.rotation.x=-.28*run*Math.max(0,-sinP)**3
    }else if(l.toe)l.toe.rotation.x=0
    const runAnkle=-runKnee-runThigh+1.02*(.5+.5*cs(legPhase+.69))**3-.08*forwardSwing

    // Grounded combat stance & asymmetric lunge (弓步)
    const baseBend = Math.acos(clamp(1 - Math.max(0, crouch) / legLen, -1, 1))
    const isFront = s * stride > 0
    const strideMag = Math.abs(stride) * (1 - run) * (1 - downBlend)
    const weightKneeShift = s * weightShift * 0.07 * idleFactor
    const lungeThigh = -s * stride * 0.56 * (1 - run) * (1 - downBlend)
    const lungeKnee = (isFront ? strideMag * 0.52 : -strideMag * 0.22) + weightKneeShift

    const stanceKnee = clamp(2 * baseBend + lungeKnee, 0.12, 1.56)
    let knee = mix(stanceKnee, runKnee, run) + jump * (s === 1 ? 0.60 : 0.88)
    knee = mix(knee, s === 1 ? 0.86 : 0.24, downBlend)

    const stanceThigh = -stanceKnee * (isFront ? 0.58 : 0.44) + lungeThigh + 0.06 * s * (1 - downBlend)
    const thighX =
      mix(stanceThigh, runThigh, run) +
      0.06 * downBlend -
      jump * (s === 1 ? 0.84 : -0.34) -
      s * dash * 0.48
    const thighZ = s * (0.095 + 0.18 * crouch * (1 - downBlend) + 0.06 * strideMag - 0.05 * run)

    l.thigh.rotation.set(thighX, 0.14 * s - hipYaw * 0.26 * (1 - run), thighZ, 'YXZ')
    l.shin.rotation.set(knee, 0, 0)

    const stanceFootX = -stanceKnee - stanceThigh
    l.foot.rotation.set(
      mix(stanceFootX, runAnkle, run) + jump * 0.30,
      0.16 * s,
      -thighZ * 0.85,
      'YXZ',
    )

    // Blend the original stance into a compact, asymmetric tuck.
    if(roll){
      const tuck=rollAt(2)
      l.thigh.rotation.x=mix(thighX,-1.82-s*.19-.22*sn(PI*u),tuck)
      l.thigh.rotation.z+=s*.17*tuck
      l.shin.rotation.x=mix(knee,2.27+s*.09,tuck)
      l.foot.rotation.set(mix(stanceFootX,-.08,tuck),s*.12,-thighZ)
    }
    const cosZ = Math.cos(thighZ)
    const drop = 0.04 + (lThigh * Math.cos(thighX) + lShin * Math.cos(thighX + knee)) * cosZ + footSole
    if (drop > maxLegDrop) maxLegDrop = drop
  }

  // Base height before the final leg solve.
  const flightLift = run * .082 * sn(phase)**2
  const groundedY = mix(Math.max(.45,maxLegDrop),.884,run) + flightLift + 0.005 * breathe * idleFactor
  const fallY = (hasChest ? 0.99 : 0.94) - crouch
  hip.position.set(swayX, mix(groundedY, fallY, downBlend), lungeZ)
  if(a.skeleton||reaction){
    if(roll)hip.position.set(.062*fold,rollAt(1),.034*(1-fold))
    else if(action!=='fall'&&action!=='storm'&&action!=='hook'){
      const stance=.966-crouch+.005*breathe*idleFactor
      hip.position.y=mix(stance,.831+.102*sn(phase)**2,run)-compress
      hip.position.z-=.31*compress
    }
  }

  // ==========================================================================
  // Upper Body IK: Hand-Driven Sword Grip + Exact 3D Two-Handed Pommel IK!
  // ==========================================================================
  if (hasChest) {
    _parentWorldQ.copy(body.quaternion).multiply(chest.quaternion)
    _parentWorldP.copy(chest.position).applyQuaternion(body.quaternion).add(body.position)
  } else {
    _parentWorldQ.copy(body.quaternion)
    _parentWorldP.copy(body.position)
  }

  // 1. Solve Dominant Right Sword Arm FIRST
  const right = limbs[0]
  const rBase = st.baseArmPos[0]
  const rPole =
    action === 'cleave'
      ? V(-0.92, -0.15, 0.45) // Open elbow wide & forward so arm NEVER clips bamboo hat!
      : action === 'guard'
        ? V(-0.88, -0.65, 0.30)
        : V(-0.90, -0.58, -0.72)

  _rWristPos.set(x, y + (!strike && hasChest ? .04 : 0), z)
  _euler.set(-elev,yaw,bladeRoll,'YXZ')
  _bladeQ.setFromEuler(_euler)
  if(strike){
    const inv=_armChainInv.copy(hip.quaternion).invert()
    _rWristPos.applyQuaternion(inv)
    _bladeQ.premultiply(inv)
    const spread=swingPose.pose[15]
    rPole.set(-.86,-.46+.27*spread,-.67+spread*1.03).applyQuaternion(inv)
  }
  
  // Solve one rigid handle for both wrists. Finger centres are mirrored,
  // with 17.2 cm between palms along the local blade axis.
  _offGrip.copy(_bladeQ)
  if(action==='guard')_offGrip.multiply(_reverse)
  _pommelOffset.set(-.006,-.062,-.166).applyQuaternion(_bladeQ)
    .sub(_dif.set(.006,-.062,.006).applyQuaternion(_offGrip))
  if(grip>0){
    const goal=_pommelTarget.copy(_rWristPos)
    const near=rBase.clone().applyQuaternion(_parentWorldQ).add(_parentWorldP)
    const far=st.baseArmPos[1].clone().applyQuaternion(_parentWorldQ).add(_parentWorldP).sub(_pommelOffset)
    for(let i=0;i<5;i++){
      goal.sub(far).clampLength(.15,.573).add(far)
      goal.sub(near).clampLength(.15,.573).add(near)
    }
    _rWristPos.lerp(goal,grip)
  }
  reach(right, _parentWorldQ, _parentWorldP, _rWristPos, rPole, rBase.x, rBase.y, rBase.z)

  // Compute exact achieved right wrist position in hip space (accounts for reach clamp!)
  _foreWorldQ.copy(_parentWorldQ).multiply(right.arm.quaternion)
  _rWristPos
    .copy(right.arm.position)
    .applyQuaternion(_parentWorldQ)
    .add(_parentWorldP)
    .addScaledVector(V(0, -0.325, 0).applyQuaternion(_foreWorldQ), 1)
  _foreWorldQ.multiply(right.fore.quaternion)
  _rWristPos.addScaledVector(V(0, -0.295, 0).applyQuaternion(_foreWorldQ), 1)

  // On a parry aim the arrested blade through a point just past the
  // defender's crossguard. The edge continues to the side, clear of the chest.
  if(deflected||live?.guardTarget){
    const guard=deflected?live.reaction.guard:live.guardTarget
    const intercept=deflected?1:smooth(1-(bindAt(action)-u)*live.dur/.095)
    const crossing=guard.base.getWorldPosition(_localT).lerp(guard.tip.getWorldPosition(_origin),.19)
    hip.worldToLocal(crossing).sub(_rWristPos)
    const along=clamp(crossing.length(),.23,1.32)
    _dir.set(-.006,-.062+.045*(along/1.32)**2,along).normalize().applyQuaternion(_bladeQ)
    _armChainInv.setFromUnitVectors(_dir,crossing.normalize())
    _bladeQ.premultiply(_orient.identity().slerp(_armChainInv,intercept))
    _offGrip.copy(_bladeQ)
    _pommelOffset.set(-.012,0,-.172).applyQuaternion(_bladeQ)
  }
  // Keep the dominant palm and weapon in one rigid frame.

  _armChainInv.copy(_foreWorldQ).invert()
  right.hand.quaternion.copy(_bladeQ).premultiply(_armChainInv)
  sword.quaternion.identity()

  // Approach or release the shared handle with the off-hand.
  const left = limbs[1]
  const lBase = st.baseArmPos[1]
  const runPumpZ = -swing * 0.42
  const runPumpY = 0.20 + Math.max(0, -swing) * 0.15 + 0.035 * swingCos
  const lt = V(
    0.29 + 0.04 * run - 0.03 * Math.max(0, -swing) + weightShift * 0.015 * idleFactor,
    0.09 + (live ? .057 : 0)*idleFactor + runPumpY * run + 0.016 * breatheLag * idleFactor,
    0.20 + runPumpZ * run + 0.015 * breathe * idleFactor,
  )

  let lPole = V(.86-.53*run,-.64+.14*run,-.82-.68*run)
  if(strike){
    const p=swingPose.pose
    const inv=_armChainInv.copy(hip.quaternion).invert()
    lt.set(p[12],p[13],p[14]).applyQuaternion(inv)
    // Maintain a continuous elbow plane as the free hand takes or leaves
    // the pommel, including cleave into a fresh attack chain.
    lPole.set(.76,-.41,-.89+.84*p[15]*grip).applyQuaternion(inv)
    if(action==='cleave'||swingPose.release){
      _pommelTarget.copy(_rWristPos).add(_pommelOffset)
      lt.lerp(_pommelTarget,grip)
    }

  }else if(roll){
    lt.lerp(V(.28,.04+.18*fold,.46),fold)
    lPole.set(.93,-.24,.12)
  }else if (action === 'fall') {
    lt.lerp(V(0.54, 0.24, -0.02), downBlend)
  } else if (action === 'guard') {
    _pommelTarget.copy(_rWristPos).add(_pommelOffset)
    lt.lerp(_pommelTarget, grip)

  } else if (action === 'storm') {
    lt.lerp(V(0.20, 0.25, 0.34), clamp(sn(u * PI) * 1.4))
  } else if (action === 'hook') {
    lt.lerp(V(0.14, 0.42, 0.66), clamp(sn(u * PI) * 1.5))
  } else if (action === 'hurt') {
    lt.lerp(V(.45+.075*reaction.side, .39, .062), clamp(reaction.arm))
    if(local){
      const {zone,shock,turn,fold,balance,dir}=local
      if(zone==='arm'&&dir>0){
        lt.set(.29+.308*shock-.094*fold,.12+.34*shock+.11*turn,.18-.249*turn+.143*fold)
        lPole.set(1,-.32,-.37)
      }else if(zone==='abdomen')lt.lerp(V(.065,.183,.228),clamp(fold*1.34))
      else if(zone==='head')lt.lerp(V(.19,.516,.24),clamp(fold))
      else if(zone==='chest')lt.lerp(V(.064,.398,.212),clamp(fold))
      else lt.x+=.175*balance
    }
  } else if (isClip) {
    lt.lerp(V(0.46, 0.26, -chestTwist * 0.40 - 0.08), sn(u * PI))
  }

  reach(left, _parentWorldQ, _parentWorldP, lt, lPole, lBase.x, lBase.y, lBase.z)
  // Align left hand naturally onto pommel when two-handing, otherwise relaxed wrist
  if (grip>0) {
    _foreWorldQ.copy(_parentWorldQ).multiply(left.arm.quaternion).multiply(left.fore.quaternion).invert()
    left.hand.rotation.set(.12,0,-.10)
    left.hand.quaternion.slerp(_armChainInv.copy(_offGrip).premultiply(_foreWorldQ),grip)
  } else {
    left.hand.rotation.set(0.12, 0, -0.10)
  }

  // ==========================================================================
  if(a.skeleton){
    a.neck.quaternion.identity().slerp(head.quaternion,.32)
    head.quaternion.premultiply(a.neck.quaternion.clone().invert())
    for(const l of limbs){
      const q=l.clav.quaternion
      l.arm.position.sub(l.clav.position)
      q.setFromEuler(_euler.set(0,-l.s*l.arm.position.z*.98,l.s*l.arm.position.y*.9))
      const inv=q.clone().invert()
      l.arm.position.applyQuaternion(inv)
      l.arm.quaternion.premultiply(inv)
      const curl=l.s===-1?.035:.12+.22*Math.max(grip,run)
      l.digits.forEach((chain,i)=>chain.forEach((b,j)=>b.rotation.z=-l.s*curl*(j===0?.4:.75)*(i===4?.5:1)))
    }
  }
  // Real-Time Pose Crossfade (smooth slerp across action transitions)
  // ==========================================================================
  if(action==='guard'&&(live?.block!=null||live?.bracing))st.blendT=1
  if (isRealtime && st.blendT < 1) {
    st.blendT = Math.min(1, st.blendT + dt / st.blendDur)
    const alpha = reaction ? .13+.87*smooth(st.blendT) : smooth(st.blendT)
    hip.position.lerpVectors(st.prevHipPos, hip.position, alpha)
    for (let i = 0; i < st.nodes.length; i++) {
      st.nodes[i].quaternion.slerp(st.prevQuats[i],1-alpha)
    }
    for (let i = 0; i < limbs.length; i++) {
      limbs[i].arm.position.lerpVectors(st.prevArmPos[i], limbs[i].arm.position, alpha)
    }
  }

  // ==========================================================================
  if(a.skeleton||reaction){
    if(action==='storm'||action==='hook')hip.position.y+=.038*sn(PI*u)**.5
    const advance=strike?transfer(u+.415-beatOf(action),2):null
    plant(a,st,action,u,phase,run,live,(live?.airHeight ?? 0) > 0,advance,reaction)
  }
  // Secondary Cloth Inertia (Natural Coat Draping + Spring-Damped Scarf)
  // ==========================================================================
  const curYaw = hipYaw + stormSpin + chestTwist * 0.6 + (live?a.root.rotation.y:0)
  if (isRealtime) {
    const turn=curYaw-st.prevYaw
    const yawDelta = clamp(Math.atan2(sn(turn),cs(turn)), -.8, .8) / dt
    const hipYDelta = clamp(hip.position.y - st.prevHipY, -0.3, 0.3) / dt
    const targetWhip = clamp(-yawDelta * 0.08, -1.0, 1.0)
    const targetBounce = clamp(-hipYDelta * 0.20, -0.45, 0.45)
    st.whipVel += ((targetWhip - st.whipAngle) * 42 - st.whipVel * 8.5) * dt
    st.whipAngle = clamp(st.whipAngle + st.whipVel * dt, -1.1, 1.1)
    st.bounceVel += ((targetBounce - st.bounceVal) * 38 - st.bounceVel * 7.8) * dt
    st.bounceVal = clamp(st.bounceVal + st.bounceVel * dt, -0.5, 0.5)
  }
  st.prevYaw = curYaw
  st.prevHipY = hip.position.y

  for (const panel of flaps) {
    const {a:angle}=panel
    const front = cs(angle),
      side = sn(angle),
      leg = limbs[side < 0 ? 0 : 1].thigh.rotation.x
    // Clamp front flap tilt so it drapes smoothly over the knee instead of sticking out like cardboard!
    let fx =
      -0.08 * front +
      0.032 * sn(time * 3.4 + angle) +
      Math.min(0, leg * 0.62) * Math.max(0, front) +
      Math.max(0, leg * 0.62) * Math.max(0, -front) +
      (0.46 * run + 0.56 * dash + 0.18 * jump) * (1 - front) * 0.52 +
      st.bounceVal * 0.18
    fx -= 0.22 * downBlend * Math.max(0, -front)
    const fz=side*(.055+.11*crouch+.04*run)+st.whipAngle*.14*front
    const fy=.05*sn(phase+angle)*run+st.whipAngle*.31
    drape(panel,clamp(fx,-.86,.75),fy,fz,isRealtime?dt:0,fold,run+dash,st.bounceVal)
    if(panel.hem&&action!=='fall')hemContact(panel,hip)
  }

  const slashWhip = reaction ? .61*reaction.arm : isClip ? sn(u * PI) * (action === 'storm' ? 1.3 : 0.72) : 0
  const air = Math.max(run, dash, jump, slashWhip, Math.abs(st.whipAngle) * 0.6)
  tails.forEach((chain, i) =>
    chain.forEach((r, j) => {
      const waveLag = time * 5.7 + air * 1.25 - j * 0.78 + i * 1.1
      r.rotation.set(
        j === 0
          ? -0.18 - lean * 0.65 + 0.18 * air + st.bounceVal * 0.32
          : j === 1
            ? -0.36 * (1 - air * 0.80) + st.bounceVal * 0.16
            : (0.10 + 0.07 * air) * sn(waveLag) + 0.015,
        j === 0
          ? 0.76 - 0.54 * air - i * 0.32 + st.whipAngle * 0.62 + (0.65 + i * 0.4) * downBlend
          : (0.08 + 0.05 * air) * cs(waveLag * 0.85) + st.whipAngle * (0.11 - j * 0.008),
        j === 0 ? 0.90 + i * 0.46 : (0.09 + 0.05 * air) * sn(waveLag * 0.9),
      )
      if(roll){
        r.rotation.x=mix(r.rotation.x,j===0?.46:.14,fold)
        r.rotation.y=mix(r.rotation.y,j===0?1.1:.37,fold)
        r.rotation.z=mix(r.rotation.z,j===0?.25:.06,fold)
      }
    }),
  )
}





