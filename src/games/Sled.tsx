import {useEffect,useRef,useState} from 'react'
import {chime,play} from '../fx'
import {flightTime,newSled,sledMetres,slope,stepSled} from './runs'
import type {Playing} from './Minigames'
import {createJuice,star} from './juice'
import {dot,local,useKeys,useStage} from './stage'
const {w,h,sled}=slope
export default function Sled({done,progress,rivals}:Playing){
 const [shown,show]=useState(0)
 const g=useRef({s:newSled(),juice:createJuice(),lean:0,finger:null as number|null,keys:{l:false,r:false},end:0,ended:false,mark:0,swish:0,at:0}).current
 useEffect(()=>progress(shown),[shown])
 useKeys(code=>{
   if(code==='ArrowLeft'||code==='KeyA'){g.keys.l=true;return true}
   if(code==='ArrowRight'||code==='KeyD'){g.keys.r=true;return true}
   if(code==='Space')return true
 },code=>{if(code==='ArrowLeft'||code==='KeyA')g.keys.l=false;if(code==='ArrowRight'||code==='KeyD')g.keys.r=false})
 const canvas=useStage(w,h,(c,dt)=>{
   if(g.ended)return
   const {s,juice}=g
   if(s.over&&(g.end-=dt)<=0){g.ended=true;done(sledMetres(s));return}
   const go=juice.time(dt)
   const dir=Number(g.keys.r)-Number(g.keys.l)
   for(let i=0;i<3&&go&&!s.over;i++){
     const step=slope.steer*go/3,move=dir||(g.finger===null||!step?0:(g.finger-s.x)/step)
     const was=s.x
     for(const e of stepSled(s,go/3,move,Math.random)){
       if(e.kind==='star'){chime(true,s.combo-1);juice.burst(e.x,e.y,'#ffc12e',9);juice.say(e.x,e.y+34,'+'+e.points+'m','#ffe28a',18)}
       if(e.kind==='near'){chime(true,s.combo-1);juice.say(e.x,sled+42,'아슬아슬! +'+e.points+'m','#9ff0d0',19)}
       if(e.kind==='fly'){chime(true,s.combo-1);juice.say(e.x,sled+46,'나무 위로! +'+e.points+'m','#bfe0ff',19)}
       if(e.kind==='ramp'){play('lift');juice.burst(e.x,e.y,'#fff',14,150);juice.say(w/2,h*.62,'날아라!','#fff',30)}
       if(e.kind==='land'){play('land');juice.hit(4);juice.burst(e.x,e.y,'#fff',12,110)}
       if(e.kind==='shield'){chime(true,6);juice.burst(e.x,e.y,'#ffb27a',12);juice.say(e.x,sled+42,'따뜻한 코코아! 한 번 버텨요','#ffd2ad',18)}
       if(e.kind==='hurt'){play('smash');juice.hit(9);juice.burst(e.x,e.y,'#1c6350',18,190);juice.say(w/2,h*.6,'휴, 코코아 덕분에 살았어요','#ffd2ad',20)}
       if(e.kind==='over'){g.end=1.1;play('crash');juice.hit(12);juice.burst(e.x,e.y,'#fff',26,210);juice.say(w/2,h/2,'쿵!','#fff',36)}
     }
     g.lean+=(Math.max(-1,Math.min(1,(s.x-was)/(step||1)))*.35-g.lean)*Math.min(1,dt*5)
   }
   // Runners hiss on the snow, louder in a turn.
   if(!s.over&&!s.air&&(g.swish-=dt)<=0){g.swish=.24;play('swish',.5+Math.min(.6,Math.abs(g.lean)*2))}
   const metres=sledMetres(s)
   if(metres!==shown)show(metres)
   if(Math.floor(metres/250)>g.mark){g.mark=Math.floor(metres/250);chime(true,7);juice.say(w/2,h*.42,g.mark*250+'m 돌파!','#ffe28a',29)}
   c.save();juice.shift(c,dt)
   // The light over the hill changes every stretch.
   c.fillStyle=['#eef4ff','#fff0ea','#ece8ff','#e3f6f2'][g.mark%4];c.fillRect(-10,-10,w+20,h+20)
   c.strokeStyle='#c4d3ef';c.lineWidth=3;c.lineCap='round'
   for(let i=0;i<9;i++){
     const y=((i*57-s.run)%(h+40)+h+40)%(h+40)-20,x=(i*97)%w
     c.beginPath();c.moveTo(x,y);c.lineTo(x+18,y+3);c.stroke()
   }
   // Each record on the board is a finish tape across the slope. Bonus metres pull it closer.
   g.at+=(s.run/12+s.bonus-g.at)*Math.min(1,dt*9)
   for(const r of rivals){
     const y=sled+(r.score-g.at)*12
     if(y<-20||y>h+30)continue
     c.strokeStyle=r.place?'#d73140':'#1c6350';c.lineWidth=4;c.setLineDash([12,8]);c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();c.setLineDash([])
     const text=(r.place?r.place+'위 ':'')+r.name
     c.font='15px Jua';c.textBaseline='middle';c.textAlign='left'
     const wide=Math.min(150,c.measureText(text).width)
     c.fillStyle=r.place?'#d73140':'#1c6350';c.beginPath();c.roundRect(8,y-27,wide+18,24,8);c.fill();c.fillStyle='#fff';c.fillText(text,17,y-14,150)
   }
   const up=s.air>0?Math.sin((1-s.air/flightTime)*Math.PI):0
   if(!s.air){c.strokeStyle='#b4c7e8';c.lineWidth=2.5;for(const k of [-6,6]){c.beginPath();c.moveTo(s.x+k,sled-8);c.lineTo(s.x+k-g.lean*70,0);c.stroke()}}
   for(const r of s.rows){
     if(r.extra?.kind==='star')star(c,r.extra.x,r.y,12.5+Math.sin(s.run*.04)*1.2)
     if(r.extra?.kind==='ramp'){
       const x=r.extra.x
       c.fillStyle='#3b7fc4';c.beginPath();c.moveTo(x-25,r.y-12);c.lineTo(x+25,r.y-12);c.lineTo(x+20,r.y+13);c.lineTo(x-20,r.y+13);c.fill()
       c.strokeStyle='#fff';c.lineWidth=3.5;for(const k of [-5,4]){c.beginPath();c.moveTo(x-9,r.y+k-3);c.lineTo(x,r.y+k+4);c.lineTo(x+9,r.y+k-3);c.stroke()}
     }
     if(r.extra?.kind==='shield'){
       const x=r.extra.x
       c.fillStyle='#d73140';c.beginPath();c.roundRect(x-10,r.y-8,20,20,5);c.fill();c.strokeStyle='#d73140';c.lineWidth=3.5;c.beginPath();c.arc(x+11,r.y+2,5,-1.5,1.5);c.stroke()
       dot(c,x,r.y-8,10,'#6b3b2a',4);dot(c,x-3,r.y-10,4,'#fff',3);dot(c,x+4,r.y-9,3,'#fff',2.4)
     }
     for(const x of r.trees){
       dot(c,x,r.y+13,15,'#8fa5cc66',5);c.fillStyle='#713847';c.fillRect(x-3,r.y+4,6,10)
       for(const [y,q] of [[7,17],[-5,13.5],[-16,10]]){
         c.fillStyle='#1c6350';c.beginPath();c.moveTo(x-q,r.y+y);c.lineTo(x+q,r.y+y);c.lineTo(x,r.y+y-19);c.fill()
         c.fillStyle='#fff';c.beginPath();c.moveTo(x-q*.36,r.y+y-12);c.lineTo(x+q*.36,r.y+y-12);c.lineTo(x,r.y+y-19);c.fill()
       }
     }
   }
   dot(c,s.x+up*16,sled+8+up*34,14-up*4,'#5b6f9a55',7-up*2)
   if(!(s.safe>.4&&Math.floor(s.run/9)%2)){
     c.save();c.translate(s.x,sled-up*14);c.scale(1+up*.45,1+up*.45);c.rotate(s.over?(1.1-g.end)*5:s.air?up*.5*Math.sign(g.lean||1):-g.lean)
     if(s.shield){c.strokeStyle='#ff9d5c';c.lineWidth=3;c.beginPath();c.arc(0,0,23,0,Math.PI*2);c.stroke()}
     c.fillStyle='#a4553d';c.beginPath();c.roundRect(-13,-15,26,34,8);c.fill()
     c.fillStyle='#713847';c.fillRect(-15,-13,3,31);c.fillRect(12,-13,3,31)
     dot(c,0,1,10,'#d73140');dot(c,0,-3,8,'#ffe0bd');dot(c,0,-7,8.4,'#d73140',5.5);dot(c,0,-13,3.4,'#fff')
     c.restore()
   }
   if(s.combo>1){
     c.fillStyle='#17213fb3';c.beginPath();c.roundRect(w-98,h-36,88,26,13);c.fill()
     c.fillStyle='#ffd273';c.font='17px Jua';c.textAlign='center';c.textBaseline='middle';c.fillText('연속 '+s.combo,w-54,h-23)
     c.fillRect(w-88,h-13,68*s.warm/3.2,2.5)
   }
   juice.draw(c,dt,w);c.restore()
 })
 return <>
  <div className="game-score"><span>내려간 거리 <b>{shown}</b>m</span></div>
  <canvas ref={canvas} className="stage tall" role="img" aria-label="눈썰매. 왼쪽, 오른쪽 화살표로 나무를 피해요."
   onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);g.finger=local(e,w,h).x}}
   onPointerMove={e=>{if(e.pointerType==='mouse'||g.finger!==null)g.finger=local(e,w,h).x}}
   onPointerUp={e=>{if(e.pointerType!=='mouse')g.finger=null}} onPointerCancel={()=>{g.finger=null}}/>
 </>
}
