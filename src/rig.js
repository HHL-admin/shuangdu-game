import {T,V,clamp,smooth} from './mesh.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function bindHero(a){
 const {root,limbs,hip,chest,body,head}=a
 const bone=(p,name,...xyz)=>{let b=new T.Bone();b.name=name;b.position.set(...xyz);p.add(b);return b}
 // Replace the transform nodes with actual bones and keep animation references.
 const map=new Map()
 function convert(p){
   for(const ch of [...p.children]){
     if(!ch.isGroup||!ch.name)continue
     const b=bone(p,ch.name,...ch.position.toArray());b.quaternion.copy(ch.quaternion)
     map.set(ch,b);if(ch.children.length)b.add(...ch.children.slice());p.remove(ch);convert(b)
   }
 }
 convert(root)
 for(const obj of [a,...limbs,...a.flaps,...a.tails])for(const key in obj)if(map.has(obj[key]))obj[key]=map.get(obj[key])
 const neck=bone(a.chest,'Neck',0,.264,.002)
 neck.add(a.head);a.head.position.sub(neck.position)
 a.neck=neck
 for(const l of limbs){
   let s=l.s,side=s<0?'R':'L'
   l.clav=bone(a.chest,'Clavicle_'+side,s*.062,.199,0)
   l.clav.add(l.arm);l.arm.position.sub(l.clav.position)
   l.toe=bone(l.foot,'Toe_'+side,0,-.034,.082)
   l.digits=[]
   for(let i=0;i<5;i++){
     const name=['Index','Middle','Ring','Little','Thumb'][i]+'_'+side
     const b=i<4?bone(l.hand,name+'_1',0,-.068,.028-i*.019):bone(l.hand,name+'_1',-s*.018,-.036,.032)
     const c=bone(b,name+'_2',-s*(i<4?.022:.008),i<4?-.027:-.016,i<4?0:.007)
     const d=bone(c,name+'_3',s*(i<4?.008:-.004),i<4?-.005:-.009,i<4?0:.004)
     l.digits.push([b,c,d])
   }
 }
 a.sheath=root.getObjectByName('Scabbard')
 for(const [i,panel] of a.flaps.entries()){
   const length=.62-Math.cos(panel.a)*.165+(i%2)*.035
   panel.length=length
   panel.hem=bone(panel.f,'Hem_'+i,0,-length*.48,0)
 }
 root.updateMatrixWorld(true)
 let bones=[],meshes=[],batches=new Map()
 root.traverse(o=>{if(o.isBone)bones.push(o);if(o.isMesh)meshes.push(o)})
 const skel=new T.Skeleton(bones)
 for(let o of meshes){
   let parent=o.parent
   while(!parent.isBone)parent=parent.parent
   const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
   g.applyMatrix4(o.matrixWorld);g.deleteAttribute('uv')
   const pos=g.attributes.position,n=pos.count,idx=new Uint16Array(4*n),weights=new Float32Array(4*n)
   const inv=parent.matrixWorld.clone().invert(),p=V()
   const panel=a.flaps.find(panel=>panel.f===parent)
   const l=limbs.find(l=>[l.arm,l.fore,l.hand,l.thigh,l.shin,l.foot].includes(parent))
   for(let i=0;i<n;i++){
     p.fromBufferAttribute(pos,i).applyMatrix4(inv)
     let primary=parent,secondary=parent,w=0
     const blend=(b,t)=>{secondary=b;w=clamp(t)}
     if(panel){
       const v=-p.y/panel.length
       if(v<.22)blend(a.hip,.82*smooth(1-v/.22))
       else blend(panel.hem,smooth((v-.34)/.46))
     }else if(parent===a.body){
       if(p.y<.09)blend(a.hip,.68*smooth((.09-p.y)/.095))
       if(p.y>.15)blend(a.chest,.68*smooth((p.y-.15)/.125))
     }else if(parent===a.chest){
       if(p.y<.08)blend(a.body,.58*smooth((.08-p.y)/.105))
       if(p.y>.312){primary=neck;blend(a.head,.85*smooth((p.y-.312)/.052))}
       else if(p.y>.242)blend(neck,.82*smooth((p.y-.242)/.072))
       if(Math.abs(p.x)>.11&&p.y>.105&&p.y<.265)blend(limbs[p.x<0?0:1].clav,.7*smooth((Math.abs(p.x)-.11)/.11))
     }else if(l){
       const y=-p.y
       if(parent===l.arm||parent===l.thigh){
         const arm=parent===l.arm,len=arm?.325:.445
         if(y<(arm?.098:.115))blend(arm?l.clav:a.hip,(arm?.52:.54)*smooth(((arm?.098:.115)-y)/(arm?.138:.155)))
         if(y>len-.092)blend(arm?l.fore:l.shin,.48*smooth((y-len+.092)/.112))
       }else if(parent===l.fore||parent===l.shin){
         const arm=parent===l.fore,len=arm?.295:.435
         const rigidKnee=!arm&&p.z>.042&&y<.045
         const elbowGuard=arm&&p.z<-.026&&Math.abs(y)<.038
         if(elbowGuard)blend(l.arm,.48)
         else if(!rigidKnee&&y<(arm?.082:.072))blend(arm?l.arm:l.thigh,.48*smooth(((arm?.082:.072)-y)/(arm?.102:.092)))
         if(y>len-.052)blend(arm?l.hand:l.foot,.38*smooth((y-len+.052)/.068))
       }else if(parent===l.foot)blend(l.toe,smooth((p.z-.068)/.082))
       else if(parent===l.hand){
         if(y>.063&&p.z<.039){
           const finger=l.digits[clamp(Math.round((.028-p.z)/.019),0,3)]
           if(y<.079)blend(finger[0],smooth((y-.063)/.016))
           else{primary=finger[y>.096?1:0];blend(finger[y>.096?2:1],smooth(y>.096?(y-.096)/.009:(y-.079)/.017))}
         }else if(p.z>.03&&p.x*l.s<-.01){
           primary=l.digits[4][0];blend(l.digits[4][y>.056?2:1],smooth((y-.034)/.024))
         }
       }
     }
     idx[i*4]=bones.indexOf(primary);idx[i*4+1]=bones.indexOf(secondary)
     weights[i*4]=1-w;weights[i*4+1]=w
   }
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
   if(!batches.has(o.material))batches.set(o.material,[])
   batches.get(o.material).push(g);o.removeFromParent()
 }
 for(let [mat,parts] of batches){
   const mesh=new T.SkinnedMesh(mergeGeometries(parts),mat)
   mesh.name='Suit_'+root.children.length;mesh.frustumCulled=false;mesh.receiveShadow=true
   root.add(mesh);mesh.bind(skel,new T.Matrix4())
 }
 a.skeleton=skel
 return a
}
