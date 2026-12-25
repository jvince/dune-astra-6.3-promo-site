import * as THREE from 'three'

const $ = s => document.querySelector(s)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const pages = [...document.querySelectorAll('section')]
pages[3].append($('.trailer').cloneNode(true))
const dialog = $('dialog')
const chapters = [...document.querySelectorAll('nav button')]
const clamp = n => Math.max(0, Math.min(3,n))
let target = 0, position = 0, current = -1
function go(n) {
  clearTimeout(wheelTimer)
  wheelTimer=null
  distance=0
  target = clamp(n)
  dialog.close()
}
chapters.forEach((button,i)=>button.onclick=()=>go(i))
$('#menu').onclick = $('#progress').onclick = () => dialog.showModal()
$('#close').onclick = () => dialog.close()
$('#next').onclick = () => go(current===3 ? 0 : current+1)
$('#full').hidden = !document.fullscreenEnabled
$('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
document.onfullscreenchange = () => {
  const full = !!document.fullscreenElement
  $('#full').ariaLabel = full ? 'Exit fullscreen' : 'Enter fullscreen'
  $('#full path').setAttribute('d',full?'M8 1V8H1M16 1V8H23M1 16H8V23M16 23V16H23':'M1 8V1H8M16 1H23V8M23 16V23H16M8 23H1V16')
}
let wheelTimer, startY, origin, distance=0
window.onwheel = e => {
  if(dialog.open || e.ctrlKey) return
  if(!wheelTimer) origin=Math.round(target)
  distance+=e.deltaY*(e.deltaMode?36:1)
  target=clamp(origin+Math.max(-1,Math.min(1,distance/380)))
  clearTimeout(wheelTimer)
  wheelTimer=setTimeout(()=>{
    target=clamp(origin+(Math.abs(distance)>24?Math.sign(distance):0))
    wheelTimer=null
    distance=0
  },160)
}
window.ontouchstart=e=>startY=e.touches[0].clientY
window.ontouchend=e=>{
  const dy=startY-e.changedTouches[0].clientY
  if(!dialog.open && Math.abs(dy)>35) go(Math.round(target)+Math.sign(dy))
}
window.onkeydown=e=>{
  if(dialog.open) return
  const step={ArrowDown:1,ArrowRight:1,PageDown:1,ArrowUp:-1,ArrowLeft:-1,PageUp:-1,Home:-3,End:3}[e.key]
  if(step) go(Math.round(target)+step)
}

// Filtered noise produces wind and a low rumble.
let audio, enabled=false
$('#sound').onclick=()=>{
  if(!audio){
    audio=new AudioContext()
    const noise=audio.createBuffer(1,audio.sampleRate*6,audio.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
    const source=audio.createBufferSource()
    source.buffer=noise
    source.loop=true
    const filter=audio.createBiquadFilter()
    filter.frequency.value=175
    const lfo=audio.createOscillator(), gain=audio.createGain()
    lfo.frequency.value=.11
    gain.gain.value=95
    lfo.connect(gain).connect(filter.frequency)
    lfo.start()
    source.connect(filter).connect(audio.destination)
    source.start()
  }
  enabled=!enabled
  enabled ? audio.resume() : audio.suspend()
  $('#sound span').textContent=enabled?'Sound on':'Sound off'
  $('#sound').ariaPressed=String(enabled)
}

const files=['maw','throat','spice','desert']
const world=$('#world')
const pointer=new THREE.Vector2(), offset=new THREE.Vector2()
window.onpointermove=e=>pointer.set(e.clientX/innerWidth-.5,.5-e.clientY/innerHeight)

// Project each ring onto the texture from its entrance camera position.
function tunnel(index){
  const vertices=[], uv=[], indices=[], colours=[]
  const segments=320, rows=180
  for(let j=0;j<=rows;j++){
    const r=2.25*Math.pow(.041,j/rows)
    for(let k=0;k<=segments;k++){
      const a=k/segments*2*Math.PI
      const x=r*Math.cos(a), y=r*Math.sin(a)
      const ridge=Math.sin(j*.53+Math.sin(7*a)+.5*Math.sin(19*a))
      const depth=(1+.055*ridge+.035*Math.sin(43*a+j*.04))/(r+.09)
      vertices.push(x*depth,y*depth,-depth)
      uv.push(.5+x/3.56,.5+y/2)
      const fade=THREE.MathUtils.smoothstep(r,.094,index===0?.38:.52)
      colours.push(.02+.98*fade,.005+.995*fade,fade,THREE.MathUtils.smoothstep(r,.093,.15))
      if(j && k){
        const n=j*(segments+1)+k
        indices.push(n-segments-2,n-segments-1,n,n-segments-2,n,n-1)
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setIndex(indices)
  for(const [name,data,size] of [['position',vertices,3],['uv',uv,2],['color',colours,4]])
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,size))
  return geo
}
function setup(){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true})
  world.append(renderer.domElement)
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(90,1,.01,50)
  const loader=new THREE.TextureLoader(), maps={}
  const layers=files.map((name,i)=>{
    const map=maps[name]??=loader.load('/'+name+'.png',()=>{if(i===0) world.style.background='#090403'})
    map.colorSpace=THREE.SRGBColorSpace
    const mesh=new THREE.Mesh(i===3?new THREE.PlaneGeometry(35.6,20):tunnel(i),new THREE.MeshBasicMaterial({
      map,transparent:true,vertexColors:i!==3,side:THREE.DoubleSide,depthWrite:false,
      color:i===2?0xddeeff:0xffffff
    }))
    mesh.renderOrder=3-i
    mesh.material.forceSinglePass=true
    mesh.position.z=i===3?-22:-4*i
    scene.add(mesh)
    return mesh
  })
  const dust=new THREE.BufferGeometry()
  const coords=Array.from({length:950},()=>[(Math.random()-.5)*10,(Math.random()-.5)*9,1-Math.random()*19]).flat()
  dust.setAttribute('position',new THREE.Float32BufferAttribute(coords,3))
  const motes=new THREE.Points(dust,new THREE.PointsMaterial({color:0xffbc71,transparent:true,opacity:.43,size:.007,blending:THREE.AdditiveBlending}))
  motes.renderOrder=5
  scene.add(motes)
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.fov=2*Math.atan(.94*Math.min(1,1.78/camera.aspect))*180/Math.PI
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
    renderer.setSize(innerWidth,innerHeight)
  }
  window.onresize=resize
  resize()
  return (p,t)=>{
    offset.lerp(pointer,.045)
    camera.position.set(offset.x*.08,offset.y*.08,-4*p)
    camera.rotation.z=.12*Math.sin(Math.PI*p)
    layers.forEach((mesh,i)=>{
      const d=p-i
      mesh.visible=d>=-1.3 && d<1 && !!mesh.material.map.image
      mesh.material.opacity=THREE.MathUtils.smoothstep(d,-1,-.32)*(1-THREE.MathUtils.smoothstep(d,.67,1))
      if(i<3){
        const expand=1+Math.max(0,-d)*10
        mesh.scale.set(expand*Math.min(1,Math.max(.48,camera.aspect)),expand,1)
      }
      if(i===2) mesh.rotation.z=.025*Math.sin(t*.3)
      if(i===3) mesh.position.z=-22+4*(p-3)
    })
    motes.rotation.z=t*.018
    motes.position.y=.18*Math.sin(t*.22)
    renderer.render(scene,camera)
  }
}
let draw
try{if(!reduced) draw=setup()}catch(error){console.warn(error)}
let last=0
function frame(now){
  const dt=Math.min(.08,(now-last)/1000)
  last=now
  position=draw ? position+(target-position)*(1-Math.exp(-dt*4.3)) : Math.round(target)
  if(Math.abs(position-target)<.0005) position=target
  const chapter=Math.round(position)
  if(chapter!==current){
    current=chapter
    pages.forEach((page,i)=>{
      page.hidden=i!==current
      chapters[i].ariaCurrent=String(current===i)
    })
    $('#progress strong').textContent='0'+(current+1)
    $('#next span').textContent=current===3?'Return to start':current?'Continue':matchMedia('(pointer:coarse)').matches?'Swipe to enter':'Scroll to enter'
    $('#next svg').style.rotate=current===3?'180deg':'0deg'
    if(!draw) world.style.backgroundImage='url(/'+files[current]+'.png)'
  }
  const d=position-current
  pages[current].style.opacity=Math.max(0,1-Math.abs(d)*2.6)
  pages[current].style.transform='scale('+(1+d*.42)+')'
  $('#progress').style.setProperty('--part',(position+1)*25+'%')
  draw?.(position,now*.001)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
