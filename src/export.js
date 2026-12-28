import {jumpHeight} from './mechanics.js'
import { T } from './mesh.js'
import { warrior } from './warrior.js'
import { pose, duration } from './motion.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import fs from 'node:fs'
globalThis.FileReader = class {
  readAsArrayBuffer(b) {
    b.arrayBuffer().then((a) => {
      this.result = a
      this.onloadend?.()
    })
  }
  readAsDataURL(b) {
    b.arrayBuffer().then((a) => {
      this.result = 'data:' + b.type + ';base64,' + Buffer.from(a).toString('base64')
      this.onloadend?.()
    })
  }
}
async function main() {
  fs.mkdirSync('../outputs', { recursive: true })
  let a = warrior(),
    nodes = [],
    animations = []
  a.root.traverse((o) => {
    if(o.isSkinnedMesh&&!o.material.isMeshBasicMaterial)o.material=new T.MeshStandardMaterial({vertexColors:true,side:o.material.side,roughness:.69})
    if ((o.isGroup||o.isBone) && o.name) nodes.push(o)
  })
  const rest=nodes.map(o=>[o.position.clone(),o.quaternion.clone()])
  for (let [name, length] of Object.entries(duration)) {
    let times = [],
      tracks = [],
      samples = nodes.map(() => []),
      pos = [],
      shoulders = a.limbs.map(()=>[]), n = Math.ceil(60 * length)
    // Pre-roll the springs for seamless locomotion loops.
    if(name==='run'||name==='idle'){
      pose(a,0,name,0)
      for(let i=1;i<=n;i++)pose(a,i*length/n,name,i/n)
    }
    for (let i = 0; i <= n; i++) {
      let u = i / n,
        t = u * length
      if(name==='run'||name==='idle'){
        if(i)pose(a,length+t,name,u)
      }else pose(a,t,name,u)
      times.push(t)
      a.root.position.y = name === 'jump' ? jumpHeight(u) : 0
      samples.forEach((s, k) => s.push(...nodes[k].quaternion.toArray()))
      pos.push(...a.hip.position.toArray());a.limbs.forEach((l,k)=>shoulders[k].push(...l.arm.position.toArray()))
    }
    if(name==='run'||name==='idle'){
      for(const values of [...samples,...shoulders,pos]){
        const size=values.length/(n+1)
        for(let j=0;j<size;j++)values[n*size+j]=values[j]
      }
    }
    a.limbs.forEach((l,k)=>tracks.push(new T.VectorKeyframeTrack(l.arm.name+'.position',times,shoulders[k])))
    tracks.push(new T.VectorKeyframeTrack('Hips.position', times, pos))
    if (name === 'jump')
      tracks.push(
        new T.VectorKeyframeTrack(
          'ShenYan.position',
          times,
          times.flatMap((t) => [0, jumpHeight(t/length), 0]),
        ),
      )
    nodes.forEach((o, k) =>
      tracks.push(new T.QuaternionKeyframeTrack(o.name + '.quaternion', times, samples[k])),
    )
    animations.push(new T.AnimationClip(name, length, tracks).optimize())
  }
  nodes.forEach((o,i)=>{o.position.copy(rest[i][0]);o.quaternion.copy(rest[i][1])}); a.root.updateMatrixWorld(true)
  const data = await new GLTFExporter().parseAsync(a.root, { binary: true, animations, trs: true })
  fs.writeFileSync('../outputs/沈砚.glb', Buffer.from(data))
  const buf = Buffer.from(data),
    j = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
  console.log(
    'nodes',
    j.nodes.length,
    'meshes',
    j.meshes.length,
    'clips',
    j.animations.map((o) => o.name),
    'bytes',
    data.byteLength,
  )
}
main()
