import {T,V,clamp} from './mesh.js'

// The pale bevel of the model and the cutting edge share these ten facets.
// Neither the grip nor the guard belongs to the damaging part of the sword.
export const bladeSteps=10
export const bevel=(t,u)=>.045*t*t-.04*u*(1-t**13)
export const bladeZ=t=>.185+1.14*t
const edgePoints=Array.from({length:bladeSteps+1},(_,i)=>{
  const t=i/bladeSteps
  return V(0,bevel(t,1),bladeZ(t))
})
const parts=[]
function capsule(bone,zone,side,radius,a,b){
  parts.push({bone,zone,side,radius,a,b})
}
// Positions are metres in bone space. No hat, tassels, sleeves beyond
// the wrists, carried sword, scabbard or trailing fabric.
capsule('Head','head',0,.096,[0,.064,.021],[0,.136,.006])
capsule('Chest','head',0,.061,[0,.274,0],[0,.353,.009])
capsule('Chest','chest',0,.129,[-.077,.135,.009],[.077,.135,.009])
capsule('Chest','chest',0,.108,[-.059,.047,.005],[.059,.047,.005])
capsule('Spine','abdomen',0,.105,[0,.06,0],[0,.184,0])
capsule('Hips','abdomen',0,.106,[-.052,-.004,0],[.052,-.004,0])
for(const side of [-1,1]){
  const arm='Arm_'+side,fore='Forearm_'+side,leg=side<0?'Thigh_R':'Thigh_L'
  capsule(arm,'arm',side,.093,[side*.009,-.021,0],[side*.012,-.092,0])
  capsule(arm,'arm',side,.061,[0,-.113,0],[0,-.307,0])
  capsule(fore,'arm',side,.056,[0,0,0],[0,-.17,0])
  capsule(fore,'arm',side,.044,[0,-.17,0],[0,-.287,0])
  capsule('Hand_'+side,'arm',side,.048,[0,-.023,0],[0,-.084,0])
  capsule(leg,'leg',side,.085,[0,-.024,0],[0,-.265,.005])
  capsule(leg,'leg',side,.068,[0,-.26,0],[0,-.444,.014])
  capsule('Shin_'+side,'leg',side,.069,[0,-.013,.018],[0,-.207,0])
  capsule('Shin_'+side,'leg',side,.049,[0,-.2,0],[0,-.424,0])
  capsule('Boot_'+side,'leg',side,.049,[0,-.025,-.022],[0,-.027,.114])
}
export const volumes=parts
export const labels={head:'头部',chest:'胸部',abdomen:'腹部',arm:'臂',leg:'腿'}
export function partName(zone,side){
  return (side<0?'右':side>0?'左':'')+labels[zone]
}

const ab=V(),cd=V(),ac=V(),p=V(),q=V()
// Closest points of finite segments, including parallel and point cases.
function separation(a,b,c,d){
  ab.subVectors(b,a);cd.subVectors(d,c);ac.subVectors(a,c)
  const e=ab.lengthSq(),g=cd.lengthSq(),k=ab.dot(cd),m=ab.dot(ac),n=cd.dot(ac)
  const det=e*g-k*k
  let s=det>1e-14?clamp((k*n-m*g)/det):0
  let t=g>1e-14?clamp((k*s+n)/g):0
  if(e>1e-14)s=clamp((k*t-m)/e)
  if(g>1e-14)t=clamp((k*s+n)/g)
  p.copy(a).addScaledVector(ab,s)
  q.copy(c).addScaledVector(cd,t)
  return p.distanceTo(q)
}
const a=V(),b=V(),c=V(),d=V(),da=V(),db=V(),dc=V(),dd=V()
// Advance by a conservative lower bound on the time to contact. The maximum
// relative speed of two linearly moving segments occurs at an endpoint pair.
// The 0.15 mm tolerance only handles grazing convergence.
export function sweepPair(a0,b0,a1,b1,c0,d0,c1,d1,r,lo=0,hi=1){
  for(const axis of axes){
    const l=Math.min(a0[axis],b0[axis],a1[axis],b1[axis])
    const h=Math.max(a0[axis],b0[axis],a1[axis],b1[axis])
    if(h+r<Math.min(c0[axis],d0[axis],c1[axis],d1[axis]) ||
       l-r>Math.max(c0[axis],d0[axis],c1[axis],d1[axis]))return null
  }
  da.subVectors(a1,a0);db.subVectors(b1,b0)
  dc.subVectors(c1,c0);dd.subVectors(d1,d0)
  const speed=Math.sqrt(Math.max(da.distanceToSquared(dc),da.distanceToSquared(dd),
    db.distanceToSquared(dc),db.distanceToSquared(dd)))
  let time=lo
  for(let i=0;i<48&&time<=hi+1e-9;i++){
    a.lerpVectors(a0,a1,time);b.lerpVectors(b0,b1,time)
    c.lerpVectors(c0,c1,time);d.lerpVectors(d0,d1,time)
    const gap=separation(a,b,c,d)-r
    if(gap<=.00015){
      const u=clamp(a.distanceTo(p)/Math.max(.00001,a.distanceTo(b)))
      const v=clamp(c.distanceTo(q)/Math.max(.00001,c.distanceTo(d)))
      const velocity=da.clone().lerp(db,u).sub(dc.lerp(dd,v))
      return {time,point:p.clone(),other:q.clone(),velocity}
    }
    if(speed<1e-9)break
    time+=gap/speed
  }
  return null
}

