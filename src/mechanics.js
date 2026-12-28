import {T,V,PI,TAU,clamp,smooth,mix} from './mesh.js'
import {tumble,impact} from './kinetics.js'

export function curve(data,t,k){
  const p=clamp(t)*(data.length-1),i=Math.min(data.length-2,Math.floor(p))
  return mix(data[i][k],data[i+1][k],p-i)
}
export const rollTravel=u=>3.20*curve(tumble,u,5)
export const flight=.78
export const jumpHeight=u=>{const v=clamp(u/flight);return 5.28*v*(1-v)}
export const landing=(u,k)=>curve(impact,u,k)
export const pace=6.22, period=.56
const down=V(0,-1,0), Y=V(0,1,0)
const hipQ=new T.Quaternion(),axis=V(),pole=V(),upper=V(),lower=V(),q=new T.Quaternion(),p=V()
const qa=new T.Quaternion(),qb=new T.Quaternion(),qc=new T.Quaternion()
const L=.445,M=.435,sole=.075

// In root coordinates, build a knee hinge with a forward / outward pole.
// Directing both segments by the same plane also fixes shin twist at push-off.
function solveLeg(l,hip,target,yaw,pitch,weight,tuck){
  p.copy(l.thigh.position).applyQuaternion(hip.quaternion).add(hip.position)
  axis.subVectors(target,p)
  const d=clamp(axis.length(),.145,L+M-.003)
  axis.normalize()
  pole.set(.22*l.s,tuck,1-.64*tuck).addScaledVector(axis,-pole.dot(axis)).normalize()
  const cos=(d*d+L*L-M*M)/(2*L*d)
  upper.copy(axis).multiplyScalar(cos).addScaledVector(pole,Math.sqrt(Math.max(0,1-cos*cos)))
  lower.copy(axis).multiplyScalar(d).addScaledVector(upper,-L).normalize()
  // Local X is the hinge axis. Use a small natural toe-out on each side.
  const x=p.crossVectors(upper,lower).normalize()
  const z=pole.crossVectors(x,upper).negate()
  q.setFromRotationMatrix(frame.makeBasis(x,upper.negate(),z))
  qa.copy(hip.quaternion).invert().multiply(q)
  qb.setFromAxisAngle(X,Math.acos(clamp((d*d-L*L-M*M)/(2*L*M),-1,1)))
  qc.copy(q).multiply(qb).invert().multiply(q.setFromAxisAngle(Y,yaw)).multiply(q.setFromAxisAngle(X,pitch))
  l.thigh.quaternion.slerp(qa,weight)
  l.shin.quaternion.slerp(qb,weight)
  l.foot.quaternion.slerp(qc,weight)
}
const frame=new T.Matrix4(),X=V(1,0,0)
const aim=V(),fk=V(),pin=V()

