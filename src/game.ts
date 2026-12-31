import * as T from 'three'
import { createAvatar,createSheep } from './avatar'
import { createVillage } from './village'
import { createFestival } from './festival'
import { midnight,spawn,lookKey,distance,type Profile } from './model'
import { play,tickSound } from './fx'
import { createEars } from './sound/ears'
import { createSigns } from './games/signs'
import { createBoard } from './board'
import { createSignpost } from './games/signpost'
import { createRankBoards } from './games/rankBoards'
import { createSnow } from './games/snow'
import type { VillageLink } from './link'
import { actionKey,performer } from './actions'
type Puppet=ReturnType<typeof createAvatar>
type Model={avatar:Puppet;key:string;tag:HTMLDivElement;name:HTMLElement;message:HTMLElement;shadow:T.Mesh;near:boolean}
export type Game=ReturnType<typeof startGame>
type Settings={paused:boolean,reduced:boolean,labels:boolean,free:boolean,low:boolean,chase:boolean}
const clamp=T.MathUtils.clamp
const mix=T.MathUtils.lerp
const ease=(t:number)=>T.MathUtils.smoothstep(t,0,1)
const TAU=Math.PI*2
const shortest=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
export function startGame(el:HTMLDivElement,net:VillageLink,flags:Settings,lost:()=>void){
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:false})
 const canvas=renderer.domElement
 canvas.setAttribute('aria-label','열두시 마을 3D 광장')
 el.append(canvas)
 const controller=new AbortController()
 const signal=controller.signal
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.06,190)
 const village=createVillage(scene),fest=createFestival(scene,camera)
 const book=createBoard(scene,net),ranks=createRankBoards(scene,net),post=createSignpost(scene),signs=createSigns(scene,village.blocked),snow=createSnow(scene,net,act,cast,flags)
 const me=net.position
 const stick={x:0,z:0}
 const action=performer(me),listen=createEars(me,play)
 const pressed=new Set<string>()
 let width=0,height=0,portrait=false,zoom=1,quality=1
 let yaw=0,pitch=.1,reach=0,turn=0,steerAt=0,backFor=0,heading=0,hop=0,vy=0,leap=0,frame=0,sendTime=0,statTime=0,frames=0,changeAt=0
 let pointer:{id:number;x:number;y:number;dx:number;dy:number}|null=null
 let walkTo:{x:number;z:number}|null=null
 // Walking towards the viewer: 'swing' keeps the course while the camera comes round, then 'ahead' treats the held-back stick as forward.
 let retreat:''|'swing'|'ahead'=''
 let take:((blob:Blob|null)=>void)|null=null
 const models=new Map<string,Model>()
 const shades=document.createElement('canvas');shades.width=shades.height=64
 const ctx=shades.getContext('2d')!,g=ctx.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'rgba(31,29,73,.56)');g.addColorStop(.58,'rgba(45,46,88,.25)');g.addColorStop(1,'rgba(53,45,83,0)')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const map=new T.CanvasTexture(shades),geo=new T.PlaneGeometry(1.7,1.12),mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
 function shadow(){
   const s=new T.Mesh(geo,mat)
   s.rotation.x=-Math.PI/2;scene.add(s);return s
 }
 function remove(m:Model){
   m.avatar.dispose();m.tag.remove();scene.remove(m.shadow)
 }
 const dummy=document.createElement('div')
 const marker=new T.Vector3()
 let budget=2
 function model(id:string,p:Profile,x:number,z:number,near:boolean){
   const key=lookKey(p)
   let m=models.get(id)
   if(m&&m.key===key&&m.near===near)return m
   if(id!=='me'&&budget--<=0)return m
   if(m)remove(m)
   const avatar=createAvatar(p,!near)
   avatar.root.position.set(x,0,z)
   scene.add(avatar.root)
   const tag=dummy.cloneNode(false) as HTMLDivElement
   tag.className='nametag'+(id==='me'?' me':'')
   const name=document.createElement('b'), message=document.createElement('span')
   tag.append(message,name);el.append(tag)
   m={key,avatar,tag,name,message,shadow:shadow(),near}
   models.set(id,m)
   return m
 }
 function resize(){
    width=el.clientWidth||1;height=el.clientHeight||1;portrait=width/height<.84
    camera.aspect=width/height
    renderer.setPixelRatio(Math.max(.56,Math.min(devicePixelRatio,Math.sqrt(2300000/(width*height)),1.75)*quality*(flags.low?.72:1)))
    renderer.setSize(width,height,false)
 }
 resize()
 const ro=new ResizeObserver(resize);ro.observe(el)
 const castPlaced=new Set<string>()
 // These are decorative residents, never included in the online count.
 const locals=[
  [12,3,0,3,-2.55,5.25,.55],[3,5,1,1,2.65,4.65,-.62],[7,0,3,2,-6.2,1,1.45],[1,2,5,0,-4.8,1.35,-1.8],
  [8,3,3,1,4.6,-1,2.2],[4,1,2,1,5.7,-1.4,-1.2],[15,1,0,3,1,-4.6,-.3],[10,4,5,0,-2,-8,.2],
  [9,1,0,2,6.6,5,0],[13,4,2,3,-9.2,4,1],[17,1,5,2,19,16,1],[0,2,4,1,-21,-18,0],
  [16,3,2,1,20,-18,.4],[5,1,2,0,-21,13,1.4],[14,2,5,1,-4.8,17,0],[11,0,1,2,4.65,18,0]
 ].map(([body,hat,coat,face,x,z,a],i)=>({body,hat,coat,face,x,z,a,name:'',id:'local'+i}))
 const sheep:{actor:ReturnType<typeof createSheep>,shade:T.Mesh}[]=[]
 const trail=[[19,14],[13,13],[7,10],[3.7,7],[3.2,4.9],[1.5,2.4],[-.5,2.8],[-2,5],[-.5,8.2],[2.5,10.5],[10,13],[18,16],[22,17],[23,13]]
 const curve=new T.CatmullRomCurve3(trail.map(([x,z])=>new T.Vector3(x,0,z)),true)
 function herd(sec:number,t:number){
   if(sec<0)return
   if(!sheep.length){
     for(let j=0;j<6;j++){
       const actor=createSheep();scene.add(actor.root);sheep.push({actor,shade:shadow()})
     }
   }
   sheep.forEach(({actor,shade},i)=>{
     const u=(1.224+sec/(i<3?43:46)-i*.036+(i>=3?.62:0))%1
     const point=curve.getPoint(u),dir=curve.getTangent(u)
     actor.root.position.copy(point)
     actor.root.rotation.y=Math.atan2(dir.x,dir.z)
     actor.root.scale.setScalar(ease(sec*1.7-i*.23))
     shade.position.set(point.x,.04,point.z)
     inView(actor.root,shade);actor.update(t+i*.35,true,sec<12)
   })
 }
 // Snow can also be thrown at the decorative residents.
 function cast(){
   return locals.flatMap(p=>{
     const m=models.get(p.id)
     return m?[{id:p.id,x:m.avatar.root.position.x,z:m.avatar.root.position.z}]:[]
   })
 }
 // A press just before landing still counts, so running jumps can be chained.
 function jump(){if(!flags.paused)leap=performance.now()+180}
 function act(id:number){action.start(id);changeAt=performance.now()+350}
 // Space belongs to a focused button only while standing still.
 const running=()=>['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].some(k=>pressed.has(k))
 const keys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','KeyE','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6']
 function stop(){pressed.clear();stick.x=stick.z=0;walkTo=null;pointer=null}
 window.addEventListener('blur',stop,{signal})
 window.addEventListener('keydown',e=>{
   if(flags.paused||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||!keys.includes(e.code))return
   const target=e.target as HTMLElement
   if(target?.closest?.('input, textarea, select, [contenteditable]')||(e.code==='Space'&&!running()&&target?.closest?.('button')))return
   e.preventDefault();pressed.add(e.code)
   if(e.code==='Space'&&!e.repeat)jump()
   if(!e.repeat&&actionKey(e.code))act(actionKey(e.code))
 },{signal})
 window.addEventListener('keyup',e=>pressed.delete(e.code),{signal})
 // Two fingers on the scene zoom, matching the mouse wheel.
 const touches=new Map<number,{x:number;y:number}>()
 const spread=()=>{const [a,b]=touches.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 const lift=(e:PointerEvent)=>{touches.delete(e.pointerId)}
 canvas.addEventListener('lostpointercapture',lift,{signal})
 canvas.addEventListener('pointerdown',e=>{
    if(flags.paused)return
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(touches.size>1){pointer=null;canvas.setPointerCapture(e.pointerId);return}
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0}
    canvas.setPointerCapture(e.pointerId)
 },{signal})
 canvas.addEventListener('pointermove',e=>{
   const touch=touches.get(e.pointerId)
   if(touch&&touches.size===2&&!flags.paused){
     const before=spread()
     touch.x=e.clientX;touch.y=e.clientY
     zoom=clamp(zoom*before/Math.max(1,spread()),.6,1.8)
     return
   }
   if(touch){touch.x=e.clientX;touch.y=e.clientY}
   if(!pointer||e.pointerId!==pointer.id||flags.paused)return
   const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
   pointer.dx+=Math.abs(dx);pointer.dy+=Math.abs(dy)
   if(pointer.dx+pointer.dy>=7)steerAt=performance.now()+1600
   yaw-=dx*.006;pitch=clamp(pitch-dy*.004,-.17,.96)
   pointer.x=e.clientX;pointer.y=e.clientY
 },{signal})
 canvas.addEventListener('pointerup',e=>{
   if(!pointer||pointer.id!==e.pointerId)return
   if(pointer.dx+pointer.dy<7&&!flags.paused){
     const ray=new T.Raycaster()
     ray.setFromCamera(new T.Vector2(e.clientX/width*2-1,1-e.clientY/height*2),camera)
     const pt=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
     if(pt&&distance(pt,me)<40)walkTo={x:pt.x,z:pt.z}
   }
   pointer=null
 },{signal})
 canvas.addEventListener('pointercancel',()=>{pointer=null},{signal})
 canvas.addEventListener('wheel',e=>{zoom=clamp(zoom+e.deltaY*.001,.6,1.8)},{signal,passive:true})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost()},{signal})
 const key=(a:string,b:string)=>Number(pressed.has(a)||pressed.has(b))
 function move(dt:number,stamp:number){
   let dx=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+stick.x
   let dz=key('KeyS','ArrowDown')-key('KeyW','ArrowUp')+stick.z
   if(dx||dz)walkTo=null
   if(walkTo||dz<=.08||Math.abs(dx)>dz*1.7)retreat=''
   backFor=!walkTo&&dz>.08&&Math.abs(dx)<dz*.6?backFor+dt:0
   if(retreat==='ahead')dz=-dz
   let mx=dx*Math.cos(yaw)+dz*Math.sin(yaw),mz=dz*Math.cos(yaw)-dx*Math.sin(yaw)
   if(retreat==='swing'){const l=Math.hypot(dx,dz);mx=l*Math.sin(heading);mz=l*Math.cos(heading)}
   if(walkTo){mx=walkTo.x-me.x;mz=walkTo.z-me.z;if(Math.hypot(mx,mz)<.17){walkTo=null;mx=mz=0}}
   let speed=Math.hypot(mx,mz)
   const walking=speed>.08&&!flags.paused&&net.state!=='waiting'
   if(walking){
     const step=Math.min(4.65*dt,walkTo?speed:100)/speed
     const cx=me.x+mx*step,cz=me.z+mz*step
     const startX=me.x,startZ=me.z
     if(!village.blocked(cx,me.z))me.x=cx
     if(!village.blocked(me.x,cz))me.z=cz
     if(me.x===startX&&me.z===startZ)walkTo=null
     me.a=shortest(me.a+shortest(Math.atan2(mx,mz)-me.a)*(1-Math.exp(-17*dt)))
     changeAt=stamp+550
   }
   if(leap>stamp&&!hop&&!vy){vy=5.2;leap=0}
   if(vy!==0||hop){hop=Math.max(0,hop+vy*dt-7*dt*dt);vy=hop?vy-14*dt:0;changeAt=stamp+500}
   const before=me.act
   me.h=hop;action.update(stamp,walking||hop>0)
   if(me.act!==before)changeAt=stamp+350
   if(stamp-sendTime>(stamp<changeAt?90:2200)){net.move();sendTime=stamp}
   return walking
 }
 // Ease the camera round behind the walker. A hand on the view always wins for a moment.
 function chase(dt:number,stamp:number,walk:boolean,show:number){
   let want=0
   if(flags.chase&&walk&&!pointer&&touches.size===0&&stamp>=steerAt&&show<.01){
     const off=shortest(me.a+Math.PI-yaw)
     if(!retreat&&backFor>.8){retreat='swing';heading=me.a}
     if(retreat==='swing'&&Math.abs(off)<.12)retreat='ahead'
     // Steering is camera-relative: turn briskly on diagonals, gently on sidesteps, hardly at all towards the viewer.
     want=walkTo||retreat==='swing'?clamp(off*2,-2,2):1.6*Math.sin(off)*(.5+.5*Math.cos(off))
     // Looking up at the sky hides the path, so lower the view again on the move.
     if(pitch<.03)pitch=mix(pitch,.05,1-Math.exp(-1.2*dt))
   }
   turn=mix(turn,want,1-Math.exp(-(pointer?30:5)*dt))
   yaw+=turn*dt
 }
 const hit=new T.Vector3(),back=new T.Vector3(),target=new T.Vector3()
 function aim(show:number,dt:number){
   // Wide while walking, then back to the lens the midnight show is framed for.
   camera.fov=mix(portrait?76:63,portrait?66:54,show)
   camera.updateProjectionMatrix()
   let d=mix((portrait?9.8:6.2)*zoom,portrait?11.5:7.38,show)
   const tilt=mix(pitch-(portrait?.075:0),portrait?-.22:-.325,show)
   back.set(Math.sin(yaw),0,Math.cos(yaw))
   for(let q=.65;q<d;q+=.15){
     hit.set(me.x,0,me.z).addScaledVector(back,q)
     if(village.hides(hit.x,hit.z)){d=Math.max(.4,q-.15);break}
   }
   d=reach=reach?mix(reach,d,1-Math.exp((d<reach?-16:-3)*dt)):d
   target.set(me.x,(portrait?2.83:1.84)+show*(portrait?.83:1.27),me.z)
   camera.position.copy(target).addScaledVector(back,d*Math.cos(tilt))
   camera.position.y=Math.max(.73,target.y+d*Math.sin(tilt))
   camera.lookAt(target)
   // A snowball in the face rattles the view for a moment.
   const jar=snow.shake()**2
   if(jar){const s=performance.now()*.055;camera.position.x+=.13*jar*Math.sin(s);camera.position.y+=.1*jar*Math.cos(s*1.3);camera.rotation.z+=.035*jar*Math.sin(s*.9)}
   camera.updateMatrixWorld()
 }
 // Keep the line of sight to the local avatar clear in a crowded plaza.
 function inView(root:T.Object3D,shadow:T.Mesh){
   const x=root.position.x-me.x,z=root.position.z-me.z
   const behind=x*back.x+z*back.z
   const side=Math.abs(x*back.z-z*back.x)
   const close=Math.hypot(root.position.x-camera.position.x,root.position.z-camera.position.z)
   const hidden=(behind>.12&&side<.75)||(behind>0&&close<1.6)
   shadow.visible=root.visible=!hidden
   return !hidden
 }
 // Puts the marker over a head, in screen terms. False when that is out of the picture.
 function above(m:Model,act:number){
    marker.copy(m.avatar.root.position);marker.y+=act===3?1.15:act===2?1.86:2.04
    marker.project(camera)
    return marker.z<1&&marker.z>=0&&Math.abs(marker.x)<=1.02
 }
 function mark(m:Model,id:string,p:Profile,dist:number,act:number,friend=false){
    const tag=m.tag
    const msg=net.bubbles.get(id)
    const active=msg&&msg.end>performance.now()
    const ours=!!active&&msg.party
    // A party message shows as far as the speaker is drawn.
    if(!flags.labels||!p.name||(dist>17&&!ours)||(!active&&dist>10&&!friend)){tag.hidden=true;return}
    if(!above(m,act)){tag.hidden=true;return}
    const x=(marker.x*.5+.5)*width,y=(-marker.y*.5+.5)*height
    tag.hidden=false
    tag.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%)'
    const name=(friend?'★ ':'')+p.name
    if(m.name.textContent!==name)m.name.textContent=name
    const text=active?msg.msg:''
    if(m.message.textContent!==text)m.message.textContent=text
    tag.classList.toggle('ours',ours)
    if(ours&&m.message.dataset.party!==msg.tag){m.message.dataset.party=msg.tag;m.message.style.setProperty('--tone',msg.tone)}
 }
 // The picture is the drawn scene with everyone's name on it, also while the midnight show hides them on screen. The nearest are placed first.
 function picture(done:(blob:Blob|null)=>void){
    const out=document.createElement('canvas'),pen=out.getContext('2d')
    if(!pen){canvas.toBlob(done,'image/png');return}
    const k=Math.max(1,canvas.width/width)
    out.width=Math.round(width*k);out.height=Math.round(height*k)
    pen.drawImage(canvas,0,0,out.width,out.height)
    pen.scale(k,k);pen.font='600 14px sans-serif';pen.textAlign='center';pen.textBaseline='middle'
    const used:{x:number;y:number;w:number}[]=[]
    const people=net.players.map(p=>({p,m:models.get(p.id),dist:distance(p,me)})).filter(v=>v.dist<=17).sort((a,b)=>a.dist-b.dist)
    for(const {p,m} of [{p:{...net.profile,act:me.act,friend:false},m:models.get('me')},...people]){
      if(!m||!p.name||!m.avatar.root.visible||!above(m,p.act))continue
      const name=(p.friend?'★ ':'')+p.name,w=Math.min(166,pen.measureText(name).width)+24
      const x=clamp((marker.x*.5+.5)*width,w/2+4,Math.max(w/2+4,width-w/2-4)),low=(-marker.y*.5+.5)*height-14
      // Where people stand side by side, a name moves up to the next free row.
      const y=[0,1,2,3,4].map(row=>low-row*30).find(y=>!used.some(u=>Math.abs(u.x-x)<(u.w+w)/2+2&&Math.abs(u.y-y)<29))
      if(y===undefined||y<14||y>height-10)continue
      used.push({x,y,w})
      pen.fillStyle=m===models.get('me')?'#08695e':'#101c37df'
      pen.beginPath()
      if(pen.roundRect)pen.roundRect(x-w/2,y-14,w,28,14);else pen.rect(x-w/2,y-14,w,28)
      pen.fill()
      pen.fillStyle='#fff';pen.fillText(name,x,y+1,166)
    }
    out.toBlob(done,'image/png')
 }
 let last=performance.now(),begin=last
 function render(stamp:number){
    frame=requestAnimationFrame(render)
    if(document.hidden)return
    const dt=clamp((stamp-last)/1000,.001,.08),t=(stamp-begin)/1000
    const now=net.now(),sec=(now-midnight)/1000
    last=stamp
    if(!statTime)statTime=stamp
    frames++
    if(stamp-statTime>2700){
      const fps=frames*1000/(stamp-statTime)
      if(fps<29&&quality>.59){quality=Math.max(.55,quality-.17);resize()}
      else if(fps>53&&quality<1){quality=Math.min(1,quality+.08);resize()}
      frames=0;statTime=stamp
    }
    const walk=move(dt,stamp)
    const show=flags.free||flags.reduced?0:ease((sec+10)/4)*(1-ease((sec-26)/4))
    chase(dt,stamp,walk,show);aim(show,dt);budget=2;castPlaced.clear()
    const self=model('me',net.profile,me.x,me.z,true)!
    self.avatar.root.position.set(me.x,me.h,me.z)
    self.avatar.root.rotation.y=me.a
    // Backed right up to a wall there is no room behind, so see past the walker instead of the back of the head.
    self.avatar.root.visible=self.shadow.visible=reach>1.15
    self.avatar.update(t,walk,me.act||(sec>=0&&sec<7?1:0))
    self.shadow.position.set(me.x,.045,me.z)
    mark(self,net.id,net.profile,0,me.act)
    const sorted=net.players.slice().sort((a,b)=>distance(a,me)-distance(b,me))
    for(const [i,p] of sorted.entries()){
      const dist=distance(p,me)
      if(dist>34)continue
      castPlaced.add(p.id)
      const m=model(p.id,p,p.x,p.z,i<(portrait?6:12)&&dist<13)
      if(!m)continue
      const root=m.avatar.root
      const mov=distance(root.position,p)
      const rise=T.MathUtils.lerp(root.position.y,p.h,1-Math.exp(-20*dt))
      root.position.lerp(marker.set(p.x,p.h,p.z),mov>6?1:1-Math.exp(-10*dt))
      root.position.y=rise
      root.rotation.y+=shortest(p.a-root.rotation.y)*(1-Math.exp(-12*dt))
      m.avatar.update(t+i,mov>.08,p.act)
      m.shadow.position.set(root.position.x,.047,root.position.z)
      if(inView(root,m.shadow))mark(m,p.id,p,dist,p.act,p.friend)
      else m.tag.hidden=true
    }
    for(let i=0;i<locals.length;i++){
      const p=locals[i]
      if(i>=Math.max(0,16-net.players.length)||distance(p,me)>26)continue
      castPlaced.add(p.id)
      const m=model(p.id,p,p.x,p.z,i<4)
      if(!m)continue
      const root=m.avatar.root
      const walk=i>5&&i!==12
      const u=t*.46+i
      const x=p.x+(walk?1.4*Math.sin(u):0),z=p.z+(walk?.95*Math.cos(u):0)
      if(!village.blocked(x,z))root.position.set(x,0,z)
      root.rotation.y=walk?u+Math.PI/2:p.a+Math.sin(t*.71+i)*.16
      m.avatar.update(t+i,walk,snow.struck(p.id)?8:(t+i*2.1)%10<2.2?1:0)
      m.shadow.position.set(root.position.x,.04,root.position.z);inView(root,m.shadow);m.tag.hidden=true
    }
    for(const [id,m] of models)if(id!=='me'&&!castPlaced.has(id)){remove(m);models.delete(id)}
    herd(sec,t);village.update(t,now,dt);fest.update(t,dt,sec,flags.reduced,flags.low?.6:quality);tickSound(sec);listen(net.players)
    book.update(camera);ranks.update(camera);post.update(camera,me,show);signs.update(t,flags.labels,flags.reduced);snow.update(dt)
    renderer.render(scene,camera)
    if(take){const done=take;take=null;picture(done)}
 }
 // Build every shader now. The first rocket must not freeze the countdown.
 renderer.compile(scene,camera)
 render(last)
 return {
   snow:true,
   // Pick up snow, then let go of it at the top of the swing.
   toss(){return !flags.paused&&net.state!=='waiting'&&snow.toss(()=>yaw)},
   stick,jump,act,stop,resize,
   photo:()=>new Promise<Blob|null>(resolve=>{take=resolve}),
   warp(x=spawn.x,z=spawn.z,a=Math.PI){
      stop()
      for(let i=0;i<80&&village.blocked(x,z);i++){x+=Math.cos(i*1.1)*.65;z+=Math.sin(i*1.1)*.65}
      if(village.blocked(x,z))return false
      action.stop();me.x=x;me.z=z;me.a=a
      yaw=shortest(a+Math.PI);pitch=.1;zoom=1;reach=turn=0;retreat='';net.move()
      return true
   },
   dispose(){
     controller.abort();ro.disconnect();cancelAnimationFrame(frame)
     models.forEach(remove);sheep.forEach(m=>{m.actor.dispose();scene.remove(m.shade)})
     map.dispose();mat.dispose();geo.dispose();fest.dispose();signs.dispose();book.dispose();ranks.dispose();post.dispose();snow.dispose();village.dispose()
     renderer.dispose();canvas.remove()
   }
 }
}