function frame(joints){
  return {p:V(),q:new T.Quaternion(),root:V(),body:parts.map(()=>[V(),V()]),
    joints:joints.map(()=>({p:V(),q:new T.Quaternion()}))}
}
export function createRig(actor){
  const nodes=parts.map(part=>actor.root.getObjectByName(part.bone))
  const joints=[...new Set([...nodes,actor.body,actor.neck,...actor.limbs.map(l=>l.clav)].filter(Boolean))]
  return {actor,nodes,joints,scale:V(),previous:frame(joints),current:frame(joints),last:-2}
}
export function record(rig,tick){
  if(rig.last===tick)return
  const {actor,nodes,scale,joints}=rig
  const next=rig.previous
  rig.previous=rig.current
  rig.current=next
  actor.root.updateMatrixWorld(true)
  next.root.copy(actor.root.position)
  for(let i=0;i<joints.length;i++){
    next.joints[i].p.copy(joints[i].position)
    next.joints[i].q.copy(joints[i].quaternion)
  }
  actor.sword.matrixWorld.decompose(next.p,next.q,scale)
  for(let i=0;i<nodes.length;i++){
    const m=nodes[i].matrixWorld,pair=next.body[i],part=parts[i]
    pair[0].fromArray(part.a).applyMatrix4(m)
    pair[1].fromArray(part.b).applyMatrix4(m)
  }
  if(rig.last!==tick-1){
    const prev=rig.previous
    prev.root.copy(next.root)
    for(let i=0;i<joints.length;i++){
      prev.joints[i].p.copy(next.joints[i].p)
      prev.joints[i].q.copy(next.joints[i].q)
    }
    prev.p.copy(next.p);prev.q.copy(next.q)
    for(let i=0;i<nodes.length;i++)for(let j=0;j<2;j++)prev.body[i][j].copy(next.body[i][j])
  }
  rig.last=tick
}

// Hold the subframe that actually touched. Keep the simulation root and
// clocks intact. Move the small remainder of root travel into the hips.
export function holdAt(rig,t,grip=false){
  const {actor,previous:l,current:r,joints}=rig
  const {root,hip,limbs}=actor
  for(let i=0;i<joints.length;i++){
    joints[i].position.lerpVectors(l.joints[i].p,r.joints[i].p,t)
    joints[i].quaternion.slerpQuaternions(l.joints[i].q,r.joints[i].q,t)
  }
  hip.position.add(l.root.clone().sub(r.root).multiplyScalar(1-t)
    .applyQuaternion(root.quaternion.clone().invert()).divide(root.scale))
  // The edge was swept as a rigid curve. Reconcile small FK interpolation
  // differences at the wrists and preserve both palm sockets in a cleave.
  const rot=l.q.clone().slerp(r.q,t),pos=l.p.clone().lerp(r.p,t)
  for(const limb of limbs){
    if(limb.s>0&&!grip)continue
    const hand=limb.hand
    hand.quaternion.copy(hand.parent.getWorldQuaternion(new T.Quaternion()).invert()).multiply(rot)
    const desired=V(-limb.s*.006,.062,limb.s<0?-.006:-.178)
      .multiply(root.scale).applyQuaternion(rot).add(pos)
    const parent=limb.arm.parent
    const actual=hand.getWorldPosition(V())
    limb.arm.position.add(parent.worldToLocal(desired).sub(parent.worldToLocal(actual)))
  }
}
const frameA=edgePoints.map(()=>V()),frameB=edgePoints.map(()=>V())
const rotation=new T.Quaternion(),origin=V(),seg=[V(),V(),V(),V()]
const axes=['x','y','z']
function edgeAt(rig,time,out){
  const {previous,current,scale}=rig
  rotation.slerpQuaternions(previous.q,current.q,time)
  origin.lerpVectors(previous.p,current.p,time)
  for(let i=0;i<out.length;i++)out[i].copy(edgePoints[i]).multiply(scale).applyQuaternion(rotation).add(origin)
}
export function traceBody(weapon,target,lo=0,hi=1){
  if(hi<lo)return null
  // Subdivide the actual rotation, not just a chord joining two tip samples.
  const steps=Math.max(1,Math.ceil((hi-lo)*weapon.previous.q.angleTo(weapon.current.q)/.12))
  let left=frameA,right=frameB
  edgeAt(weapon,lo,left)
  for(let j=0;j<steps;j++){
    const start=lo+(hi-lo)*j/steps,end=lo+(hi-lo)*(j+1)/steps
    edgeAt(weapon,end,right)
    let best=null
    for(let i=0;i<parts.length;i++){
      const part=parts[i],from=target.previous.body[i],to=target.current.body[i]
      const r=part.radius*target.actor.root.scale.y+.003*weapon.scale.x
      for(let k=0;k<2;k++){
        seg[k].lerpVectors(from[k],to[k],start)
        seg[k+2].lerpVectors(from[k],to[k],end)
      }
      for(let k=0;k<bladeSteps;k++){
        const hit=sweepPair(left[k],left[k+1],right[k],right[k+1],...seg,r,0,best?.time??1)
        if(hit&&(!best||hit.time<best.time)){
          best=hit;best.zone=part.zone;best.side=part.side;best.bone=part.bone
        }
      }
    }
    if(best){
      best.time=start+(end-start)*best.time
      best.velocity.normalize()
      return best
    }
    const swap=left;left=right;right=swap
  }
  return null
}


// The deflect pose brings the two steel flats together. Reject guards
// outside the actual length of either blade, even within the warning ring.
export function steelCrossing(a,b){
  const a0=a.base.getWorldPosition(V()),a1=a.tip.getWorldPosition(V())
  const b0=b.base.getWorldPosition(V()),b1=b.tip.getWorldPosition(V())
  const gap=separation(a0,a1,b0,b1)
  return gap<.009*(a.root.scale.y+b.root.scale.y) ? p.clone().lerp(q,.5) : null
}
