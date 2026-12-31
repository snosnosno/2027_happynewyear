import type { Game } from './game'
import type { VillageLink } from './link'
import { play, tickSound } from './fx'
import { createEars } from './sound/ears'
import { eachShell, numerals, random } from './festivalTiming'
import { actions, catalogs, distance, midnight, places, spawn, type Player } from './model'
import { board } from './notes'
import { pin, unpin, wide } from './mapView'
import { actionKey, performer } from './actions'
import './light.css'

type Settings = { paused:boolean; reduced:boolean; labels:boolean; free:boolean; low:boolean }
type Point = {x:number; z:number}
const tau=Math.PI*2
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))
const bound=(a:number)=>clamp(a,-35.8,35.8)
const coatColors=['#f6b630','#257458','#c92038','#174e3b','#a58ccf','#2c3b65']
const cream='#fff7e9'
const ink='#15203c'
const names=['map','human','animal','object','hats','faces']

function sheep(ctx:CanvasRenderingContext2D,x:number,y:number,s:number) {
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(s,s)
  const dot=(x:number,y:number,r:number,c:string)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  }
  ctx.fillStyle='rgba(21,32,60,.28)'
  ctx.beginPath();ctx.ellipse(0,.407,.38,.067,0,0,tau);ctx.fill()
  for(const a of [-1,1])dot(.18*a,.32,.085,'#672134')
  dot(0,0,.4,'#a11b36')
  for(let i=0;i<11;i++)dot(Math.cos(i*tau/11)*.33,Math.sin(i*tau/11)*.29,.136,i%2?'#e22341':'#c01533')
  for(const a of [-1,1])dot(.277*a,-.082,.109,'#e49937')
  dot(0,0,.24,cream)
  for(const a of [-1,1]){
    dot(.1*a,-.03,.033,ink)
    dot(.133*a,.05,.042,'#f88778')
  }
  dot(0,.066,.042,'#a11b36');dot(0,.259,.065,'#ffcd4d')
  ctx.restore()
}

