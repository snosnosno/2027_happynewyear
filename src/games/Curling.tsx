import {useRef,useState} from 'react'
import {chime} from '../fx'
import {sheet,shot,slide,stonePoints,type Stone} from './rules'
import {dot,local,useKeys,useStage} from './stage'
const {w,h,r,house,rings}=sheet
const start=()=>({x:sheet.x,y:sheet.y,vx:0,vy:0})
export default function Curling({done}:{done:(n:number)=>void}){
 const [left,setLeft]=useState(sheet.stones),[score,setScore]=useState(0)
 const g=useRef({stones:[] as Stone[],next:start() as Stone|null,thrown:0,moving:false,pull:null as null|{x:number;y:number},aim:0,force:.8,keys:false,wait:0,over:false}).current
 const release=(px:number,py:number)=>{
   const v=shot(px,py)
   if(!v||!g.next||v.vy>=0)return
   g.stones.push({...g.next,...v});g.next=null;g.moving=true;g.thrown++
   setLeft(sheet.stones-g.thrown)
 }
 // The keyboard aims with the arrows and throws with space.
 const keyPull=()=>({x:Math.sin(g.aim)*110*g.force,y:Math.cos(g.aim)*110*g.force})
 useKeys((code,repeat)=>{
   if(code==='ArrowLeft'||code==='ArrowRight'){g.keys=true;g.aim=Math.max(-.6,Math.min(.6,g.aim+(code==='ArrowLeft'?.02:-.02)));return true}
   if(code==='ArrowUp'||code==='ArrowDown'){g.keys=true;g.force=Math.max(.2,Math.min(1,g.force+(code==='ArrowUp'?.02:-.02)));return true}
   if(code==='Space'){if(!repeat){const p=keyPull();if(g.keys)release(p.x,p.y);g.keys=true}return true}
 })
 const canvas=useStage(w,h,(c,dt)=>{
   if(g.moving){
     // Small steps keep fast stones from passing through each other.
     for(let i=0;i<4&&g.moving;i++){
       const s=slide(g.stones,dt/4)
       g.stones=s.stones;g.moving=s.moving
       if(s.knocks)chime(false)
     }
     if(!g.moving){
       const sum=g.stones.reduce((n,s)=>n+stonePoints(s),0)
       setScore(sum)
       if(g.thrown>=sheet.stones){g.over=true;g.wait=1.3}else g.next=start()
     }
   }
   if(g.over&&(g.wait-=dt)<=0){g.over=false;done(g.stones.reduce((n,s)=>n+stonePoints(s),0));return}
   c.fillStyle='#dcecfb';c.fillRect(0,0,w,h)
   c.strokeStyle='#ffffffb0';c.lineWidth=2
   for(let i=0;i<7;i++){c.beginPath();c.moveTo(20+i*44,h);c.lineTo(50+i*44,0);c.stroke()}
   ;[['#3b7fc4',rings[2]],['#ffffff',rings[1]],['#d73140',rings[0]]].forEach(([f,q])=>dot(c,house.x,house.y,q as number,f as string))
   c.fillStyle='#21304d';c.font='15px Jua';c.textAlign='center';c.textBaseline='middle'
   sheet.points.forEach((p,i)=>{c.fillStyle=i===1?'#21304d':'#fff';c.fillText(String(p),house.x,house.y+[0,35,62][i])})
   c.strokeStyle='#d7314077';c.beginPath();c.moveTo(0,290);c.lineTo(w,290);c.stroke()
   const stone=(s:{x:number;y:number})=>{
     dot(c,s.x+2,s.y+4,r,'#21304d44');dot(c,s.x,s.y,r,'#5d6b82');dot(c,s.x,s.y,r-4,'#d9e0ea')
     c.strokeStyle='#d73140';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(s.x-4,s.y);c.lineTo(s.x+4,s.y);c.stroke()
   }
   g.stones.forEach(stone)
   if(g.next){
     const p=g.pull??(g.keys?keyPull():null),l=p?Math.hypot(p.x,p.y):0
     if(p&&l>=8&&p.y>0){
       const k=Math.min(1,l/110)
       c.strokeStyle=k>.85?'#d73140':'#e58a1f';c.lineWidth=5;c.setLineDash([2,10]);c.beginPath()
       c.moveTo(g.next.x,g.next.y);c.lineTo(g.next.x-p.x/l*150*k,g.next.y-p.y/l*150*k);c.stroke();c.setLineDash([])
     }
     stone(g.next)
     if(!p){c.fillStyle='#21304d';c.font='17px Jua';c.fillText('돌을 아래로 당겼다 놓으세요',w/2,h-24)}
   }
 })
 const from=useRef({x:0,y:0})
 return <>
  <div className="game-score"><span>남은 돌 {left}개 · <b>{score}</b>점</span></div>
  <canvas ref={canvas} className="stage tall" role="img" aria-label="얼음 컬링 경기장. 화살표로 방향과 세기를 맞추고 스페이스로 던져요."
   onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);from.current=local(e,w,h);g.pull={x:0,y:0}}}
   onPointerMove={e=>{if(g.pull){const p=local(e,w,h);g.pull={x:p.x-from.current.x,y:p.y-from.current.y}}}}
   onPointerUp={()=>{const p=g.pull;g.pull=null;if(p)release(p.x,p.y)}} onPointerCancel={()=>{g.pull=null}}/>
 </>
}