export function plant(a,st,action,u,phase,run,live,air,progress,reaction){
  const {hip,limbs,root}=a
  const rolling=action==='roll',strike=progress!==null
  const airborne=action==='jump'?smooth(u/.075)*(1-smooth((u-.66)/.12)):0
  const release=rolling?smooth((u-.133)/.115)*(1-smooth((u-.684)/.046)):
    action==='fall'?smooth(u/.32):action==='storm'?smooth(u/.15)*(1-smooth((u-.82)/.18)):
    action==='hook'?smooth(u/.13)*(1-smooth((u-.75)/.24)):airborne
  const gait=action==='run'||action==='idle'?run:0
  const weight=(1-release)*(live&&air&&action!=='jump'?0:1)
  const plantedTransition=((strike||reaction||action==='guard')&&st.from==='idle'||action==='idle'&&
    ['cut','return','cleave','guard','hurt'].includes(st.from))&&(!live||live.walk<.03)
  const blend=plantedTransition||action==='jump'||live?.landing<1&&action==='idle'?weight:weight*smooth(st.blendT)
  let maxHeight=1
  for(const l of limbs){
    const side=l.s
    const c=l.contact??={goal:V(),anchor:V(),locked:false}
    if(!blend){c.locked=false;continue}
    // Signed phase around mid-stance; the sole travels exactly opposite the root.
    const theta=phase+(side===1?0:PI)
    const t=((theta%TAU)+TAU)%TAU-PI
    const dist=Math.abs(t)
    const swing=smooth((dist-.62)/.90)
    const stanceZ=-t*pace*period/TAU
    let lift=0,z=side*.142,x=side*.18,pitch=0,yaw=side*.15-.09
    if(rolling){
      // The first heel catches under the body. The second boot steps
      // through while the last bit of root travel is being absorbed.
      if(u>.5){
        const first=side===-1
        const settle=smooth((u-.69)/(first?.078:.16))
        z+=rollTravel(1)-rollTravel(u)
        z=mix(first?.52:.42,z,settle)
        lift=(first?.264:.414)*(1-settle)
        pitch=-(first?.55:.92)*(1-smooth((u-.699)/(first?.067:.103)))
      }else {
        z-=rollTravel(Math.min(.135,u))
        lift=side>0?.08*smooth((u-.055)/.13):0
      }
    }
    if(reaction&&live?.reaction?.origin){
      // Solve each catch step in world space. Releasing a hard foot pin
      // repeatedly during a strong impulse used to pull the boot in jumps.
      const {origin,landing,start}=live.reaction
      const elapsed=st.lastTime-start
      const back=side<0
      const hard=reaction.heavy
      const t0=back?.009:hard?.044:.088
      const t1=back?(hard?.198:.137):(hard?.287:.222)
      const step=smooth((elapsed-t0)/(t1-t0))
      const arc=Math.sin(PI*step)
      const settle=smooth((u-.72)/.28)
      pin.lerpVectors(origin,landing,step).sub(root.position).applyQuaternion(q.copy(root.quaternion).invert())
      x+=pin.x*(1-settle)+side*arc*.039
      z+=pin.z*(1-settle)
      lift=arc*(back?.095:.064)*(hard?1:.76)
      pitch=arc*(back?.19:-.13)
      yaw+=step*(1-settle)*reaction.side*.21
    }else if(reaction){
      // Brace the near leg, then take an asymmetric step to catch the
      // retreat. Heavy blows put the rear sole farther behind the pelvis.
      const back=side<0
      const step=back?smooth((u-.025)/.32):smooth((u-.286)/.41)
      const amount=reaction.heavy?.24:.14
      const plant=1-smooth((u-.61)/.39)
      const catchStep=amount*(step-(back?.22:.66))*plant
      x+=reaction.side*catchStep
      z+=reaction.front*catchStep
      lift=(back?.091:.055)*Math.sin(PI*step)*(reaction.heavy?1:.76)
      pitch=(back?.19:-.13)*Math.sin(PI*step)
      yaw+=reaction.side*.21*plant
    }
    const local=reaction?.local
    if(local?.zone==='leg'){
      if(side===local.limb){
        // Unload the struck knee, dorsiflex the boot and catch the step.
        lift+=.162*local.shock+.082*local.turn
        z+=.112*local.turn-.046*local.fold
        x+=side*.052*local.shock
        pitch+=.282*local.turn
        yaw+=side*.17*local.shock
      }else{
        lift*=1-.65*clamp(local.load)
        x+=side*.032*local.balance
      }
    }
    if(strike){
      const front=side===1
      const beat=action==='cleave'?.56:.432
      const step=front?smooth((u-beat+.28)/.276):smooth((u-beat+.087)/.294)
      const travel=live?.travel??.71
      // A short step braces in place rather than reaching through the target.
      const effort=.44+.56*clamp(travel/.71)
      lift=effort*(front?.098:.085)*Math.sin(step*PI)
      z+=travel*(step-progress)+side*(1-effort)*.178*Math.sin(PI*step)
      x+=side*(1-effort)*.064*Math.sin(PI*step)
      pitch=(front?-.10:.25)*Math.sin(step*PI)
    }
    if(gait>0){
      // Keep the original captured heel recovery in flight. Fade to contact
      // over a tangent-matched interval at either end of the support window.
      hipQ.copy(hip.quaternion).multiply(l.thigh.quaternion)
      fk.copy(l.thigh.position).applyQuaternion(hip.quaternion).add(hip.position)
       .addScaledVector(p.copy(down).applyQuaternion(hipQ),L)
      hipQ.multiply(l.shin.quaternion)
      fk.addScaledVector(p.copy(down).applyQuaternion(hipQ),M)
      const stride=mix(clamp(stanceZ,-.435,.435),.64*fk.z+.36*.54*Math.sin(theta),swing)
      z=mix(z,stride,gait)
      x=mix(x,side*.105,gait)
      yaw=mix(yaw,side*.055,gait)
      pitch=swing*gait*mix(.84,-.10,smooth((Math.sin(theta)+.34)/.97))
      const heel=.12+.22*Math.max(0,Math.cos(theta+.36))
      lift=gait*swing*(.73*heel+.27*clamp(fk.y-sole,.09,.39))
      l.toe.rotation.x*=swing
    }
    aim.set(x,sole+lift+Math.max(0,.17*Math.sin(pitch),-.073*Math.sin(pitch)),z)
    const contact=live&&!reaction&&root.scale.y===1&&blend>.85&&!air&&(gait>.35&&live.driving?dist<.62:gait<.03&&lift<.001)
    // As the actor brakes, transfer weight to the supporting boot before
    // bringing it back to the stance, rather than sliding it across the floor.
    if(live&&action==='idle'&&!live.driving&&st.pinAction===action&&c.locked&&gait>.03){
      const support=smooth((gait-.03)/.38)
      pin.copy(c.anchor).sub(root.position).applyQuaternion(q.copy(root.quaternion).invert())
      if(pin.distanceTo(aim)<.43){
        aim.lerp(pin,support)
        aim.y+=.058*Math.sin(support*PI)
        lift=aim.y-sole
      }
    }
    if(contact){
      if(st.pinAction!==action)c.locked=false
      if(!c.locked){
        c.locked=true
        c.anchor.copy(aim).applyQuaternion(root.quaternion).add(root.position)
        c.yaw=root.rotation.y+yaw
      }
      pin.copy(c.anchor).sub(root.position).applyQuaternion(q.copy(root.quaternion).invert())
      const delta=pin.distanceTo(aim),angle=c.yaw-root.rotation.y
      const turn=Math.atan2(Math.sin(angle),Math.cos(angle))
      if(delta<.165&&Math.abs(turn)<.59){
        aim.copy(pin);yaw+=turn
      }else c.locked=false
    }
    if(!contact&&(live?.driving||action!=='idle'||gait<=.03))c.locked=false
    c.goal.copy(aim);c.yawLocal=yaw;c.pitch=pitch
    p.copy(l.thigh.position).applyQuaternion(hip.quaternion)
    const horiz=(p.x+hip.position.x-aim.x)**2+(p.z+hip.position.z-aim.z)**2
    maxHeight=Math.min(maxHeight,aim.y-p.y+Math.sqrt(Math.max(.16,(L+M-.009)**2-horiz)))
  }
  st.pinAction=action
  if(!blend)return
  hip.position.y=mix(hip.position.y,Math.min(hip.position.y,maxHeight),blend)
  for(const l of limbs){
    const c=l.contact
    solveLeg(l,hip,c.goal,c.yawLocal,c.pitch,blend,rolling&&u>.5?1-smooth((u-.764)/.116):0)
  }
}

