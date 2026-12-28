import {clamp, mix, smooth} from './mesh.js'
import {curve} from './mechanics.js'
import curves from './combat-curves.js'

export const chain = ['cut','return','cleave']
export const beatOf = name => name === 'cleave' ? .56 : .432
// Meet steel before the attacking edge reaches the body.
export const bindAt = name => beatOf(name)-.05
export const isStroke = name => chain.includes(name)
export const comboLength = 100 / 60

// The preview uses the same anticipation, contact and follow-through as the
// player. Time spent on the contact pose is separate from animation time.
export function comboSample(u) {
  const f = clamp(u)*100
  const i = f < 25 ? 0 : f < 51 ? 1 : 2
  const name = chain[i], frame = f - [0,25,51][i]
  const strike = [13,13,25][i], hold = [2,2,4][i]
  const end = [25,26,49][i], release = [.795,.80,1][i], beat = beatOf(name)
  const t = frame < strike ? beat*frame/strike :
    mix(beat,release,clamp((frame-strike-hold)/(end-strike-hold)))
  return {name, t, i, holding: frame >= strike && frame <= strike+hold}
}

// Anticipate the next cut only after an attack has been buffered. These
// targets wind up the next stroke without moving the feet or resetting grip.
const gathers = {
  cut:[.392,.493,.161,.087, .353,.397,.395,1.69,.021,.705, .133,.083,.261,.241,-.156,.46],
  return:[-.375,-.303,.066,-.045, -.417,.389,.236,-1.497,.482,-.34, .083,.054,.22,.278,.295,.24],
  cleave:[-.231,-.165,.106,-.025, -.327,.234,.203,-1.14,-.064,-.123, .107,.016,.281,.18,.224,.104]
}
const zero = new Float64Array(16)

export function newStrokeState() {
  return {
    pose:zero.slice(), velocity:zero.slice(), previous:zero.slice(), tangent:zero.slice(),
    queue:0, link:false, name:null,
  }
}

// The blade path is in character coordinates. The pelvis and ribcage lead
// the weapon independently. Never interpolate two already-solved arm chains.
export function strokePose(state, name, u, dt, live, demo, newAction) {
  const s=state.stroke ??= newStrokeState()
  const heavy=name==='cleave', sign=name==='return'?-1:1
  const t0=beatOf(name)
  const contact = live ? live.contact : demo && u>=t0 ? {excess:0} : null
  const age = Math.max(0,u-(contact?.u??t0)-(contact?.excess||0))
  const phase=clamp(age/(heavy?.26:.30))
  const pulse=k=>contact?curve(curves.contact,phase,k):0
  const lag=pulse(1)*(heavy?.22:.30)
  const time=clamp(u-lag-(contact?.excess||0)*(1-smooth(phase)))
  const queued=demo ? name!=='cleave' : live?.queued
  const continuous=dt>0 && dt<.15
  if(newAction||!continuous||s.name!==name){
    s.link=continuous && s.name!==name && isStroke(state.lastAction)
      && (live?.linked || !!demo) && s.name===state.lastAction
    s.release=s.link&&s.name==='cleave'
    s.queue=0
    s.previous.set(s.pose)
    s.tangent.set(s.velocity)
    s.name=name
  }
  s.queue=demo&&queued?1:clamp(s.queue+(queued?1:-1)*Math.max(0,dt)/.058)
  const gather=smooth(s.queue)*smooth((u-(heavy?.78:.585))/(heavy?.135:.21))
  // A linked backhand is already on the far side. Skip its isolated
  // ready-to-backswing arc, keeping the blade moving up the same side.
  let cursor=time
  if(s.link && name==='return' && time<.255)cursor=.207+.048*(time/.255)**5
  if(s.link && heavy && time<.252)cursor=.105+.147*(time/.252)**1.714
  const span=heavy?.215:.235
  const weight=s.link?curve(curves.carry,u/span,0):1
  const prediction=s.link?curve(curves.carry,u/span,1)*span*(heavy?.74:.5):0
  for(let k=0;k<s.pose.length;k++){
    const old=s.pose[k]
    const next=mix(curve(curves[name],cursor,k),gathers[name][k],gather)
    const p=mix(s.previous[k],next,weight)+s.tangent[k]*prediction
    s.pose[k]=p
    s.velocity[k]=continuous&&!newAction?clamp((p-old)/dt,-8,8):0
  }
  s.brace=pulse(0)
  s.load=pulse(3)
  s.torsion=pulse(2)*sign
  s.time=time
  s.weight=weight
  return s
}

// Impact directions are transformed once, at contact, into the recipient's
// local frame. The chest leads the head, the loaded leg and the recovery step.
export function reactionPose(u, force) {
  const {side=0,front=-1,heavy=false,slash=1,counter=false}=force
  const power=counter?1.38:heavy?1.18:.87
  const response=k=>curve(curves.stagger,u,k)*power
  const hit=response(0),head=response(1),load=response(2),arm=response(3),hips=response(4)
  const twist=clamp(.52*side+.64*slash,-1,1)
  return {side,front,hit,head,load,arm,hips,twist,heavy}
}