export function startLight(el:HTMLDivElement,net:VillageLink,flags:Settings):Game {
  const canvas=document.createElement('canvas')
  canvas.className='light-stage'
  canvas.setAttribute('role','img')
  canvas.tabIndex=0
  canvas.setAttribute('aria-label','열두시 마을 지도. 방향키나 WASD로 걷거나 이동할 곳을 누르세요. 스페이스바로 점프하고 숫자 1부터 6으로 행동합니다.')
  const ctx=canvas.getContext('2d',{alpha:false})!
  const status=document.createElement('div')
  status.className='light-status'
  status.setAttribute('role','status')
  el.append(canvas,status)
  const images=names.map(name=>{
    const img=new Image()
    img.decoding='async'
    img.src='/'+name+'.webp'
    return img
  })
  const controller=new AbortController()
  const {signal}=controller
  const me=net.position
  let w=1,h=1,mapW=1,mapH=1,left=0,top=0
  const xy=(p:Point)=>{const at=pin(wide,p);return [left+at.x*mapW,top+at.y*mapH]}
  let frame=0,last=0,sendAt=0,movingUntil=0,velocity=0,nextStatus=0
  let target:Point|null=null
  const keys=new Set<string>()
  const stick={x:0,z:0}
  const action=performer(me),listen=createEars(me,play)
  const show=(now:number)=>now>=midnight&&now<midnight+30000&&!flags.free
  function resize(){
    w=Math.max(1,el.clientWidth);h=Math.max(1,el.clientHeight)
    const scale=Math.min(devicePixelRatio||1,flags.low?1:1.6,Math.sqrt((flags.low?850000:1600000)/(w*h)))
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
    ctx.setTransform(scale,0,0,scale,0,0)
    mapW=Math.max(w,1.777*h)*1.29
    mapH=mapW/1.777
  }
  const observer=new ResizeObserver(resize)
  observer.observe(el)
  resize()

  function jump(){
    if(!flags.paused&&net.state!=='waiting'&&!velocity&&me.h<=0)velocity=5.2
  }
  function act(id:number){if(!flags.paused){action.start(id);movingUntil=performance.now()+350}}
  function stop(){keys.clear();stick.x=stick.z=0;target=null}
  function warp(x=spawn.x,z=spawn.z,a=Math.PI){
    if(!Number.isFinite(x+z))return false
    stop();action.stop()
    me.x=bound(x);me.z=bound(z);me.a=a
    net.move()
    return true
  }
  window.addEventListener('blur',stop,{signal})
  window.addEventListener('keydown',e=>{
    if(flags.paused||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
    const target=e.target as HTMLElement
    if(target?.closest?.('input, textarea, select, [contenteditable]')||(e.code==='Space'&&!keys.size&&target?.closest?.('button')))return
    if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space'].includes(e.code)&&!actionKey(e.code))return
    keys.add(e.code)
    e.preventDefault()
    if(!e.repeat&&actionKey(e.code))act(actionKey(e.code))
    if(!e.repeat&&e.code==='Space')jump()
  },{signal})
  window.addEventListener('keyup',e=>keys.delete(e.code),{signal})
  canvas.addEventListener('pointerup',e=>{
    if(flags.paused||show(net.now())||net.state==='waiting'||!e.isPrimary||e.button!==0)return
    const rect=canvas.getBoundingClientRect()
    const p=unpin(wide,((e.clientX-rect.left)*w/rect.width-left)/mapW,((e.clientY-rect.top)*h/rect.height-top)/mapH)
    target={x:bound(p.x),z:bound(p.z)}
  },{signal})
  const key=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
  function move(stamp:number,dt:number){
    let x=stick.x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')
    let z=stick.z+key('KeyS','ArrowDown')-key('KeyW','ArrowUp')
    if(Math.hypot(x,z)>.08)target=null
    if(target){
      x=target.x-me.x;z=target.z-me.z
      if(Math.hypot(x,z)<.095){target=null;x=z=0}
    }
    const speed=Math.hypot(x,z)
    const walking=speed>.08&&!flags.paused&&net.state!=='waiting'&&!show(net.now())
    if(walking){
      const step=Math.min(4.65*dt,target?speed:100)/speed
      me.x=bound(me.x+step*x)
      me.z=bound(me.z+step*z)
      me.a=Math.atan2(x,z)
      movingUntil=stamp+350
    }
    if(velocity||me.h>0){
      me.h=Math.max(0,me.h+velocity*dt-7*dt*dt)
      velocity=me.h?velocity-14*dt:0
      movingUntil=stamp+350
    }
    const before=me.act
    action.update(stamp,walking||me.h>0)
    if(me.act!==before)movingUntil=stamp+350
    if(stamp>=sendAt||(movingUntil>stamp&&sendAt-stamp>110)){
      net.move();sendAt=stamp+(movingUntil>stamp?91:2100)
    }
  }
  function label(text:string,x:number,y:number,max:number,background:string,fg:string,size:number){
    ctx.font='700 '+size+'px system-ui, sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
    const width=Math.min(max,ctx.measureText(text).width)+19
    x=clamp(x,width/2+4,w-width/2-4)
    ctx.fillStyle=background
    ctx.beginPath()
    if(ctx.roundRect)ctx.roundRect(x-width/2,y-size/2-5,width,size+11,(size+11)/2)
    else ctx.rect(x-width/2,y-size/2-5,width,size+11)
    ctx.fill()
    ctx.fillStyle=fg
    ctx.fillText(text,x,y+1,max)
  }
  function portrait(sheet:number,slot:number,x:number,y:number,r:number,border:string) {
    const img=images[sheet]
    ctx.fillStyle=cream
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
    if(img?.naturalWidth){
      const sw=img.naturalWidth/3,sh=img.naturalHeight/2
      ctx.save();ctx.clip()
      ctx.drawImage(img,slot%3*sw,Math.floor(slot/3)*sh,sw,sh,x-r,y-r,r*2,r*2)
      ctx.restore()
    }
    ctx.strokeStyle=border;ctx.lineWidth=Math.max(1.5,r*.116);ctx.stroke()
  }
  const plates:(()=>void)[]=[]
  function actor(p:Player,self:boolean,stamp:number,photo:boolean,x:number,y:number){
    if(x< -50||x>w+50||y< -40||y>h+130)return
    const near=distance(p,me)<12
    const r=self?(w<550?28:35):p.friend?25:near?21:13
    const center=y-r-p.h*(flags.reduced?4:19)
    ctx.fillStyle='rgba(20,22,55,.35)'
    ctx.beginPath();ctx.ellipse(x,y+1,r*.84,r*.22,0,0,tau);ctx.fill()
    portrait(1+Math.floor(p.body/6),p.body%6,x,center,r,coatColors[p.coat])
    if(self||p.friend||near){
      portrait(4,p.hat,x-.78*r,center-.66*r,r*.38,cream)
      portrait(5,p.face,x+.8*r,center+.51*r,r*.37,cream)
    }
    if(p.act){
      ctx.save();ctx.translate(x+r,center-r*.77)
      if(!flags.reduced&&[1,4,6].includes(p.act))ctx.rotate(.36*Math.sin(stamp*.016))
      ctx.font='24px sans-serif';ctx.textAlign='center';ctx.fillText(actions[p.act].emoji,0,0)
      ctx.restore()
    }
    if(!flags.labels&&!photo)return
    const bubble=net.bubbles.get(p.id)
    const spoken=!photo&&bubble&&bubble.end>stamp
    if(!self&&!p.friend&&!near&&!spoken)return
    const labelY=center-r-20
    const name=()=>label((p.friend?'★ ':'')+p.name,x,labelY,134,self?'#08695e':ink,cream,13)
    // In a picture the names go on last, over the midnight sky.
    if(photo)plates.push(name);else name()
    if(spoken){
      const words=Array.from(bubble.msg)
      const first=words.slice(0,20).join('')
      const more=words.length>20?words.slice(20,40).join('')+(words.length>40?'…':''):''
      const max=Math.min(w-48,bubble.party?265:239),fill=bubble.party?bubble.tone:cream,size=bubble.party?17:15
      const top=labelY-(more?62:32)
      label(first,x,top,max,fill,ink,size)
      if(more)label(more,x,labelY-32,max,fill,ink,size)
      if(bubble.party)label(bubble.tag,x,top-27,130,'#d73140',cream,12)
    }
  }
  // Draw directly on the map, using the same shell timings as the WebGL show.
  function celebration(sec:number) {
    const unit=Math.min(w,h)
    ctx.save()
    const sky=ctx.createLinearGradient(0,0,0,h*.72)
    sky.addColorStop(0,'#070d2a')
    sky.addColorStop(.57,'#0f1c49ed')
    sky.addColorStop(1,'#0f1c4900')
    ctx.fillStyle=sky
    ctx.fillRect(0,0,w,h)
    if(!flags.reduced)eachShell(sec,({id,peak,last,kind})=>{
      const t=sec-peak,grand=kind==='crown'
      if(t<0)return
      const rng=random(2201+id)
      const x=(id%2?.76:.24)*w+(rng()-.5)*w*.3,y=(.08+.31*rng())*h
      const r=unit*(.1+.12*rng())*(grand?1.6:1)*(1-Math.exp(-t*3.2))
      ctx.strokeStyle=kind==='sheep'||kind==='heart'?'#ff5f86':grand||kind==='palm'?'#ffc552':['#ffc16b','#9af3ff','#ff91ad','#c79bff','#8dffb0'][id%5]
      ctx.globalAlpha=Math.max(0,1-t/(last-peak))**1.4
      ctx.lineWidth=Math.max(1,unit*.003)
      ctx.beginPath()
      for(let i=0;i<48;i++){
        const a=tau*i/48,d=r*(.6+.4*rng())
        let dx=d*Math.cos(a),dy=d*Math.sin(a)
        if(kind==='heart'){dx=r*Math.sin(a)**3;dy=-r*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16}
        // A tilted hoop round a small ball.
        if(kind==='ring'){const q=i%2?1.2:.5;dx=r*q*Math.cos(a);dy=r*q*Math.sin(a)*(i%2?.36:1)}
        const fall=unit*.036*t*t
        ctx.moveTo(x+dx*.88,y+dy*.88+fall)
        ctx.lineTo(x+dx,y+dy+fall)
      }
      ctx.stroke()
      if(kind==='sheep')sheep(ctx,x,y+unit*.036*t*t,r*1.5)
    })
    ctx.globalAlpha=1
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    const size=Math.min(w*.147,h*.118)
    ctx.font='650 '+size+'px Fredoka, sans-serif'
    ctx.shadowColor='#b0470e'
    ctx.shadowBlur=12
    ctx.fillStyle='#fff1ac'
    if(sec>numerals.enter+1&&sec<numerals.leave+1){
      ctx.font='650 '+size*1.7+'px Fredoka, sans-serif'
      ctx.fillText('2027',w*.5,h*.25+size*.5,w*.91)
    }else{
      ctx.fillText('HAPPY',w*.5,h*.25,w*.91)
      ctx.fillText('NEW YEAR',w*.5,h*.25+size,w*.91)
    }
    ctx.restore()
  }
  function paint(stamp:number,now:number,photo=false){
    const sec=(now-midnight)/1000
    ctx.fillStyle='#162341';ctx.fillRect(0,0,w,h)
    const at=pin(wide,me),mx=at.x*mapW,mz=at.y*mapH
    left=clamp(w*.5-mx,w-mapW-65,65)
    top=clamp(h*.57-mz,h-mapH-106,114)
    const map=images[0]
    if(map.naturalWidth){
      if(left>0||top>0||left+mapW<w||top+mapH<h){
        ctx.drawImage(map,(w-mapW)/2,(h-mapH)/2,mapW,mapH)
        ctx.fillStyle='rgba(14,25,52,.78)'
        ctx.fillRect(0,0,w,h)
      }
      ctx.drawImage(map,left,top,mapW,mapH)
    }
    const [bx,by]=xy(board)
    label('📌 방명록',bx,by-12,120,'#713847',cream,13)
    if(target&&!photo){
      const [x,y]=xy(target)
      ctx.beginPath();ctx.arc(x,y,12,0,tau)
      ctx.strokeStyle='#ffc047';ctx.lineWidth=4;ctx.stroke()
    }
    if(sec>=0){
      for(let i=0;i<6;i++){
        const t=sec*.157-.29*i+Math.PI
        const [x,z]=xy({x:10+11*Math.cos(t),z:10+5*Math.sin(2*t+.31*i)})
        sheep(ctx,x,z-(flags.reduced?0:Math.abs(Math.sin(t*25))*4),36)
      }
    }
    const [cx,cy]=xy(me)
    // Guests can share a spawn point. Spread their map pins, leaving world coordinates intact.
    let group=0
    for(const player of net.players){
      let [x,y]=xy(player)
      if(Math.hypot(x-cx,y-cy)<72){
        const pos=group++
        const r=89+Math.floor(pos/6)*44
        const a=(pos%2?Math.PI:0)+[0,1,-1][Math.floor(pos/2)%3]
        x=clamp(cx+r*Math.cos(a),25,w-25)
        y=clamp(cy+r*Math.sin(a),94,h-20)
        if(pos>=12){
          ctx.fillStyle=coatColors[player.coat]
          ctx.beginPath();ctx.arc(x,y,5,0,tau);ctx.fill()
          continue
        }
      }
      actor(player,false,stamp,photo,x,y)
    }
    actor({...net.profile,...me,id:net.id,friend:false},true,stamp,photo,cx,cy)
    if(show(now))celebration(sec)
    for(const name of plates.splice(0))name()
  }
  function updateStatus(now:number) {
    const nearest=places.reduce((a,b)=>distance(a,me)<distance(b,me)?a:b)
    const names=net.players.filter(p=>distance(p,me)<15).slice(0,5).map(p=>p.name)
    const text=show(now)?'새해 복 많이 받으세요! 불꽃놀이 관람 중입니다.':
      [nearest.name+' 근처',net.profile.name,catalogs[Math.floor(net.profile.body/6)][net.profile.body%6],
        names.length?'주변 사람 '+names.join(', '):''].filter(Boolean).join('. ')
    if(status.textContent!==text)status.textContent=text
  }
  function render(stamp:number){
    frame=requestAnimationFrame(render)
    if(document.hidden||stamp-last<32)return
    const dt=Math.min(.08,(stamp-last)/1000)
    last=stamp
    const now=net.now()
    move(stamp,dt)
    if(stamp>=nextStatus){updateStatus(now);nextStatus=stamp+2400}
    tickSound((now-midnight)/1000);listen(net.players)
    paint(stamp,now)
  }
  render(performance.now())
  return {
    snow:false,toss:()=>false,
    stick,jump,act,stop,warp,resize,
    photo:()=>new Promise<Blob|null>(resolve=>{
      const stamp=performance.now(),now=net.now()
      paint(stamp,now,true)
      canvas.toBlob(resolve,'image/png')
      paint(stamp,now)
    }),
    dispose(){
      stop()
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      status.remove()
      canvas.remove()
    }
  }
}