// Two-stage, underdamped cloth response. Fixed small substeps keep the hem
// stable during frame drops and at half speed. Each panel has its own mass.
export function drape(panel,x,y,z,dt,fold,drag,bounce){
  const {f,hem,a}=panel
  if(!hem){f.rotation.set(x,y,z);return}
  const state=panel.spring??=new Float64Array(8)
  const rear=(1-Math.cos(a))*.5,side=Math.sin(a)
  const stiffness=25-6*rear
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n
  function follow(k,target,w,damp){
    if(!dt){state[k]=target;state[k+1]=0;return target}
    for(let i=0;i<n;i++){
      state[k+1]+=((target-state[k])*w*w-2*damp*w*state[k+1])*h
      state[k]+=state[k+1]*h
    }
    return state[k]
  }
  const base=follow(0,x,stiffness,.77)
  const twist=follow(2,y,stiffness*.78,.67)
  const tip=follow(4,base+drag*rear*.24+bounce*.32,stiffness*.74,.56)
  const tail=follow(6,twist,stiffness*.71,.61)
  f.rotation.set(mix(.62*base+.38*x,-.95+.65*rear,fold),mix(twist,0,fold),mix(z,side*.24,fold))
  hem.rotation.set(mix(clamp((tip-base)*.92+.22*base,-.46,.59),-.91,fold),
    (tail-twist)*.64*(1-fold),side*(.035+Math.abs(tip-base)*.23+.22*fold))
}

// Constrain the outer hem against the stage using three samples per panel.
// Rotate about the waist instead of shortening or stretching the fabric.
const up=V(),upLocal=V(),rim=V(),lowest=V(),rotation=new T.Quaternion()
export function hemContact(panel,hip){
  const {length,a,f,hem}=panel
  const height=hip.position.y+f.position.y*(1-2*(hip.quaternion.x**2+hip.quaternion.z**2))
  if(height>length+.117)return
  up.copy(Y).applyQuaternion(q.copy(hip.quaternion).invert())
  const points=panel.edge??=[-.44,0,.44].map(r=>V(Math.sin(a+r)*.32,
    -length+.078*Math.abs(r),Math.cos(a+r)*.22-.076))
  // Work in hip space. A shallow safety margin keeps metallic piping clear.
  for(let pass=0;pass<2;pass++){
    let min=.012
    for(const edge of points){
      rim.copy(edge).sub(hem.position).applyQuaternion(hem.quaternion).add(hem.position).applyQuaternion(f.quaternion)
      const y=height+rim.dot(up)
      if(y<min){min=y;lowest.copy(rim)}
    }
    if(min>=.012)return
    const radius=lowest.length()
    const angle=Math.asin(clamp((.012-height)/radius,-1,1))-Math.asin(clamp((min-height)/radius,-1,1))
    upLocal.crossVectors(lowest,up).normalize()
    f.quaternion.premultiply(rotation.setFromAxisAngle(upLocal,Math.min(.62,angle)))
  }
}
