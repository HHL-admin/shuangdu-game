import {examples} from './regions.js'
import {jumpHeight} from './mechanics.js'
import { T, V, PI, clamp, mix } from './mesh.js'
import { world } from './world.js'
import * as valleyMap from './valley.js'
import { battle, turn } from './battle.js'
import { pose, duration, names } from './motion.js'
import { initAudio, mute, sfx } from './effects.js'
import {canvasRenderer} from './compat.js'
const scene = new T.Scene()
const cam = new T.PerspectiveCamera(42,1,0.045,188)
let ren
const loading=document.getElementById('loading')
const forced=location.hash==='#compat'||document.documentElement.dataset.renderer==='canvas'
function useCanvas(){
  const old=ren
  ren=canvasRenderer()
  if(old){
    wasLocked=false
    old.domElement.replaceWith(ren.domElement)
    old.dispose()
  }
  else document.body.prepend(ren.domElement)
  document.getElementById('quality').textContent='兼容模式'
  if(old)resize()
}
if(!forced){
  const canvas=document.createElement('canvas')
  try{
    const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,stencil:false,powerPreference:'high-performance'}) ||
             canvas.getContext('webgl2',{antialias:true,stencil:false,powerPreference:'default'})
    if(gl&&!gl.isContextLost()){
      ren=new T.WebGLRenderer({canvas,context:gl})
      ren.shadowMap.enabled=true
      ren.shadowMap.type=T.BasicShadowMap
      ren.shadowMap.autoUpdate=false
      ren.shadowMap.needsUpdate=true
      document.body.prepend(canvas)
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault()
        if(ren.domElement===canvas){
          useCanvas()
          if(mode==='play')ui.hint('已切换至兼容模式')
          document.getElementById('bootMessage').textContent='正在切换兼容模式'
        }
      })
    }
  }catch(err){console.warn('WebGL 初始化未完成，切换到兼容模式',err);ren=null}
}
if(!ren)useCanvas()
document.getElementById('bootMessage').textContent='布置枫隐台'
const environment = world(scene)
let budget=2200000, previousFps=0, frames=0, sampleStart=0,adjusted=0
function sampleFps(now){
  frames++
  if(!sampleStart)sampleStart=now
  if(now-sampleStart<750)return
  const fps=Math.round(frames*1000/(now-sampleStart))
  $('fps').textContent=(ren.software?'CPU · ':'')+fps+' FPS'
  if(!ren.software&&now-adjusted>2200){
    const old=budget
    if(fps<46&&previousFps<46&&previousFps>0)budget=Math.max(1250000,Math.round(budget*.82))
    else if(fps>=58&&previousFps>=58&&budget<2200000)budget=Math.min(2200000,Math.round(budget*1.12))
    if(old!==budget){adjusted=now;resize()}
  }
  sampleStart=now;frames=0;previousFps=fps
}


const $ = (id) => document.getElementById(id)
let mode = 'menu',
  from = 'menu',
  time = 0,
  entry = 0,
  motion = 'idle',
  slow = false,
  viewRot = -0.42,
  zoom = 1,
  drag = false,
  wasLocked = false,
  win = false
let sensitivity = 1,
  radius = 5.1,
  desiredRadius = 5.1,
  viewTilt = 0.05,
  edgeTurn = 0,
  lockMotion = 0,
  lastMotion = 0
const slider = $('sensitivity')
function changeSensitivity(value, save = true) {
  slider.value = String(value)
  sensitivity = slider.valueAsNumber / 100
  $('sensitivityValue').textContent = slider.value + '%'
  if (save) {
    try {
      localStorage.setItem('shuangdu.sensitivity', slider.value)
    } catch {}
  }
}
try {
  changeSensitivity(localStorage.getItem('shuangdu.sensitivity') || 100, false)
} catch {}
slider.oninput = () => changeSensitivity(slider.value)
$('cameraDefault').onclick = () => {
  changeSensitivity(100)
  desiredRadius = 5.1
  st.pitch = 0.29
}
let labels = new Map(),
  numbers = [],
  hintTime = 0,
  bannerTime = 0,
  flashTime = 0
function fmt(t) {
  return [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':')
}
const ui = {
  remove(e) {
    labels.get(e)?.remove()
    labels.delete(e)
  },
  banner(a, b) {
    $('banner').children[0].innerText = a
    $('banner').children[1].innerText = b
    bannerTime = 1.7
  },
  hint(t) {
    $('hint').innerText = t
    hintTime = 1.22
  },
  flash() {
    flashTime = 0.36
  },
  number(p, n, foe, heavy, part) {
    let el = document.createElement('div')
    el.innerText = foe ? n : '−' + n
    if (part) {
      const tag=document.createElement('small')
      tag.textContent=part
      el.append(tag)
    }
    if (!foe) el.style.color = '#ff846e'
    if (heavy) el.style.fontSize = '2.83em'
    $('numbers').append(el)
    numbers.push({ el, p, t: 0, x: Math.random() - 0.5 })
  },
  finish(v) {
    win = v
    if (win && !st.practice) saveClear(currentStageId, st.time, st.parries)
    overlay('result')
  },
}
const game = battle(scene, ui),
  { h, st, enemies } = game
