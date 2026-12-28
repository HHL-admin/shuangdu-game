import {createRig,record,traceBody,partName,steelCrossing,holdAt} from './edge.js'
import {chain,isStroke,beatOf,bindAt} from './combat.js'
import {contactPoint,glints} from './contact.js'
import {rollTravel,pace,flight} from './mechanics.js'
import { T, V, PI, TAU, group, mesh, clamp, mix, smooth } from './mesh.js'
import { warrior } from './warrior.js'
import { pose, duration, transfer, prepareCatch } from './motion.js'
import { effects, sfx } from './effects.js'
import { GUARDS, LIMIT, heightAt, resolve, segmentCrossesWater } from './valley.js'
const ice = 0x67faff,
  ember = 0xff592a,
  yellow = 0xffcf71
const forward = (y) => V(Math.sin(y), 0, Math.cos(y)),
  angle = (d) => Math.atan2(d.x, d.z)
export const turn = (a, b, x) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * x
function diff(a, b) {
  let v = b.p.clone().sub(a.p)
  v.y = 0
  return v
}
const distance = (a, b) => diff(a, b).length()
// Temporarily store part of the knockback in the stance. The correction
// and its slope both return to zero, preserving the original total travel.
const give = t => t * (1 - clamp(t / .25)) ** 3
function floorRing(r, c) {
  let o = new T.Mesh(
    new T.RingGeometry(r - 0.033, r, 64),
    new T.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  o.rotation.x = -PI / 2
  return o
}
export function battle(scene, ui) {
  const fx = effects(scene),
    keys = new Set(),
    enemies = [],
    shots = []
  const flashes=glints(scene), contacts=[]
  let catching=null,tick=0
  const windows={cut:[.285,.62],return:[.28,.64],cleave:[.423,.727],hook:[.63,.84]}
  let st = {
    yaw: 0,
    pitch: 0.285,
    lock: null,
    shake: 0,
    kickX:0, kickY:0, kickAge:1,
    freeze: 0,
    time: 0,
    round: 0,
    next: 0,
    practice: false,
    ended: 0,
    kills: 0,
    damage: 0,
    parries: 0,
    hits: 0,
    hitTimer: 0,
    buffer: 0, follow:0,
    combo: 0,
    comboTime: 0,
    cleared: false,
  }
  function fighter(type, name, hp, x, z) {
    let a = warrior(type),
      o = a.root,
      p = o.position
    scene.add(o)
    p.set(x, 0, z)
    o.rotation.y = type ? 0 : PI
    const shadow = new T.Mesh(
      new T.CircleGeometry(1, 28),
      new T.MeshBasicMaterial({ color: 0x17121c, transparent: true, opacity: 0.36, depthWrite: false }),
    )
    shadow.rotation.x = -PI / 2
    scene.add(shadow)
    const target = floorRing(0.76, yellow),
      warning = floorRing(1, ember)
    scene.add(target, warning)
    warning.visible = target.visible = false
    return {
      a,
      rig:createRig(a),
      o,
      p,
      type,
      name,
      hp,
      max: hp,
      shadow,
      target,
      warning,
      act: '',
      u: 0,
      elapsed: 0,
      dur: 0,
      phase: 0,
      walk: 0,
      inv: 0,
      stun: 0,
      vy: 0,
      push: V(),
      wait: 0.95,
      dead: false,
      cd: { hook: 0, wave: 0, storm: 0 },
      energy: 100,
      dir: V(),
      step: 0,
      attackCount: 0,
      serial:0, queued:false, linked:false,contact:null,reaction:null,block:null,flinch:null,
      home: null,
      state: 'post',
      alert: 15.5,
      leash: 17,
      postYaw: 0,
      aggro: false,
      radius: type === 2 ? 0.42 : 0.34,
      airHeight: 0,
      grounded: true,
    }
  }
  const h = fighter(0, '沈砚', 150, 0, 0)
  function reset(practice, stage = 0) {
    clear()
    const isOpen = !practice && stage === 99
    Object.assign(st, {
      yaw: 0,
      pitch: 0.29,
      lock: null,
      shake: 0,
      kickX:0, kickY:0, kickAge:1,
      freeze: 0,
      time: 0,
      round: 0,
      stage: practice ? -1 : stage,
      open: isOpen,
      next: 0,
      practice,
      level:0,lastHit:null,
      ended: 0,
      kills: 0,
      damage: 0,
      parries: 0,
      hits: 0,
      hitTimer: 0,
      buffer: 0, follow:0,
      combo: 0,
      comboTime: 0,
      cleared: false,
    })
    Object.assign(h, {
      hp: h.max,
      energy: 100,
      inv: 0,
      stun: 0,
      vy: 0,
      dead: false,
      act: '',
      walk: 0,
      phase: 0,
      cd: { hook: 0, wave: 0, storm: 0 },
    })
    Object.assign(h,{queued:false,linked:false,contact:null,reaction:null,flinch:null,block:null,trail:null,turnTo:null})
    h.rig.last=-2
    h.landing=1
    if(h.a._anim){h.a._anim.lastTime=-1;h.a._anim.lastAction=null}
    for(const l of h.a.limbs)l.contact=null
    h.p.set(0, 0, isOpen ? 4 : 6)
    h.airHeight = 0
    h.grounded = true
    h.o.rotation.y = PI
    h.push.set(0, 0, 0)
    h.o.visible = h.shadow.visible = true
    spawn()
    sfx('start')
  }
  function remove(e) {
    if (st.lock === e) st.lock = null
    for (let o of [e.o, e.shadow, e.warning, e.target]) {
      scene.remove(o)
      o.traverse((m) => {
        if (m.isMesh) m.geometry.dispose()
      })
    }
    ui.remove(e)
  }
  function clear() {
    keys.clear()
    fx.clear()
    flashes.clear();contacts.length=0;catching=null
    enemies.splice(0).forEach(remove)
    shots.length = 0
    h.shadow.visible = false
    st.lock = null
    clearAttacks()
  }
  function clearAttacks(){
    st.buffer=0
    st.follow=0
    h.queued=false
  }
  function spawn() {
    st.round = st.open ? 1 : st.stage > 0 ? st.stage : st.round + 1
    st.next = 0
    let m = st.round
    if (st.open) {
      enemies.push(
        fighter(1, '枫门哨卫', 112, GUARDS[0].x, GUARDS[0].z),
        fighter(1, '寒溪左卫', 112, GUARDS[1].x, GUARDS[1].z),
        fighter(1, '寒溪右卫', 112, GUARDS[2].x, GUARDS[2].z),
        fighter(1, '石林刀卫', 124, GUARDS[3].x, GUARDS[3].z),
        fighter(2, '镇关使 · 玄獠', 325, GUARDS[4].x, GUARDS[4].z),
      )
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i],
          g = GUARDS[i]
        e.home = { x: g.x, z: g.z }
        e.postYaw = g.yaw
        e.alert = g.alert
        e.leash = g.leash
        e.state = 'post'
        e.aggro = false
        e.o.rotation.y = g.yaw
        e.p.y = heightAt(g.x, g.z)
        fx.ring(e.p, ember, 2, 0.7)
      }
      ui.banner('枫隐山河 · 开放探索', '南门岔口与西南旧渡皆可自由穿行，清剿 5 名守关强敌')
      return
    }
    if (st.practice) enemies.push(fighter(1, '试剑傀儡', 999, 0, 1))
    else if (m === 1) enemies.push(fighter(1, '赤衣哨卫', 108, 0, -3))
    else if (m === 2)
      enemies.push(fighter(1, '赤衣左卫', 109, -3.8, -4), fighter(1, '赤衣右卫', 109, 3.8, -5))
    else enemies.push(fighter(2, '镇关使 · 玄獠', 325, 0, -5))
    for (let e of enemies) {
      if (distance(h, e) < 5) e.p.z = h.p.z > 0 ? -8 : 8
      fx.ring(e.p, ember, 2, 0.7)
      e.o.rotation.y = angle(diff(e, h))
    }
    if (m > 1 && !st.stage) {
      h.hp = Math.min(h.max, h.hp + 48)
      h.energy = 100
    }
    ui.banner(
      st.practice ? '试剑场' : ['', '壹  ·  探路', '贰  ·  双卫', '叁  ·  镇关使'][m],
      st.practice ? '傀儡不会还手，技能冷却已缩短' : m > 1 && !st.stage ? '气血回复 48' : ['', '击败赤衣哨卫', '击败左右双卫', '击败镇关使 · 玄獠'][m],
    )
  }
  function find(max = 50) {
    let list = enemies.filter((e) => !e.dead && distance(h, e) <= max)
    if (list.includes(st.lock)) return st.lock
    let front = V(Math.sin(st.yaw), 0, -Math.cos(st.yaw))
    let score = (e) => distance(h, e) - diff(h, e).normalize().dot(front) * 2.3
    return list.sort((a, b) => score(a) - score(b))[0]
  }
  function input() {
    let dx = +keys.has('KeyD') - keys.has('KeyA'),
      dz = +keys.has('KeyW') - keys.has('KeyS')
    const heading = st.lock ? PI - angle(diff(h, st.lock)) : st.yaw
    return V(
      dx * Math.cos(heading) + dz * Math.sin(heading),
      0,
      dx * Math.sin(heading) - dz * Math.cos(heading),
    ).normalize()
  }
  function aim(e, max = 4.3) {
    if (e && distance(h, e) < max) h.o.rotation.y = angle(diff(h, e))
    else h.o.rotation.y = PI - st.yaw
  }
  function start(f, act, d = duration[act]) {
    const linked=isStroke(f.act)&&isStroke(act)&&f.u>=.77&&f.u<.98
    Object.assign(f,{act,elapsed:0,u:0,dur:d,struck:false,swish:false,ticks:0,
      serial:f.serial+1,linked,queued:false,contact:null,reaction:null,block:null,flinch:null,turnTo:null})
    f.trail=null
    f.victims??=new Set()
    f.victims.clear()
    f.level=f===h?st.level:0
    if(isStroke(act)){
      // A short step leaves the blade room to pass the target.
      const target=f===h?find():h
      const maxStep=f===h?.71:1.15
      const clearance=(act==='cleave'?1.71:1.605)*f.o.scale.x
      f.travel=target ? clamp(distance(f,target)-clearance,0,maxStep) : maxStep
    }
  }
  function request(act) {
    if (h.dead || st.ended) return
    if(['high','mid','waist','low','level'].includes(act)){
      st.level=act==='level'?({1:0,0:-.5,'-0.5':-1,'-1':1}[st.level]):{high:1,mid:0,waist:-.5,low:-1}[act]
      return
    }
    if (act === 'lock') {
      st.lock = st.lock ? null : find() || null
      return
    }
    if (act === 'attack') {
      // Each physical press buys one stroke, up to the current three-cut
      // chain. A fast double tap during the first swing must not overwrite
      // the second input. Commands held before a dodge or hit are discarded.
      const melee=isStroke(h.act)
      if(st.buffer>0 && h.stun<=0 && (!h.act||melee)){
        const remaining=h.act==='cut'?1:!h.act?2:0
        st.follow=Math.min(remaining,st.follow+1)
      }else st.follow=0
      const wait=melee && h.act!=='cleave' ? .77*h.dur-h.elapsed : 0
      st.buffer=Math.max(.26,wait+.085)
      return
    }
    if (h.stun > 0 || h.act === 'roll' || h.act === 'storm' || h.act === 'hook') return
    if (h.act && act !== 'roll' && h.u < 0.76) return
    if (h.cd[act] > 0) {
      ui.hint('招式调息中')
      return
    }
    let e = find(),
      dir = input()
    if (act === 'jump') {
      if (h.airHeight > 0.01) return
      h.vy = 6.55
      sfx('jump')
      return
    }
    if (act === 'roll') {
      if (h.energy < 24) {
        ui.hint('身法不足')
        return
      }
      h.energy -= 24
      h.inv = 0.38
      h.dir = dir.lengthSq() ? dir : forward(h.o.rotation.y)
      h.o.rotation.y = angle(h.dir)
      sfx(act)
    } else if (act === 'hook') {
      if (!e || distance(h, e) > 16) {
        ui.hint('十六步内无目标')
        return
      }
      aim(e, 16.1)
      h.cd.hook = st.practice ? 1.2 : 5
      h.prey = e
      h.inv = 0.3
      fx.beam(h.p.clone().add(V(0, 1.31, 0)), e.p.clone().add(V(0, 1.08, 0)))
      sfx(act)
    } else {
      aim(e, act === 'wave' ? 18 : 5)
      if (act === 'wave') {
        h.cd.wave = st.practice ? 1.5 : 6.5
        sfx(act)
      }
      if (act === 'storm') {
        h.cd.storm = st.practice ? 2 : 16
        h.inv = 1.16
        fx.ring(h.p, ice, 4.6, 0.47)
        sfx(act)
      }
      if (act === 'guard') {
        h.crossGuard=e?.act==='return'
        sfx(act)
        fx.ring(h.p, yellow, 1, 0.32)
      }
    }
    clearAttacks()
    start(h, act)
  }
  function hit(a,b,damage,push=1,heavy=false,skill=a.act,counter=false,contact=null) {
    if (b.inv > 0 || b.dead || a.dead) return
    const v=diff(a,b).normalize()
    const victimYaw=b.o.rotation.y
    const sideAxis=V(Math.cos(victimYaw),0,-Math.sin(victimYaw))
    const cutSide=skill==='return'?-1:skill==='cleave'?.14:1
    const tangent=V(Math.cos(a.o.rotation.y),0,-Math.sin(a.o.rotation.y))
    const impulse=v.clone().multiplyScalar(.87).addScaledVector(tangent,cutSide*.46).normalize()
    const reaction={
      start:st.time,side:impulse.dot(sideAxis),front:impulse.dot(forward(victimYaw)),
      slash:cutSide*tangent.dot(sideAxis),heavy,counter,power:heavy?1:.57
    }
    if(contact?.zone){
      reaction.zone=contact.zone
      reaction.limb=contact.side
      reaction.bone=contact.bone
      reaction.slash=clamp(.35*reaction.slash+.85*contact.velocity.dot(sideAxis),-1,1)
      reaction.down=-contact.velocity.y
      st.lastHit={zone:contact.zone,side:contact.side,part:partName(contact.zone,contact.side),
        point:contact.point.clone(),bone:contact.bone,skill,foe:b!==h,time:st.time,damage}
    }
    if (b === h && b.act === 'guard' && b.elapsed < 0.36 && (!contact||contact.parry)) {
      st.parries++
      h.block=st.time
      if(contact?.catchPose){
        catching={remaining:.088-h.elapsed,blend:contact.catchPose}
      }
      h.inv = 0.51
      h.energy = 100
      fx.ring(h.p, yellow, 3)

      ui.hint('振刀成功  ·  敌方硬直')
      hit(h,a,32,2,true,'guard',true,contact?.parry?{point:contact.point}:null)
      a.stun = 1.35
      return
    }
    const foe = b !== h
    if (st.open && foe && b.home) {
      b.state = 'chase'
      b.aggro = true
    }
    b.hp = Math.max(0, b.hp - damage)
    if (foe) {
      st.damage += damage
      st.hits++
      st.hitTimer = 2.4
      if (st.practice && b.hp < 1) b.hp = b.max
    } else {
      h.inv = 0.52
      clearAttacks()
      st.comboTime=0
      ui.flash()
      st.hits = 0
    }
    // One hit-pause per swing, even if multiple targets cross the arc.
    const pause=counter?.108:heavy?.072:skill==='return'?.041:.033
    st.freeze=Math.max(st.freeze,pause)
    if(isStroke(skill)&&skill===a.act&&!a.contact){
      a.contact={u:contact?.phase??a.u,excess:Math.max(0,a.u-(contact?.phase??a.u)),start:st.time}
    }
    const magnitude=counter?.135:heavy?.115:.066
    if(st.kickAge>0||magnitude>st.shake){
      st.shake=magnitude
      st.kickAge=0
      st.kickX=(counter?-.87:cutSide)*tangent.dot(V(Math.cos(st.yaw),0,Math.sin(st.yaw)))
      st.kickY=counter?.51:skill==='cleave'?-1:foe?.25:.55
    }
    contacts.push({a,b,skill,dir:v,damage,foe,heavy,counter,contact})
    b.push.addScaledVector(v,push*6)
    if(counter&&isStroke(b.act)){
      reaction.deflected=b.act
      reaction.guard=a.a
    }
    if (b.hp <= 0) {
      b.dead = true
      start(b, 'fall')
      if(reaction.deflected)b.reaction=reaction
      fx.ring(b.p, ember, 1.8)
      if (foe) {
        st.kills++
        if (st.lock === b) st.lock = null
      } else st.ended = -1
    } else if (counter || !foe || b.type !== 2 || (heavy && b.act !== 'cleave' && b.act !== 'storm')) {
      b.stun = Math.max(b.stun, foe ? (heavy ? 0.62 : 0.27) : 0.235)
      reaction.origin=b.p.clone()
      reaction.landing=b.p.clone().addScaledVector(b.push,1/7.6)
      const lim = st.open ? LIMIT : 13.6
      for(const axis of ['x','z'])reaction.landing[axis]=clamp(reaction.landing[axis],-lim,lim)
      start(b,'hurt',counter?.69:foe?(heavy?.50:.32):.25)
      b.reaction=reaction
    }else b.flinch=reaction
  }
  function presentContacts(){
    let sound='',rank=0
    for(const event of contacts){
      const {damage,heavy,counter,foe}=event
      const point=event.contact?.point??contactPoint(event)
      flashes.show(point,event)
      fx.sparks(point,counter||foe?yellow:ember,heavy?24:14,counter?1.9:heavy?1.6:1)
      const {zone,side}=event.contact||{}
      ui.number(point,damage,foe,heavy,zone?partName(zone,side):'')
      const priority=counter?4:!foe?3:heavy?2:1
      if(priority>rank){
        sound=counter?'parry':foe?'hit':'hurt'
        rank=priority
      }
    }
    if(sound)sfx(sound)
    // Reserve the heavy low-frequency layer for an actual connecting blow.
    if(contacts.some(e=>e.a===h&&e.skill==='cleave'))sfx('cleave')
    contacts.length=0
  }
  function sweep(f, r, damage, push, heavy, all = false) {
    let front = forward(f.o.rotation.y)
    for (let b of f === h ? enemies : [h]) {
      if (b.dead || distance(f, b) > r || Math.abs(b.p.y - f.p.y) > 1.07) continue
      if (!all && diff(f, b).normalize().dot(front) < 0.06) continue
      hit(f, b, damage, push, heavy)
    }
  }
  function actTick(f, dt) {
    let act = f.act,
      u = f.u,
      hero = f === h,
      dir = forward(f.o.rotation.y),
      pos = f.p.clone().add(V(0, 1.08, 0)),
      color = hero ? ice : ember
    if (act === 'roll') {
      f.p.addScaledVector(f.dir, rollTravel(u)-rollTravel((f.elapsed-dt)/f.dur))
      if (u < 0.6) fx.sparks(f.p, ice, 1)
    }
    if (act === 'hook') {
      let e = f.prey
      if (!e.dead && u > 0.12 && u < 0.74) {
        let v = diff(f, e)
        f.p.addScaledVector(v.normalize(), Math.min(46 * dt, Math.max(0, distance(f, e) - 1.21)))
        fx.sparks(pos, ice, 2)
      }
      if (!f.struck && u >= 0.74) {
        f.struck = true
        fx.fan(pos, f.o.rotation.y, ice, 2.6, 3, 0.44)

      }
    }
    if (isStroke(act)) {
      let heavy = act === 'cleave',
        beat = beatOf(act)
      if (!f.swish && u > beat - 0.16) {
        f.swish = true
        sfx(hero&&heavy?'cut':act)
      }
      const progress = t => transfer(t + .415 - beat,2)
      const advance = progress(u)-progress(u-dt/f.dur)
      f.p.addScaledVector(dir,f.travel*advance)
    }
    if (act === 'wave' && !f.struck && u > 0.49) {
      f.struck = true
      shots.push({ p: pos, dir, life: 0.91, hit: new Set(), delay: 0 })
      fx.fan(pos, f.o.rotation.y, ice, 2.44, 3, 0.66)
    }
    if (act === 'storm' && f.ticks < 4 && u > (hero ? 0.24 : 0.415) + f.ticks * (hero ? 0.166 : 0.118)) {
      f.ticks++
      let last = f.ticks === 4
      sweep(f, 4.9, hero ? (last ? 42 : 18) : last ? 28 : 16, last ? 2 : 0.06, last, true)
      if (f.act !== act) return
      fx.ring(f.p, color, 4.85, 0.39, 0.06)
      fx.fan(pos, u * 31, color, 4.7, 6.22, last ? 0.12 : 0.25)
      fx.sparks(pos, color, 24, 3.28)
    }
  }
  function clashOrCut(group,dt,catchPose){
    // Resolve all candidates chronologically, so a nearer arm can shield
    // the chest and a hit that interrupts a swing invalidates later contacts.
    const strikes=[]
    for(const a of group){
      const skill=a.act,window=windows[skill]
      if(!window||a.dead)continue
      const du=dt/a.dur,from=a.u-du
      if(a.u<window[0]||from>window[1])continue
      const lo=clamp((window[0]-from)/du),hi=clamp((window[1]-from)/du)
      for(const b of a===h?enemies:[h]){
        if(b.dead||b.inv>0||a.victims.has(b)||a.p.distanceToSquared(b.p)>25)continue
        let collision
        if(a.guardTarget){
          const point=steelCrossing(a.a,b.a)
          if(point)collision={point,parry:true,catchPose,time:1}
        }
        collision??=traceBody(a.rig,b.rig,lo,hi)
        if(!collision)continue
        collision.phase=from+du*collision.time
        strikes.push({a,b,skill,collision})
      }
    }
    strikes.sort((x,y)=>x.collision.time-y.collision.time)
    let held=false
    for(const {a,b,skill,collision} of strikes){
      if(a.dead||b.dead||a.act!==skill||b.inv>0)continue
      if(!held&&!collision.parry){
        holdAt(a.rig,collision.time,skill==='cleave')
        holdAt(b.rig,collision.time,b.act==='guard'||b.act==='cleave'&&b.u>.14&&b.u<.8)
        held=true
      }
      a.victims.add(b)
      const heavy=skill==='cleave',hook=skill==='hook'
      const damage=hook?23:a===h?(heavy?39:skill==='cut'?19:22):a.type===2?(heavy?36:24):(heavy?23:15)
      hit(a,b,damage,hook?.46:heavy?1.66:.38,heavy||hook,skill,false,collision)
    }
    for(const f of group){
      if(!isStroke(f.act)||f.struck)continue
      if(!f.victims.size&&f.u<beatOf(f.act))continue
      f.struck=true
      const heavy=f.act==='cleave'
      const r=f.type===2?2.7:2.07
      const pos=f.p.clone().add(V(0,1.08+f.level*.38,0))
      fx.fan(pos,f.o.rotation.y,f.type?ember:ice,r,heavy?2:3,
        heavy?1.49:f.act==='cut'?.27:-.26)
    }
  }
  function player(dt) {
    let dir = input()
    if (
      st.buffer > 0 &&
      h.stun <= 0 &&
      (!h.act || (isStroke(h.act) && h.u > 0.77))
    ) {
      st.buffer = 0
      if (st.comboTime <= 0) st.combo = 0
      let act = chain[st.combo]
      st.combo = (st.combo + 1) % 3
      st.comboTime = 0.93
      const last=h.o.rotation.y
      aim(find())
      start(h, act)
      if(st.follow>0){
        st.follow--
        st.buffer=.77*h.dur+.085
      }
      // The next attack can face behind us after a pass-through dodge.
      // Turn during the wind-up, finishing before the damaging arc starts.
      h.turnTo=h.o.rotation.y
      h.o.rotation.y=last
    }
    if(h.turnTo!=null&&h.act&&h.u<.3){
      const w=clamp(dt/Math.max(dt,h.dur*.3-h.elapsed))
      h.o.rotation.y=turn(h.o.rotation.y,h.turnTo,w)
    }
    h.queued=!!(isStroke(h.act)&&st.buffer>0&&h.u+st.buffer/h.dur>.77)
    if(h.queued&&h.act==='cleave'&&h.u<.64){
      // Keep the two-handed follow-through until the blade clears the target.
      h.queued=false
    }
    st.buffer=Math.max(0,st.buffer-dt)
    if(!st.buffer)st.follow=0
    st.comboTime -= dt
    if (h.act !== 'roll') h.energy = Math.min(100, h.energy + dt * 21)
    for (let key of Object.keys(h.cd)) h.cd[key] = Math.max(0, h.cd[key] - dt)
    if (!h.act && h.stun <= 0) {
      h.p.addScaledVector(dir, dt * pace)
      if (dir.lengthSq()) h.o.rotation.y = turn(h.o.rotation.y, angle(dir), 1 - Math.exp(-dt * 19))
      else if (st.lock) h.o.rotation.y = turn(h.o.rotation.y, angle(diff(h, st.lock)), 1 - Math.exp(-dt * 14))
      return dir.length()
    }
    return 0
  }
  function enemy(f, dt) {
    if (st.practice || f.stun > 0 || h.dead) return 0
    let d = distance(f, h),
      dir = diff(f, h).normalize(),
      boss = f.type === 2
    f.wait -= dt
    if (f.act) {
      if (f.u < 0.26 && f.act !== 'hurt')
        f.o.rotation.y = turn(f.o.rotation.y, angle(dir), 1 - Math.exp(-dt * 7))
      return 0
    }
    if (st.open && f.home) {
      if (f.state === 'post') {
        if (d <= f.alert) {
          f.state = 'chase'
          f.aggro = true
        } else {
          f.o.rotation.y = turn(f.o.rotation.y, f.postYaw, 1 - Math.exp(-dt * 7))
          return 0
        }
      } else if (f.state === 'return') {
        // Returning guards ignore a player waiting outside their post's alert
        // circle, even when they pass close by. Stepping back into that circle
        // (or striking them) re-engages the chase.
        if (Math.hypot(h.p.x - f.home.x, h.p.z - f.home.z) <= f.alert) {
          f.state = 'chase'
          f.aggro = true
        } else {
          const hx = f.home.x - f.p.x,
            hz = f.home.z - f.p.z,
            hd = Math.hypot(hx, hz)
          if (hd <= 0.06) {
            f.p.x = f.home.x
            f.p.z = f.home.z
            f.state = 'post'
            f.aggro = false
            f.o.rotation.y = turn(f.o.rotation.y, f.postYaw, 1 - Math.exp(-dt * 7))
            return 0
          }
          const speed = boss ? 3.89 : 3.05
          f.p.x += (hx / hd) * Math.min(hd, speed * dt)
          f.p.z += (hz / hd) * Math.min(hd, speed * dt)
          f.o.rotation.y = turn(f.o.rotation.y, Math.atan2(hx, hz), 1 - Math.exp(-dt * 10))
          return 0.9
        }
      } else if (f.state === 'chase') {
        // A guard that has been lured away returns to its post after the leash
        // or when the straight line would take it through deep water. Damage
        // alone is never a standing aggro trigger, so waiting at the safe point
        // does not restart the chase ten seconds later.
        if (
          Math.hypot(f.p.x - f.home.x, f.p.z - f.home.z) > f.leash ||
          segmentCrossesWater(f.p.x, f.p.z, h.p.x, h.p.z)
        ) {
          f.state = 'return'
          f.aggro = false
          return 0
        }
      }
    }
    f.o.rotation.y = turn(f.o.rotation.y, angle(dir), 1 - Math.exp(-dt * 10))
    if (d < (boss ? 3.22 : 2.32) && f.wait <= 0) {
      if (boss && f.attackCount % 3 === 2) {
        start(f, 'storm', 2.02)
        f.wait = 3.16
        f.attackCount++
        sfx('storm')
        ui.hint('玄獠将横扫，闪避或振刀')
        return 0
      }
      let heavy = boss ? f.attackCount % 2 === 0 : f.attackCount % 3 === 2
      start(f, heavy ? 'cleave' : f.attackCount % 2 ? 'return' : 'cut', heavy ? 1.34 : boss ? 0.92 : 1.12)
      if(!heavy)f.level=[0,0,0,-1,1,-.5,-.5,1,-1][f.attackCount%9]
      f.attackCount++
      f.wait = f.dur + (boss ? 0.34 : 0.72) + Math.random() * 0.42
      return 0
    }
    if (d > 1.74) {
      f.p.addScaledVector(dir, dt * (boss ? 3.89 : 2.69))
      return 0.69
    }
    return 0
  }
  function move(f, dt) {
    if(f.reaction?.start===st.time)return
    f.inv -= dt
    f.stun -= dt
    let walk = f.dead ? 0 : f === h ? player(dt) : enemy(f, dt)
    f.walk = mix(f.walk, walk, 1 - Math.exp(-dt * 17))
    f.driving=!!walk
    if(f!==h)f.phase+=dt*TAU/duration.run*f.walk
    if (f === h && f.walk > 0.4 && f.airHeight < 0.02) {
      f.step -= dt
      if (f.step <= 0) {
        sfx('step')
        f.step = 0.27
      }
    }
    if(f===h)f.landing=Math.min(1,f.landing+dt/.235)
    let pushTime=dt
    if(f.reaction){
      const t=st.time-f.reaction.start
      if(t-dt<.25)pushTime-=(give(t)-give(Math.max(0,t-dt)))*Math.exp(7.6*(t-dt))
    }
    f.p.addScaledVector(f.push,pushTime)
    f.push.multiplyScalar(Math.exp(-dt * 7.6))
    if (f.act) {
      f.elapsed += dt
      f.u = clamp(f.elapsed / f.dur)
      actTick(f, dt)
      if (f.u >= 1 && !f.dead) f.act = ''
    }
  }
  const STEP = 0.26
  function settle(f, dt) {
    const gy = st.open ? heightAt(f.p.x, f.p.z) : 0
    f.ground = gy
    const wasAir = f.airHeight > 0.001
    const wasGrounded = f.grounded && f.vy <= 0.001
    // Step onto the raised west bridge without losing the foot plane.
    if (f.p.y < gy - 0.0001 && gy - f.p.y <= STEP) {
      f.p.y = gy
      f.vy = Math.max(0, f.vy)
    }
    if (wasGrounded) {
      if (f.p.y <= gy + 0.0001) {
        f.p.y = gy
        f.vy = 0
      } else if (f.p.y - gy <= STEP) {
        f.p.y = gy
        f.vy = 0
      } else {
        f.vy -= 16.2 * dt
        f.p.y += f.vy * dt
      }
    } else {
      f.vy -= 16.2 * dt
      f.p.y += f.vy * dt
    }
    if (f.p.y <= gy) {
      if (wasAir && f.vy < 0 && f === h) {
        f.landing = clamp((gy - f.p.y) / (-f.vy) / 0.235)
        f.impact = clamp(-f.vy / 6.55, 0.2, 1.18)
      }
      f.vy = 0
      f.p.y = gy
    }
    f.airHeight = Math.max(0, f.p.y - gy)
    f.grounded = f.airHeight <= 0.0001
  }
  function animate(f) {
    let jump = f === h && f.airHeight > 0 && !f.act
    const blocked=f.reaction?.start===st.time&&f.reaction.deflected
    // Resolve the incoming blade on the contact frame before its owner recoils.
    let action=blocked||f.act||(jump?'jump':'idle')
    let phase=blocked ? beatOf(blocked) : jump ? flight*clamp((6.55 - f.vy) / 13.1) : f.u
    // Keep the input lock at 250 ms. An idle player can finish the weight
    // transfer, while any fresh input immediately blends out of recovery.
    if(f===h && f.reaction && (action==='hurt'||(action==='idle'&&!f.driving))){
      const recovery=(st.time-f.reaction.start)/(f.reaction.heavy?.412:.316)
      if(recovery<1){action='hurt';phase=recovery}
      else f.reaction=null
    }else if(f===h && f.reaction)f.reaction=null
    f.guardTarget=null
    if(f!==h&&isStroke(f.act)&&h.act==='guard'&&!f.struck&&h.inv<=0){
      const untilContact=(bindAt(f.act)-f.u)*f.dur
      if((h.elapsed>=.076||untilContact<=0)&&untilContact<.095&&Math.max(0,untilContact)+h.elapsed<.36&&distance(f,h)<2.52&&Math.abs(h.p.y-f.p.y)<1.07)
        f.guardTarget=h.a
    }
    pose(
      f.a,
      st.time,
      action,
      phase,
      f.walk,
      f.phase,
      f,
    )
  }
  function finishPose(f){
    if (['cut', 'return', 'wave', 'storm', 'cleave', 'hook'].includes(f.act) && f.u > 0.17 && f.u < 0.86) {
      let inner = f.a.base.getWorldPosition(V()),
        outer = f.a.tip.getWorldPosition(V())
      fx.streak(f.trail, inner, outer, f.type ? ember : ice)
      f.trail = { inner, outer }
    } else f.trail = null
    f.shadow.position.set(f.p.x, (f.ground || 0) + 0.026, f.p.z)
    f.shadow.scale.set(0.49, 0.335, 1)
    f.shadow.material.opacity = 0.44 - 0.17 * f.airHeight
    f.target.visible = f === st.lock
    f.target.position.copy(f.shadow.position)
    f.warning.visible =
      f !== h && ['cut', 'return', 'cleave', 'storm'].includes(f.act) && !f.struck && f.ticks === 0
    if (f.warning.visible) {
      let radius = f.act === 'storm' ? 4.9 : f.type===2?2.85:2.12
      f.warning.position.copy(f.shadow.position)
      f.warning.scale.setScalar(radius * (0.58 + 0.42 * clamp(f.u / (f.act === 'cleave' ? 0.56 : 0.432))))
      f.warning.material.opacity = 0.55 + f.u * 0.76
    }
  }
  function closeGuard(held){
    catching.remaining=Math.max(0,catching.remaining-held)
    catching.blend(1-smooth(catching.remaining/catching.duration))
    if(catching.remaining===0){
      st.kickAge=0
      st.shake=catching.shake
      catching=null
      presentContacts()
    }
  }
  function update(dt) {
    st.kickAge+=dt
    if(st.freeze>0){
      const held=Math.min(st.freeze,dt)
      if(catching)closeGuard(held)
      st.freeze-=held
      dt-=held
      if(dt<.0001)return
    }
    st.time += dt
    st.shake *= Math.exp(-dt * 12)
    st.hitTimer -= dt
    if (st.hitTimer <= 0) st.hits = 0
    fx.update(dt)
    flashes.tick(dt)
    let group = [h, ...enemies]
    const x=h.p.x,z=h.p.z
    for (let f of group) {
      f.prevX = f.p.x
      f.prevZ = f.p.z
    }
    for (let f of group) move(f, dt)
    for (let i = 0; i < group.length; i++) {
      let a = group[i]
      for (let j = i + 1; j < group.length; j++) {
        let b = group[j],
          v = diff(a, b),
          d = v.length()
        if (d < 1.05 && !a.dead && !b.dead && a.act !== 'roll' && h.airHeight < 0.72) {
          v.normalize().multiplyScalar((1.05 - d) * 0.5)
          a.p.sub(v)
          b.p.add(v)
        }
      }
      const lim = st.open ? LIMIT : 13.6
      a.p.x = clamp(a.p.x, -lim, lim)
      a.p.z = clamp(a.p.z, -lim, lim)
    }
    if (st.open) {
      for (const f of group) {
        const safe = resolve(f.prevX, f.prevZ, f.p.x, f.p.z, f.radius)
        f.p.x = clamp(safe.x, -LIMIT, LIMIT)
        f.p.z = clamp(safe.z, -LIMIT, LIMIT)
      }
    }
    for (const f of group) settle(f, dt)
    // Distance after arena clamping and character separation controls cadence.
    if(h.driving)h.phase+=TAU*Math.min(dt,Math.hypot(h.p.x-x,h.p.z-z)/pace)/duration.run
    for (let i = shots.length - 1; i >= 0; i--) {
      let s = shots[i]
      s.life -= dt
      s.delay -= dt
      s.p.addScaledVector(s.dir, 20 * dt)
      if (s.delay <= 0) {
        s.delay = 0.048
        fx.fan(s.p, angle(s.dir), ice, 2.08, 2.73, 0.095, 0.16)
      }
      for (let e of enemies)
        if (!e.dead && !s.hit.has(e) && distance(s, e) < 2.36) {
          hit(h,e,44,1.45,true,'wave')
          s.hit.add(e)
        }
      if (s.life <= 0) shots.splice(i, 1)
    }
    tick++
    const armed=group.some(f=>windows[f.act]&&f.u>=windows[f.act][0]-.075&&f.u<=windows[f.act][1]+.075)
    let catchPose=null
    h.bracing=false
    if(armed&&h.act==='guard'&&h.elapsed<.088&&h.inv<=0){
      const incoming=enemies.find(e=>isStroke(e.act)&&!e.struck&&e.u>=bindAt(e.act)&&distance(e,h)<2.52)
      if(incoming){
        catchPose=prepareCatch(h.a,incoming.a)
        h.bracing=true
      }
    }
    for(const f of group)animate(f)
    if(armed){
      for(const f of group)record(f.rig,tick)
      clashOrCut(group,dt,catchPose)
    }
    for(const f of group)finishPose(f)
    if(catching){
      catching.duration=catching.remaining+dt
      catching.shake=st.shake
      st.shake=0
      closeGuard(dt)
    }else if(contacts.length)presentContacts()
    for (let i = enemies.length - 1; i >= 0; i--) {
      let e = enemies[i]
      if (e.dead && e.u >= 1) {
        remove(e)
        enemies.splice(i, 1)
      }
    }
    if (!enemies.length && !st.ended) {
      if (st.open) {
        if (!st.cleared) {
          st.cleared = true
          st.next = 0
          ui.banner('五敌皆退', '可继续游览，或按 P 打开菜单结算')
          ui.hint('开放探索 · 已清剿五名守敌，按 P 结算')
        }
      } else {
        if (!st.next) st.next = st.time + 1.19
        if (st.time >= st.next) {
          if (st.stage > 0 || st.round === 3) st.ended = 1
          else spawn()
        }
      }
    }
    if (st.lock) {
      let d = diff(h, st.lock)
      const sideAngle = 0.78 * smooth((5.2 - d.length()) / 4)
      st.yaw = turn(st.yaw, PI - angle(d) - sideAngle, 1 - Math.exp(-dt * 13))
    }
    if (st.ended > 0 || (h.dead && h.u === 1)) ui.finish(st.ended > 0)
  }
  function settleOpen() {
    if (!st.open || !st.cleared || st.ended) return false
    st.ended = 1
    return true
  }
  return { h, enemies, st, keys, reset, clear, clearAttacks, request, update, settle: settleOpen }
}


