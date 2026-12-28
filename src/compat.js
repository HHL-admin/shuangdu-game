import {T, clamp, PI} from './mesh.js'

// CPU rendering path for machines without a working WebGL 2 context.
// Shares the scene, joint animation, hit timing, camera and controls with the GPU version.
export function canvasRenderer(){
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  if(!ctx) throw new Error('无法创建浏览器画布')
  const vp=new T.Matrix4(),mvp=new T.Matrix4(),instance=new T.Matrix4(),world=new T.Matrix4()
  const frustum=new T.Frustum(),color=new T.Color()
  const gamma=Uint8Array.from({length:4096},(_,i)=>Math.min(255,Math.round(255*(i/3072)**.4545)))
  let width,height,buffer,pixels,depth,coords=new Float32Array(0),background,staticDepth,staticPixels
  let lastProjection=null,lastVisibility=''
  function setSize(w,h){
    const ratio=Math.min(1.3,Math.sqrt(337000/(w*h)))
    width=canvas.width=Math.max(1,Math.round(w*ratio))
    height=canvas.height=Math.max(1,Math.round(h*ratio))
    canvas.style.width=w+'px';canvas.style.height=h+'px'
    buffer=ctx.createImageData(width,height)
    pixels=new Uint32Array(buffer.data.buffer)
    depth=new Float32Array(width*height)
    background=new Uint32Array(pixels.length)
    staticPixels=new Uint32Array(pixels.length)
    staticDepth=new Float32Array(pixels.length)
    lastProjection=null
    for(let i=0;i<height;i++){
      const k=clamp(i/height*2.5)
      background.fill(rgb(134+k*107,183+k*41,196+k*6),i*width,(i+1)*width)
    }
  }
  function rgb(r,g,b){return (255<<24)|((b|0)<<16)|((g|0)<<8)|(r|0)}
  function tint(r,g,b,light,fog){
    const mult=light*3072, k=1-fog
    return rgb(gamma[Math.min(4095,r*mult|0)]*k+229*fog,
      gamma[Math.min(4095,g*mult|0)]*k+215*fog,
      gamma[Math.min(4095,b*mult|0)]*k+200*fog)
  }
  // Perspective projection stores reciprocal depth, which interpolates linearly on screen.
  function project(x,y,z,k){
    const e=mvp.elements,w=e[3]*x+e[7]*y+e[11]*z+e[15]
    if(w<.055){coords[k+2]=0;return}
    const d=1/w
    coords[k]=(.5+.5*(e[0]*x+e[4]*y+e[8]*z+e[12])*d)*width
    coords[k+1]=(.5-.5*(e[1]*x+e[5]*y+e[9]*z+e[13])*d)*height
    coords[k+2]=d
  }
  function triangle(i,j,k,c,alpha=1){
    const x0=coords[i],y0=coords[i+1],z0=coords[i+2],
      x1=coords[j],y1=coords[j+1],z1=coords[j+2],
      x2=coords[k],y2=coords[k+1],z2=coords[k+2]
    if(!z0||!z1||!z2)return
    const top=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),bottom=Math.min(height-1,Math.floor(Math.max(y0,y1,y2)))
    if(bottom<top||Math.max(x0,x1,x2)<0||Math.min(x0,x1,x2)>=width)return
    const xa=x1-x0,xb=x2-x0,ya=y1-y0,yb=y2-y0
    const area=xa*yb-xb*ya
    if(Math.abs(area)<.018)return
    const dzx=((z1-z0)*yb-(z2-z0)*ya)/area,dzy=(xa*(z2-z0)-xb*(z1-z0))/area
    const s01=ya?xa/ya:0,s02=yb?xb/yb:0,s12=y2!==y1?(x2-x1)/(y2-y1):0
    for(let y=top;y<=bottom;y++){
      const ab=(y0<=y)!==(y1<=y),ac=(y0<=y)!==(y2<=y)
      if(!ab&&!ac)continue
      const bc=x1+(y-y1)*s12
      const a=ab?x0+(y-y0)*s01:bc,b=ac?x0+(y-y0)*s02:bc
      const left=Math.max(0,Math.ceil(Math.min(a,b))),right=Math.min(width-1,Math.floor(Math.max(a,b)))
      let z=z0+(left-x0)*dzx+(y-y0)*dzy
      const end=y*width+right
      for(let idx=y*width+left;idx<=end;idx++,z+=dzx){
        if(z<=depth[idx])continue
        if(alpha>=.995){pixels[idx]=c;depth[idx]=z}
        else{
          const old=pixels[idx],inv=1-alpha
          pixels[idx]=rgb((old&255)*inv+(c&255)*alpha,((old>>8)&255)*inv+((c>>8)&255)*alpha,((old>>16)&255)*inv+((c>>16)&255)*alpha)
        }
      }
    }
  }
  function ribbon(u){
    if(u.uIsInk)return
    const t=u.uProgress.value,fan=!!u.uSpan
    const span=fan?u.uSpan.value:2*PI,base=fan?u.uRadius.value:.25+.67*(1-(1-t)**2.2)
    const n=64,co=(u.uMainColor||u.uAccentColor).value
    const col=u.uInkColor?rgb(7,20,31):tint(co.r,co.g,co.b,1.36,0)
    for(let i=0;i<=n;i++){
      const v=i/n,theta=(v-.5)*span,cs=Math.cos(theta),sn=Math.sin(theta)
      const taper=fan?(u.uWrap.value?1:Math.sin(PI*v)**.75):1
      const r=base*(fan?.95+.05*taper:1), y=fan?u.uLiftY.value:0
      for(let j=0;j<3;j++){
        const len=r*(1-(j===2?0:j===1?.035:fan?u.uWidthRatio.value:.09)*taper)
        project(len*sn,y,len*cs,i*9+j*3)
      }
      if(i>0)for(let j=0;j<2;j++){
        const q=i*9+j*3,c=j&&!u.uInkColor?rgb(243,255,254):col
        const alpha=(u.uInkColor?.8:j?.95:.68)*(1-t*t)
        triangle(q-9,q-6,q,c,alpha);triangle(q-6,q+3,q,c,alpha)
      }
    }
  }
  function draw(o,matrix,base){
    const g=o.geometry,mat=o.material,att=g.attributes,p=att.position.array,idx=g.index?.array
    if(coords.length<Math.max(p.length,600))coords=new Float32Array(Math.max(600,p.length))
    mvp.multiplyMatrices(vp,matrix)
    if(mat.isShaderMaterial){
      if(mat.uniforms.uProgress)ribbon(mat.uniforms)
      return
    }
    if(o.isSkinnedMesh){
      const v=new T.Vector3()
      for(let i=0;i<p.length;i+=3){
        o.applyBoneTransform(i/3,v.fromArray(p,i))
        project(v.x,v.y,v.z,i)
      }
    }else for(let i=0;i<p.length;i+=3)project(p[i],p[i+1],p[i+2],i)
    const normal=att.normal?.array,colors=att.color?.array,m=matrix.elements
    const lx=-.44*m[0]+.76*m[1]+.31*m[2],ly=-.44*m[4]+.76*m[5]+.31*m[6],lz=-.44*m[8]+.76*m[9]+.31*m[10]
    const length=idx?idx.length:p.length/3
    for(let n=0;n<length;n+=3){
      const i=3*(idx?idx[n]:n),j=idx?3*idx[n+1]:i+3,k=idx?3*idx[n+2]:i+6
      const z=coords[i+2]
      if(!z||!coords[j+2]||!coords[k+2])continue
      if((coords[i]<0&&coords[j]<0&&coords[k]<0)||(coords[i]>width&&coords[j]>width&&coords[k]>width))continue
      const light=mat.isMeshBasicMaterial||!normal?1:.68+clamp(normal[i]*lx+normal[i+1]*ly+normal[i+2]*lz)*.88
      const fog=clamp(.00067/(z*z),0,.95)
      const col=colors?tint(colors[i],colors[i+1],colors[i+2],light,fog):tint(base.r,base.g,base.b,light,fog)
      triangle(i,j,k,col,mat.opacity)
    }
  }
  function visit(o){
    if(!o.isMesh||o.material.map)return
    if(o.isInstancedMesh){
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,instance)
        if(o.instanceColor)o.getColorAt(i,color);else color.copy(o.material.color)
        draw(o,world.multiplyMatrices(o.matrixWorld,instance),color)
      }
    }else if(!o.frustumCulled||frustum.intersectsObject(o))draw(o,o.matrixWorld,o.material.color)
  }
  const staticGroups=new Set(['Cloud_sea','Courtyard','Stone_tiles','Bronze_Inlay','Temple','Maple','Scattered_Leaves'])
  function render(scene,camera){
    scene.updateMatrixWorld();camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(vp)
    const visibility=scene.children.map(o=>+o.visible).join('')
    if(!lastProjection||lastProjection.elements.some((v,i)=>Math.abs(v-vp.elements[i])>.022)||visibility!==lastVisibility){
      pixels.set(background);depth.fill(0)
      for(const o of scene.children)if(staticGroups.has(o.name))o.traverseVisible(visit)
      staticPixels.set(pixels);staticDepth.set(depth)
      lastProjection=vp.clone();lastVisibility=visibility
    }else{pixels.set(staticPixels);depth.set(staticDepth)}
    for(const o of scene.children)if(!staticGroups.has(o.name)&&o.name!=='FX')o.traverseVisible(visit)
    scene.getObjectByName('FX')?.traverseVisible(visit)
    ctx.putImageData(buffer,0,0)
  }
  return {domElement:canvas,setSize,render,software:true}
}
