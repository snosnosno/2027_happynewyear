import {useRef,useState} from 'react'
import {chime} from '../fx'
import {sledSpeed,slope,treeRow} from './rules'
import {dot,local,useKeys,useStage} from './stage'
const {w,h}=slope
type Row={y:number;trees:number[];star:number|null}
export default function Sled({done}:{done:(n:number)=>void}){
 const [shown,show]=useState(0)
 const g=useRef({x:w/2,lean:0,run:0,bonus:0,lane:w/2,rows:[] as Row[],nextRow:h*.75,finger:null as number|null,keys:{l:false,r:false},crash:0,ended:false}).current
 useKeys(code=>{
   if(code==='ArrowLeft'||code==='KeyA'){g.keys.l=true;return true}
   if(code==='ArrowRight'||code==='KeyD'){g.keys.r=true;return true}
   if(code==='Space')return true
 },code=>{if(code==='ArrowLeft'||code==='KeyA')g.keys.l=false;if(code==='ArrowRight'||code==='KeyD')g.keys.r=false})
 const canvas=useStage(w,h,(c,dt)=>{
   if(g.ended)return
   const metres=Math.floor(g.run/12)+g.bonus
   if(g.crash){
     g.crash-=dt
     if(g.crash<=0){g.ended=true;done(metres);return}
   }else{
     const go=sledSpeed(g.run/12)*dt
     g.run+=go;g.nextRow-=go
     while(g.nextRow<h+40){
       const {lane,trees}=treeRow(g.lane,Math.random)
       g.lane=lane;g.rows.push({y:g.nextRow,trees,star:Math.random()<.3?lane:null});g.nextRow+=slope.gap
     }
     for(const r of g.rows)r.y-=go
     g.rows=g.rows.filter(r=>r.y>-50)
     const dir=Number(g.keys.r)-Number(g.keys.l)
     const want=dir?dir*slope.steer*dt:g.finger===null?0:Math.max(-slope.steer*dt,Math.min(slope.steer*dt,g.finger-g.x))
     g.x=Math.max(16,Math.min(w-16,g.x+want));g.lean+=(Math.sign(Math.round(want))*.35-g.lean)*Math.min(1,dt*12)
     for(const r of g.rows){
       if(Math.abs(r.y-slope.sled)<20&&r.trees.some(x=>Math.abs(x-g.x)<21)){g.crash=.9;chime(false)}
       if(r.star!==null&&Math.hypot(r.star-g.x,r.y-slope.sled)<27){r.star=null;g.bonus+=10;chime(true)}
     }
     if(metres!==shown)show(metres)
   }
   c.fillStyle='#eef4ff';c.fillRect(0,0,w,h)
   c.strokeStyle='#c9d8f2';c.lineWidth=3;c.lineCap='round'
   for(let i=0;i<9;i++){
     const y=((i*57-g.run)%(h+40)+h+40)%(h+40)-20,x=(i*97)%w
     c.beginPath();c.moveTo(x,y);c.lineTo(x+18,y+3);c.stroke()
   }
   c.strokeStyle='#b4c7e8';c.lineWidth=2.5
   for(const s of [-6,6]){c.beginPath();c.moveTo(g.x+s,slope.sled-8);c.lineTo(g.x+s-g.lean*70,0);c.stroke()}
   for(const r of g.rows){
     if(r.star!==null){
       c.save();c.translate(r.star,r.y);c.fillStyle='#f5ab1c';c.beginPath()
       for(let i=0;i<10;i++){const a=i*Math.PI/5,q=i%2?5.5:12.5;c.lineTo(Math.sin(a)*q,-Math.cos(a)*q)}
       c.fill();c.restore()
     }
     for(const x of r.trees){
       dot(c,x,r.y+13,15,'#8fa5cc66',5);c.fillStyle='#713847';c.fillRect(x-3,r.y+4,6,10)
       for(const [y,s] of [[7,17],[-5,13.5],[-16,10]]){
         c.fillStyle='#1c6350';c.beginPath();c.moveTo(x-s,r.y+y);c.lineTo(x+s,r.y+y);c.lineTo(x,r.y+y-19);c.fill()
         c.fillStyle='#fff';c.beginPath();c.moveTo(x-s*.36,r.y+y-12);c.lineTo(x+s*.36,r.y+y-12);c.lineTo(x,r.y+y-19);c.fill()
       }
     }
   }
   c.save();c.translate(g.x,slope.sled);c.rotate(g.crash?(.9-g.crash)*5:-g.lean)
   c.fillStyle='#a4553d';c.beginPath();c.roundRect(-13,-15,26,34,8);c.fill()
   c.fillStyle='#713847';c.fillRect(-15,-13,3,31);c.fillRect(12,-13,3,31)
   dot(c,0,1,10,'#d73140');dot(c,0,-3,8,'#ffe0bd');dot(c,0,-7,8.4,'#d73140',5.5);dot(c,0,-13,3.4,'#fff')
   c.restore()
   if(g.crash){c.fillStyle='#212d48';c.font='30px Jua';c.textAlign='center';c.fillText('쿵!',w/2,h/2)}
 })
 return <>
  <div className="game-score"><span>내려간 거리 <b>{shown}</b>m</span></div>
  <canvas ref={canvas} className="stage tall" role="img" aria-label="눈썰매. 왼쪽, 오른쪽 화살표로 나무를 피해요."
   onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);g.finger=local(e,w,h).x}}
   onPointerMove={e=>{if(e.pointerType==='mouse'||g.finger!==null)g.finger=local(e,w,h).x}}
   onPointerUp={e=>{if(e.pointerType!=='mouse')g.finger=null}} onPointerCancel={()=>{g.finger=null}}/>
 </>
}
