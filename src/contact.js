import {T,V,clamp,PI} from './mesh.js'
import {isStroke} from './combat.js'

// Project onto the actual cutting edge at contact. For targets near the
// outside of the frost arc, use the surface of the target instead of drawing
// sparks in empty air by the hilt. Gameplay range is unchanged.
const base=V(),tip=V(),edge=V(),to=V(),right=V(),cross=V(),other=V()
export function contactPoint({a,b,skill,dir,counter}) {
  const scale=b.o.scale.y
  const point=b.p.clone().addScaledVector(dir,-.155*scale)
  point.y+=1.13*scale
  if(!isStroke(skill)&&!counter)return point
  a.a.base.getWorldPosition(base)
  a.a.tip.getWorldPosition(tip)
  edge.subVectors(tip,base)
  const amount=clamp(to.subVectors(point,base).dot(edge)/Math.max(.001,edge.lengthSq()))
  to.copy(base).addScaledVector(edge,amount)
  if(counter){
    // Closest points between the two finite blade segments. Clamping also
    // handles a strike that just grazes a blade tip or runs parallel.
    b.a.base.getWorldPosition(other)
    cross.subVectors(b.a.tip.getWorldPosition(to),other)
    const r=right.subVectors(base,other)
    const e=edge.lengthSq(), g=cross.lengthSq(), k=edge.dot(cross)
    const d=edge.dot(r), h=cross.dot(r)
    let s=clamp((k*h-g*d)/Math.max(.0001,e*g-k*k))
    const t=clamp((k*s+h)/Math.max(.0001,g))
    s=clamp((k*t-d)/Math.max(.0001,e))
    return point.copy(base).addScaledVector(edge,s).lerp(other.addScaledVector(cross,t),.37)
  }
  right.set(dir.z,0,-dir.x)
  point.addScaledVector(right,clamp(edge.subVectors(to,point).dot(right),-.122,.122)*scale)
  point.y=clamp(to.y,b.p.y+.77*scale,b.p.y+1.53*scale)
  return point
}

// A few tapered glints in a shared mesh stay visible on the contact frame,
// before the existing particle simulation advances out of hit-stop.
export function glints(scene) {
  const geometry=new T.BufferGeometry(),xyz=[],rgb=[]
  const gold=new T.Color(0xffac52),white=new T.Color(0xfff9e5)
  for(let i=0;i<16;i++){
    const a=i<2?PI*i:2.4*i+.08
    const dx=Math.cos(a),dy=Math.sin(a),z=Math.sin(i*1.37)*.15
    const r=i<2?.56:i<6?.232:.13+(i%4)*.056
    const w=i<2?.021:.006+.002*(i%3)
    const d=i<6?0:.082
    const angle=i<2?.22:(i%2?1.06:-.46)
    const c=Math.cos(angle),s=Math.sin(angle)
    xyz.push((dx*d-dy*w)*c,dy*d+dx*w,(dx*d-dy*w)*s,
      (dx*d+dy*w)*c,dy*d-dx*w,(dx*d+dy*w)*s,dx*r*c,dy*r,z+dx*r*s)
    rgb.push(...white.toArray(),...white.toArray(),...gold.toArray())
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const pool=Array.from({length:4},()=>{
    const m=new T.Mesh(geometry,new T.MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
      blending:T.AdditiveBlending,toneMapped:false
    }))
    m.visible=false;m.renderOrder=5
    scene.getObjectByName('FX').add(m)
    return {m,t:0}
  })
  let next=0
  return {
    show(point,event){
      const {dir,skill,heavy,counter}=event
      const slot=pool[next++%pool.length],m=slot.m
      slot.t=0
      slot.life=counter?.137:heavy?.112:.081
      slot.size=counter?1.34:heavy?1.21:.91
      m.position.copy(point)
      m.rotation.set(0,Math.atan2(dir.x,dir.z),counter?.8:skill==='cleave'?1.53:skill==='return'?.23:-.22,'YXZ')
      m.material.color.set(counter?0xffef9d:event.b.type?0xffe1a6:0xff875d)
      m.material.opacity=1
      m.scale.setScalar(slot.size)
      m.visible=true
    },
    tick(dt){
      for(const s of pool){
        if(!s.m.visible)continue
        s.t+=dt
        const u=clamp(s.t/s.life)
        s.m.scale.setScalar(s.size*(1+u*.55))
        s.m.material.opacity=(1-u)**2
        if(u===1)s.m.visible=false
      }
    },
    clear(){for(const s of pool)s.m.visible=false}
  }
}