if (location.hash === '#ds01') {
  window.__ds01 = {
    get mode() {
      return mode
    },
    get ended() {
      return st.ended
    },
    game,
    st,
    h,
    enemies,
    cam,
    valley: valleyMap,
  }
}
// The ink and frost fragments declare mediump. Match their shared uWrap
// uniform in the vertex stage before Three.js links the pooled materials.
scene.getObjectByName('FX')?.traverse(({ material }) => {
  if (material?.uniforms?.uWrap && material.fragmentShader.includes('precision mediump float;')) {
    material.precision = 'mediump'
  }
})
function screen(id) {
  for (let key of ['viewer', 'menu', 'worldmap', 'hud', 'overlay']) $(key).hidden = key !== id
  $('tools').hidden = id === 'hud'
}
const STAGES = [
  {
    id: 'practice',
    num: '练',
    title: '试剑坪',
    kicker: '演武 · 自由练招',
    sub: '不死傀儡 · 技能速冷',
    diff: '演武 · 无伤',
    foe: '试剑傀儡（不还手）',
    mode: '自由连招演练',
    desc: '枫隐台前试剑石坪，傀儡不会还手且技能冷却大幅缩短，适合熟悉三段连斩、振刀与墨霜绝技。',
    x: 165,
    y: 470,
    kind: 'practice',
    practice: true,
    stage: -1,
  },
  {
    id: 'stage1',
    num: '壹',
    title: '枫门探路',
    kicker: '第一关 · 枫隐山门',
    sub: '赤衣哨卫',
    diff: '难度 ★☆☆☆',
    foe: '赤衣哨卫 × 1（气血 108）',
    mode: '单关死斗',
    desc: '枫林石阶之外，赤衣哨卫横刀拦路。抓准其挥刀前摇以右键振刀破势，一鼓作气斩落。',
    x: 280,
    y: 382,
    kind: 'normal',
    practice: false,
    stage: 1,
    next: 'stage2',
  },
  {
    id: 'stage2',
    num: '贰',
    title: '霜林双卫',
    kicker: '第二关 · 红枫回廊',
    sub: '左右双卫',
    diff: '难度 ★★☆☆',
    foe: '赤衣左卫、右卫 × 2（气血 109）',
    mode: '双敌合击',
    desc: '左右双卫前后夹击，切忌贪刀。善用 Shift 闪身拉扯身位，以「卷霜」或「破浪」一并压制。',
    x: 475,
    y: 322,
    kind: 'normal',
    practice: false,
    stage: 2,
    next: 'stage3',
  },
  {
    id: 'stage3',
    num: '叁',
    title: '枫隐镇关',
    kicker: '第三关 · 枫隐正殿',
    sub: '镇关使 · 玄獠',
    diff: '难度 ★★★☆',
    foe: '镇关使 · 玄獠（首领 · 气血 325）',
    mode: '首领决战',
    desc: '镇关使玄獠手持重刃，重劈与旋风横扫威势骇人。精准振刀可打出硬直，乘势倾泻连斩。',
    x: 668,
    y: 246,
    kind: 'boss',
    practice: false,
    stage: 3,
    next: 'gauntlet',
  },
  {
    id: 'open',
    num: '游',
    title: '枫隐山河 · 开放探索',
    kicker: '开放地图 · 100m 无缝山河',
    sub: '四方关隘自由穿行',
    diff: '自由探索 · 5 强敌',
    foe: '哨卫 / 寒溪双卫 / 石林刀卫 / 镇关使',
    mode: '无缝大地图自由清剿',
    desc: '打通枫隐台四方门廊，可自由奔行至南·枫门古道、西·寒溪竹桥、东·试剑石林与北·镇关御阶，按任意顺序清剿强敌。穿过南门楼后，岔口右侧车辙通向西南芦滩旧渡，过溪后可绕开桥头双卫，沿旧石堰与东岸竹径回西门。',
    x: 475,
    y: 165,
    kind: 'grand',
    practice: false,
    stage: 99,
  },
  {
    id: 'gauntlet',
    num: '终',
    title: '千山霜渡',
    kicker: '全卷连战 · 完整试炼',
    sub: '三关连破',
    diff: '难度 ★★★★',
    foe: '哨卫 → 双卫 → 镇关使（三轮连战）',
    mode: '全卷三轮试炼（过关回血 48）',
    desc: '一刀横渡千山雪。自山门一路杀至枫隐正殿，连破三轮强敌，方证横刀绝境之境。',
    x: 805,
    y: 172,
    kind: 'grand',
    practice: false,
    stage: 0,
  },
]
const STORAGE_KEY = 'shuangdu.progress.v1'
let progress = {}
try {
  progress = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}
} catch {}
let currentStageId = 'open'
function getStage(id) {
  return STAGES.find((s) => s.id === id) || STAGES[1]
}
function saveClear(id, clearTime, parries) {
  if (!id || id === 'practice') return
  const prev = progress[id]
  progress[id] = {
    cleared: true,
    bestTime: prev?.bestTime ? Math.min(prev.bestTime, clearTime) : clearTime,
    bestParries: Math.max(prev?.bestParries || 0, parries),
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {}
}
function renderWorldMap() {
  const ns = 'http://www.w3.org/2000/svg'
  const wrap = $('mapNodes')
  wrap.innerHTML = ''
  const combatStages = STAGES.filter((s) => !s.practice)
  const clearedCount = combatStages.filter((s) => progress[s.id]?.cleared).length
  $('mapProgress').textContent = '已破关隘 ' + clearedCount + ' / ' + combatStages.length

  let lit = ''
  if (progress.stage1?.cleared) lit += 'M280,382 Q385,355 475,322 '
  if (progress.stage2?.cleared) lit += 'M475,322 Q580,295 668,246 '
  if (progress.stage3?.cleared) lit += 'M668,246 Q742,215 805,172 '
  $('trailLit').setAttribute('d', lit.trim())

  for (const s of STAGES) {
    const g = document.createElementNS(ns, 'g')
    const isCleared = !!progress[s.id]?.cleared
    const isSelected = s.id === currentStageId
    g.setAttribute(
      'class',
      'map-node ' + s.kind + (isCleared ? ' cleared' : '') + (isSelected ? ' selected' : ''),
    )
    g.setAttribute('transform', `translate(${s.x},${s.y})`)
    g.dataset.stage = s.id

    const r = s.kind === 'grand' ? 28 : s.kind === 'boss' ? 26 : 23
    g.innerHTML =
      `<circle class="ring-pulse" r="${r + 4}"/>` +
      `<circle class="ring-outer" r="${r}"/>` +
      `<circle class="ring-core" r="${r - 6}"/>` +
      `<text class="node-num" y="0">${s.num}</text>` +
      `<text class="node-label" y="${r + 22}">${s.title}</text>` +
      `<text class="node-sub" y="${r + 39}">${s.sub}</text>` +
      `<g class="cleared-stamp" transform="translate(${r - 4},${-r + 2}) rotate(8)">` +
      `<rect x="-15" y="-9" width="30" height="18" rx="2" fill="#b93723" stroke="#ffd5ba" stroke-width="1"/>` +
      `<text x="0" y="1" font-size="10" fill="#fff2dc" text-anchor="middle" dominant-baseline="central">已破</text></g>`
    g.onclick = () => selectStage(s.id)
    g.ondblclick = () => launchStage(s.id)
    wrap.appendChild(g)
  }
  updateMapCard()
}
function updateMapCard() {
  const s = getStage(currentStageId)
  const rec = progress[s.id]
  $('mapStageKicker').textContent = s.kicker
  $('mapStageTitle').textContent = s.title
  $('mapStageDiff').textContent = s.diff
  const badge = $('mapStageBadge')
  badge.textContent = s.practice ? '演武' : rec?.cleared ? '已破' : '未破'
  badge.classList.toggle('done', !!rec?.cleared)
  $('mapStageDesc').textContent = s.desc
  $('mapStageFoe').textContent = s.foe
  $('mapStageMode').textContent = s.mode
  $('mapStageRecord').textContent = s.practice
    ? '自由练招（无计时）'
    : rec?.cleared
      ? '最快 ' + fmt(rec.bestTime) + ' · 振刀 ' + rec.bestParries + ' 次'
      : '尚无破关记录'
  $('mapEnter').textContent = s.practice ? '进入试剑坪' : '出刀入关'
}
function selectStage(id) {
  currentStageId = id
  for (const el of $('mapNodes').children) el.classList.toggle('selected', el.dataset.stage === id)
  updateMapCard()
}
function openMap(focusId) {
  if (focusId) currentStageId = focusId
  mode = 'worldmap'
  release()
  screen('worldmap')
  $('help').hidden = false
  game.clear()
  h.p.set(0, 0, 0)
  h.o.visible = true
  numbers.forEach((n) => n.el.remove())
  numbers = []
  renderWorldMap()
}
function launchStage(id) {
  const s = getStage(id || currentStageId)
  currentStageId = s.id
  play(s.practice, s.stage)
}
function overlay(type) {
  from = mode
  mode = type
  sampleStart=frames=previousFps=0
  screen('overlay')
  release()
  let final = type === 'result',
    paused = type === 'pause'
  const stg = getStage(currentStageId)
  $('heading').innerText = final ? (win ? '踏雪过关' : '惜败') : paused ? '暂歇' : '招式谱'
  $('subtitle').innerText = final ? stg.title + '  ·  ' + fmt(st.time) : '横刀客  ·  沈砚'
  $('instructions').hidden = final
  $('cameraSettings').hidden = final
  $('tip').innerText = final
    ? '击败 ' + st.kills + ' 人　　造成 ' + st.damage + ' 点伤害　　振刀 ' + st.parries + ' 次'
    : '滚轮调整镜头远近，锁敌时横移鼠标可解除锁定。\nQ 切换刀路，数字 1 至 4 直选高斩、平斩、切腰、扫腿。'
  $('continue').innerText = final
    ? win && stg.next
      ? '前往下一关'
      : '再战一局'
    : paused
      ? st.open && st.cleared
        ? '继续游览'
        : '继续试炼'
      : '我知道了'
  $('toMap').hidden = type === 'help'
  $('quit').hidden = type === 'help'
  $('settle').hidden = !(paused && st.open && st.cleared)
  $('help').hidden = true
}
function resume() {
  $('help').hidden = false
  if (mode === 'help') {
    mode = from
    screen(mode)
    return
  }
  if (mode === 'result') {
    const stg = getStage(currentStageId)
    if (win && stg.next) return launchStage(stg.next)
    return launchStage(currentStageId)
  }
  mode = 'play'
  screen('hud')
  lock()
}
function release() {
  wasLocked = false
  edgeTurn = lockMotion = 0
  drag = false
  game.keys.clear()
  game.clearAttacks()
  if (document.pointerLockElement) document.exitPointerLock()
}
function lock() {
  initAudio()
  try {
    ren.domElement.requestPointerLock()?.catch(() => {})
  } catch {}
}
function menu() {
  mode = 'menu'
  release()
  screen(mode)
  $('help').hidden = false
  game.clear()
  h.p.set(0, 0, 0)
  h.o.visible = true
  numbers.forEach((n) => n.el.remove())
  numbers = []
}
function play(practice, stage = 0) {
  mode = 'play'
  radius = desiredRadius
  lock()
  screen('hud')
  $('help').hidden = false
  numbers.forEach((n) => n.el.remove())
  numbers = []
  hintTime = flashTime = 0
  game.reset(practice, stage)
}
function view() {
  mode = 'viewer'
  screen(mode)
  viewRot = -0.49
  viewTilt = 0.05
  zoom = 1
  showPage(false)
}
function choose(m) {
  motion = m
  entry = 0
  for (let b of $('motions').children) b.classList.toggle('selected', b.dataset.motion === m)
}
function showPage(regions){
  const motions=$('motions')
  motions.replaceChildren()
  motions.classList.toggle('zones',regions)
  $('stances').classList.toggle('selected',!regions)
  $('reactions').classList.toggle('selected',regions)
  for(const [key,label] of Object.entries(regions?examples:names)){
    const b=document.createElement('button')
    b.innerText=regions?label[0]:label
    b.dataset.motion=key
    b.onclick=()=>choose(key)
    motions.append(b)
  }
  choose(regions?'hitHead':'idle')
}
$('stances').onclick=()=>showPage(false)
$('reactions').onclick=()=>showPage(true)
$('speed').onclick = () => {
  slow = !slow
  $('speed').classList.toggle('selected', slow)
}
$('openExplore').onclick = () => launchStage('open')
$('start').onclick = () => openMap()
$('practice').onclick = () => launchStage('practice')
$('model').onclick = view
$('back').onclick = $('quit').onclick = $('mapBack').onclick = menu
$('mapEnter').onclick = () => launchStage(currentStageId)
$('toMap').onclick = () => openMap(win && getStage(currentStageId).next ? getStage(currentStageId).next : currentStageId)
$('continue').onclick = resume
$('settle').onclick = () => {
  if (!st.open || !st.cleared) return
  if (game.settle()) ui.finish(true)
}
$('help').onclick = () => overlay('help')
$('sound').onclick = () => {
  initAudio()
  $('sound').classList.toggle('off', mute())
  sfx('guard')
}
$('full').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen().catch(() => {})
}
document.addEventListener('pointerlockchange', () => {
  edgeTurn = 0
  if (document.pointerLockElement) {
    wasLocked = true
    if (mode !== 'play') release()
  } else if (wasLocked && mode === 'play') overlay('pause')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play') overlay('pause')
})
window.addEventListener('blur', () => {
  game.keys.clear()
  drag = false
  if (mode === 'play') overlay('pause')
})
window.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button,input,label')) return
  drag = true
  if (mode === 'play') {
    if (!document.pointerLockElement) lock()
    if (e.button === 0) game.request('attack')
    if (e.button === 2) game.request('guard')
    if (e.button === 1) {
      lockMotion = 0
      game.request('lock')
    }
  }
})
window.addEventListener('pointerup', () => (drag = false))
// Manual input owns the camera. Ignore only tiny hand tremors in explicit lock-on.
function look(horizontal, vertical) {
  if (horizontal) st.lock = null
  st.yaw += horizontal
  st.pitch = clamp(st.pitch + vertical, -0.275, 1.22)
}
function keyCamera(dt) {
  const held = (key) => Number(game.keys.has('Arrow' + key))
  const x = held('Right') - held('Left'),
    y = held('Down') - held('Up')
  const rate = dt * Math.sqrt(sensitivity)
  look((x || edgeTurn) * rate * 3.35, y * rate * 1.95)
}
document.documentElement.addEventListener('mouseleave', () => (edgeTurn = 0))
window.addEventListener('mousemove', (e) => {
  const dx = e.movementX,
    dy = e.movementY
  if (mode === 'viewer' && drag) {
    viewRot += dx * 0.009 * sensitivity
    viewTilt = clamp(viewTilt + dy * 0.005 * sensitivity, -0.19, 1.12)
  }
  if (mode !== 'play') return
  // Embedded browsers may reject Pointer Lock. Moving to an edge still enables a full turn.
  edgeTurn = document.pointerLockElement
    ? 0
    : clamp((e.clientX - innerWidth + 22) / 21) - clamp((22 - e.clientX) / 22)
  let horizontal = dx
  if (st.lock) {
    if (e.timeStamp - lastMotion > 180) lockMotion = 0
    lastMotion = e.timeStamp
    lockMotion += dx
    horizontal = Math.abs(lockMotion) >= 8 ? lockMotion : 0
  } else lockMotion = 0
  look(horizontal * 0.00485 * sensitivity, dy * 0.00365 * sensitivity)
})
window.addEventListener(
  'wheel',
  (e) => {
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1)
    if (mode === 'viewer') zoom = clamp(zoom + delta * 0.00065, 0.43, 1.32)
    if (mode === 'play') {
      e.preventDefault()
      desiredRadius = clamp(desiredRadius + delta * 0.004, 3.35, 8)
    }
  },
  { passive: false },
)
window.addEventListener('keydown', (e) => {
  let c = e.code
  if (
    mode === 'play' &&
    [
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Tab',
      'Space',
      'ShiftLeft',
      'ShiftRight',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
    ].includes(c)
  )
    e.preventDefault()
  if (mode === 'play') game.keys.add(c)
  if (e.repeat) return
  if (c === 'Escape' || c === 'KeyP') {
    if (mode === 'play') overlay('pause')
    else if (mode === 'viewer' || mode === 'worldmap' || mode === 'result') menu()
    else if (['pause', 'help'].includes(mode)) resume()
    return
  }
  if (mode === 'worldmap' && (c === 'Enter' || c === 'Space')) {
    e.preventDefault()
    launchStage(currentStageId)
    return
  }
  if (mode === 'play') {
    let m = {
      Space: 'jump',
      ShiftLeft: 'roll',
      ShiftRight: 'roll',
      Tab: 'lock',
      KeyE: 'hook',
      KeyF: 'wave',
      KeyR: 'storm',
      KeyQ:'level',
      Digit1:'high',Digit2:'mid',Digit3:'waist',Digit4:'low',
      KeyJ: 'attack',
      KeyK: 'guard',
    }[c]
    if (m === 'lock') lockMotion = 0
    if (m) game.request(m)
  }
})
window.addEventListener('keyup', (e) => game.keys.delete(e.code))
function project(el, position) {
  let p = position.clone().project(cam)
  el.hidden = p.z > 1 || p.z < 0 || Math.abs(p.x) > 1.09
  if (!el.hidden) {
    el.style.left = (p.x * 0.5 + 0.5) * 100 + '%'
    el.style.top = (-p.y * 0.5 + 0.5) * 100 + '%'
  }
}
function setText(id, s) {
  if ($(id).textContent !== s) $(id).textContent = s
}
function hud(dt) {
  hintTime -= dt
  bannerTime -= dt
  flashTime -= dt
  $('clock').style.opacity = bannerTime > 0 ? 0 : 1
  $('banner').style.opacity = bannerTime > 0 ? 1 : 0
  $('hint').style.opacity = hintTime > 0 ? 1 : 0
  $('hurt').style.opacity = clamp(flashTime * 2.3)
  setText('lockState', st.lock ? '解锁' : '锁定')
  setText('clock', fmt(st.time))
  setText('height',{'1':'高斩','0':'平斩','-0.5':'切腰','-1':'扫腿'}[st.level])
  const last=st.lastHit
  setText('wound',last&&(st.practice||st.time-last.time<1.7)?
    (last.foe?names[last.skill]+' · 命中':'沈砚 · 伤及')+last.part:'')
  setText('hptext', h.hp + ' / ' + h.max)
  $('health').style.width = (h.hp / h.max) * 100 + '%'
  $('stam').style.width = h.energy + '%'
  const zoneName = (p) => valleyMap.placeAt(p.x, p.z)
  setText(
    'round',
    st.practice
      ? '枫隐台 · 练招'
      : st.open
        ? zoneName(h.p)
        : st.stage > 0
          ? getStage(currentStageId).title
          : '枫隐台　' + ['', '壹', '贰', '叁'][st.round] + ' / 叁',
  )
  setText(
    'goal',
    st.practice
      ? '累计伤害　' + st.damage
      : st.open
        ? '开放探索　已清剿 ' + st.kills + ' / 5' + (st.cleared ? '　可继续游览或按 P 结算' : '')
        : st.next
          ? '下一轮即将开始'
          : '击败' + ['', '赤衣哨卫', '左右双卫', '镇关使'][st.round],
  )
  const mm = $('minimap')
  mm.hidden = !st.open
  if (st.open) {
    const ctx = mm.getContext('2d'),
      w = mm.width,
      c = w / 2,
      sc = (w * 0.44) / 50
    const mx = (x) => c + x * sc,
      mz = (z) => c + z * sc
    ctx.clearRect(0, 0, w, w)
    ctx.fillStyle = '#101e28'
    ctx.fillRect(0, 0, w, w)
    // 西南新地形
    ctx.fillStyle = '#343a2f'
    for (const r of valleyMap.LAND)
      ctx.fillRect(mx(r.x1), mz(r.z1), (r.x2 - r.x1) * sc, (r.z2 - r.z1) * sc)
    // 枫隐台、大道与寒溪
    ctx.fillStyle = '#263b46'
    ctx.fillRect(mx(-15), mz(-15), 30 * sc, 30 * sc)
    ctx.strokeStyle = '#edc88888'
    ctx.lineWidth = 1
    ctx.strokeRect(mx(-15), mz(-15), 30 * sc, 30 * sc)
    ctx.fillStyle = '#243a47'
    ctx.fillRect(mx(-3.8), mz(-50), 7.6 * sc, 100 * sc)
    ctx.fillRect(mx(-50), mz(-3.8), 100 * sc, 7.6 * sc)
    ctx.fillStyle = '#3c8a9499'
    ctx.fillRect(mx(valleyMap.STREAM.x1), mz(valleyMap.STREAM.z1), 6.4 * sc, 100.8 * sc)
    // 竹桥、旧石堰、旧渡
    ctx.fillStyle = '#b8a273'
    ctx.fillRect(mx(valleyMap.BRIDGE.x1), mz(valleyMap.BRIDGE.z1), 9.2 * sc, 7.8 * sc)
    ctx.fillStyle = '#9e9175'
    ctx.fillRect(mx(-27.2), mz(valleyMap.WEIR.z - valleyMap.WEIR.half), 6.4 * sc, valleyMap.WEIR.half * 2 * sc)
    ctx.fillRect(mx(-27.2), mz(valleyMap.FERRY.z - valleyMap.FERRY.half), 6.4 * sc, valleyMap.FERRY.half * 2 * sc)
    // 地图上的实际通路
    ctx.strokeStyle = '#d0ad70'
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (const p of Object.values(valleyMap.PATHS)) {
      ctx.lineWidth = Math.max(1.1, p.width * sc * 0.75)
      ctx.beginPath()
      p.points.forEach(([x, z], i) => (i ? ctx.lineTo(mx(x), mz(z)) : ctx.moveTo(mx(x), mz(z))))
      ctx.stroke()
    }
    // 守敌实际警戒圈（回守状态为青、追击为亮黄）
    for (const e of enemies) {
      if (e.dead) continue
      const r = (e.alert || 15.5) * sc
      ctx.beginPath()
      ctx.arc(mx(e.p.x), mz(e.p.z), r, 0, Math.PI * 2)
      ctx.setLineDash([2, 3])
      ctx.lineWidth = 0.9
      ctx.strokeStyle =
        e.state === 'chase' ? '#ffbd54cc' : e.state === 'return' ? '#8fe8cd99' : '#ff6a3d66'
      ctx.stroke()
      ctx.setLineDash([])
    }
    // 地名（短标）
    ctx.font = '8px KaiTi, STKaiti, serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f4e2c0d9'
    for (const [label, x, z] of [
      ['枫隐台', 0, 2],
      ['南门', 0, 24.6],
      ['旧渡', -24, 32.2],
      ['石堰', -24, 21],
      ['观桥', -40, 21],
      ['竹径', -18.1, 10.5],
      ['西门', -15.2, -2.4],
    ])
      ctx.fillText(label, mx(x), mz(z))
    // 脱战/观察点
    ctx.save()
    ctx.translate(mx(-40), mz(21))
    ctx.rotate(Math.PI / 4)
    ctx.strokeStyle = '#96f0d4'
    ctx.lineWidth = 1.2
    ctx.strokeRect(-2.4, -2.4, 4.8, 4.8)
    ctx.restore()
    for (let e of enemies) {
      if (e.dead) continue
      const chase = e.state === 'chase'
      ctx.fillStyle = chase ? '#ffe08a' : e.type === 2 ? '#ffd166' : '#ff5a36'
      ctx.beginPath()
      ctx.arc(mx(e.p.x), mz(e.p.z), e.type === 2 ? 4.2 : 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#1b1010cc'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(mx(e.home?.x ?? e.p.x), mz(e.home?.z ?? e.p.z), 1.5, 0, Math.PI * 2)
      ctx.stroke()
    }
    const px = mx(h.p.x),
      pz = mz(h.p.z)
    ctx.fillStyle = '#76fff3'
    ctx.beginPath()
    ctx.arc(px, pz, 3.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#76fff3cc'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(px, pz)
    ctx.lineTo(px + Math.sin(h.o.rotation.y) * 9, pz + Math.cos(h.o.rotation.y) * 9)
    ctx.stroke()
  }
  $('combo').style.opacity = st.hits > 1 ? 1 : 0
  if ($('combo').dataset.n != st.hits) {
    $('combo').innerHTML = '<b>' + st.hits + '</b> 连击'
    $('combo').dataset.n = st.hits
  }
  for (let [key, cd] of Object.entries(h.cd)) {
    let el = $(key)
    el.classList.toggle('cool', cd > 0)
    el.querySelector('em').textContent = cd > 0 ? cd.toFixed(1) : ''
  }
  const labelCandidates = []
  for (let e of enemies) {
    let el = labels.get(e)
    if (!el) {
      el = document.createElement('div')
      el.innerHTML = '<div class="tell"></div><span></span><div class="gauge life"><i></i></div>'
      labels.set(e, el)
      $('enemyLayer').append(el)
    }
    const labelAt = e.p.clone().add(V(0, e.type === 2 ? 2.74 : 2.23, 0))
    project(el, labelAt)
    // In open exploration only nearby, visible guards show a nameplate and
    // health bar. Far guards and guards behind rocks, trees, railings or a
    // wall stay silent until the player can actually see them.
    let hideLabel = e.dead
    if (st.open && !hideLabel) {
      const distance = Math.hypot(e.p.x - h.p.x, e.p.z - h.p.z)
      if (distance > 26) hideLabel = true
      else {
        const ray = labelAt.clone().sub(cam.position)
        const len = ray.length()
        if (len > 0.02) {
          const clear = valleyMap.cameraLimit(
            cam.position.x,
            cam.position.y,
            cam.position.z,
            ray.x / len,
            ray.y / len,
            ray.z / len,
            len,
          )
          if (clear < len - 0.3) hideLabel = true
        }
      }
    }
    if (hideLabel) el.hidden = true
    el.classList.toggle('targeted', st.lock === e)
    el.children[0].textContent = e.warning.visible
      ? e.act === 'cleave'
        ? '重斩 !'
        : '斩 !'
      : e.stun > 0.39
        ? '硬直'
        : ''
    el.children[1].textContent = (st.lock === e ? '◆  ' : '') + e.name
    el.children[2].classList.toggle('boss', e.type === 2)
    el.querySelector('i').style.width = (e.hp / e.max) * 100 + '%'
    if (!el.hidden && st.open) {
      const p = labelAt.clone().project(cam)
      labelCandidates.push({
        el,
        x: p.x,
        y: p.y,
        priority: st.lock === e ? 0 : e.state === 'chase' || e.state === 'return' ? 1 : 2,
        distance: Math.hypot(e.p.x - h.p.x, e.p.z - h.p.z),
      })
    }
  }
  if (st.open) {
    // At observation distance the twin guards can project almost onto the same
    // pixel. Keep the locked/active/closer label and hide only the overlapping
    // duplicate, so two bars never pile into one unreadable stack.
    labelCandidates.sort((a, b) => a.priority - b.priority || a.distance - b.distance)
    const placed = []
    for (const c of labelCandidates) {
      if (placed.some((q) => Math.abs(q.x - c.x) < 0.18 && Math.abs(q.y - c.y) < 0.085)) {
        c.el.hidden = true
      } else {
        placed.push(c)
      }
    }
  }
  for (let i = numbers.length - 1; i >= 0; i--) {
    let n = numbers[i]
    n.t += dt
    project(n.el, n.p.clone().add(V(n.x, 0.4 + n.t * 1.5, 0)))
    n.el.style.opacity = clamp((0.79 - n.t) * 3)
    if (n.t > 0.79) {
      n.el.remove()
      numbers.splice(i, 1)
    }
  }
}
function camera(play, viewing, dt) {
  cam.clearViewOffset()
  if (play) {
    // Move along the viewing ray at the arena edge so walls never change the yaw.
    radius = mix(radius, desiredRadius, 1 - Math.exp(-dt * 15))
    const a = st.yaw,
      p = st.pitch
    const fwd = V(Math.sin(a), 0, -Math.cos(a)),
      side = V(Math.cos(a), 0, Math.sin(a))
    const target = h.p.clone().addScaledVector(side, Math.min(0.82, radius * 0.15))
    const ground = st.open ? valleyMap.heightAt(h.p.x, h.p.z) : 0
    const air = Math.max(0, h.p.y - ground)
    target.y = ground + 1.24 + air * 0.51
    const reach = radius * Math.cos(p)
    let dist = reach
    const edgeLimit = st.open ? 50.8 : 15.18
    for (const axis of ['x', 'z']) {
      const dir = -fwd[axis]
      if (Math.abs(dir) > 1e-5) dist = Math.min(dist, (edgeLimit - Math.sign(dir) * target[axis]) / Math.abs(dir))
    }
    const pose = () => {
      const cut = reach - dist
      const height = target.y + Math.sin(p) * radius
      const rise = Math.min(2.3, cut * 0.64)
      const pos = target.clone().addScaledVector(fwd, -dist)
      const floor = st.open ? Math.max(0.24, valleyMap.heightAt(pos.x, pos.z) + 0.28) : 0.24
      pos.y = Math.max(floor, height) + rise
      return { pos, cut, height, floor }
    }
    // In the open valley, pull the camera in front of tree trunks, rocks, the
    // bridge rails and the courtyard rails instead of letting them hide 沈砚.
    if (st.open) {
      for (let i = 0; i < 3; i++) {
        const { pos } = pose()
        const ray = pos.clone().sub(target)
        const len = ray.length()
        if (len < 0.02) break
        const clear = valleyMap.cameraLimit(
          target.x,
          target.y,
          target.z,
          ray.x / len,
          ray.y / len,
          ray.z / len,
          len,
        )
        if (clear >= len - 0.03) break
        const next = Math.max(0.35, dist * Math.max(0.16, clear / len))
        if (next >= dist - 0.01) break
        dist = next
      }
    }
    const shot = pose()
    cam.position.copy(shot.pos)
    target.y += Math.max(0, shot.floor - shot.height) * 0.44
    // Damped directional recoil in camera space. No input yaw/pitch changes.
    const age=st.kickAge
    const kick=ren.software||age>.27?0:st.shake*Math.exp(-age*10)
    const impulse=kick*Math.cos(37*age)
    cam.position.addScaledVector(side,st.kickX*impulse*.43)
    cam.position.y+=st.kickY*impulse*.50
    target.addScaledVector(side,st.kickX*impulse*.19)
    target.y+=st.kickY*impulse*.24
    cam.lookAt(target)
    cam.fov=57-kick*8+Math.min(12,shot.cut*4)
  } else {
    const a = viewing ? 0.05 : 0.68
    let r =
      (viewing ? 4.39 * zoom * (motion === 'jump' ? 1.52 : ['cleave','combo'].includes(motion) ? 1.42 : motion === 'guard' ? 1.17 : motion === 'fall' ? 1.23 : 1) : 4.29) *
      Math.max(1, 1.52 / cam.aspect)
    const focus = viewing
      ? (motion === 'jump' ? 1.55 : ['cleave','combo'].includes(motion) ? 1.47 : motion === 'guard' ? 1.19 : motion === 'fall' ? 0.86 : 1.03) + Math.max(0, 1 - zoom) * 0.82
      : 1.02
    const depth = viewing ? r * Math.cos(viewTilt) : r
    cam.position.set(
      depth * Math.sin(a),
      viewing ? Math.max(0.18, focus + r * Math.sin(viewTilt)) : 0.83,
      depth * Math.cos(a),
    )
    cam.lookAt(0, focus, 0)
    cam.fov = 31
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      -innerWidth * (viewing ? 0.147 : 0.216),
      0,
      innerWidth,
      innerHeight,
    )
  }
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
function resize() {
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
  cam.aspect=w/h
  if(ren.software)ren.setSize(w,h)
  else ren.setDrawingBufferSize(w,h,Math.min(devicePixelRatio,1.5,Math.sqrt(budget/(w*h))))
  ren.domElement.style.width=w+'px'
  ren.domElement.style.height=h+'px'
}
window.addEventListener('resize', resize)
let last = performance.now()
function frame(now) {
  let dt = clamp((now - last) / 1000, 0, 0.068)
  last = now
  if (['play', 'menu', 'viewer', 'worldmap'].includes(mode)) {
    sampleFps(now)
    time += dt
    let playing = mode === 'play',
      viewing = mode === 'viewer'
    if (playing) {
      keyCamera(dt)
      // Equal substeps avoid a 0.03 ms tail on typical 16.7 ms frames.
      // Tiny remainder steps used to reset the animation interpolation.
      const steps=Math.max(1,Math.ceil(dt*60-.01))
      if(dt>.0001)for(let i=0;i<steps && mode==='play';i++)game.update(dt/steps)
    } else {
      entry += dt * (slow ? 0.5 : 1)
      let m = viewing ? motion : 'idle',
        u = (entry % (duration[m] + (['run', 'idle'].includes(m) ? 0 : 0.42))) / duration[m]
      u = clamp(u)
      h.p.y = m === 'jump' ? jumpHeight(u) : 0
      h.o.rotation.y = viewing ? viewRot : -0.14 + 0.044 * Math.sin(time * 0.5)
      pose(h.a, viewing ? entry : time, m, u)
      if (!viewing) {
        h.a.head.rotation.y += 0.39
        h.a.head.rotation.x += 0.045
        h.a.sword.rotateX(0.22)
        h.a.tails.forEach((chain, i) => {
          chain[0].rotation.y = -1.52 + i * 0.27
          chain[0].rotation.x = -0.19 + i * 0.067
          chain[1].rotation.x = -0.06 + 0.084 * Math.sin(time * 3.54 + i)
        })
      }
    }
    camera(playing, viewing, dt)
    environment(time, cam)
    if (playing) hud(dt)
    try{
      ren.render(scene,cam)
      if(!ren.software&&ren.getContext().isContextLost()){
        useCanvas()
        ren.render(scene,cam)
      }
    }catch(err){
      if(ren.software)throw err
      console.warn('3D 绘制异常，切换到兼容模式',err)
      useCanvas()
      ren.render(scene,cam)
    }
  }
  requestAnimationFrame(frame)
}
menu()
resize()
if(!ren.software)try{ren.compile(scene,cam)}catch{}
document.getElementById('bootMessage').textContent='绘制首帧'
frame(last)
loading.hidden = true
