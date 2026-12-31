import {useEffect,useRef,useState} from 'react'
import {chime,play} from '../fx'
import {ice,sheet,shot,bend,slide,stonePoints,swept,type Stone} from './rules'
import type {Playing} from './Minigames'
import {createJuice,star} from './juice'
import {dot,local,useKeys,useStage} from './stage'
const {w,h,r,house,rings,pull}=sheet
const start=():Stone=>({x:sheet.x,y:sheet.y,vx:0,vy:0})
const between=(a:number,b:number)=>a+Math.random()*(b-a)
// Two gray stones guard the house, one on each side of the straight line.
const guards=():Stone[]=>[{x:between(88,132),y:between(230,310),vx:0,vy:0,guard:true},{x:between(168,212),y:between(165,212),vx:0,vy:0,guard:true}]
const prize=()=>({x:between(60,240),y:between(160,400)})
export const curlingBonus={star:3,guard:2}
export default function Curling({done,progress}:Playing){
 const [left,setLeft]=useState(sheet.stones),[score,setScore]=useState(0),[moving,setMoving]=useState(false)
 const g=useRef({stones:guards(),stars:[prize(),prize()],next:start() as Stone|null,mine:null as Stone|null,juice:createJuice(),bonus:0,thrown:0,moving:false,sweep:0,brush:0,bend:0,zoom:0,
   pull:null as null|{x:number;y:number},aim:0,force:.8,keys:false,wait:0,over:false,ended:false}).current
 useEffect(()=>progress(score),[score])
 const total=()=>g.bonus+g.stones.reduce((n,s)=>n+stonePoints(s),0)
 const release=(px:number,py:number)=>{
   const v=shot(px,py)
   if(!v||!g.next||v.vy>=0)return
   g.mine={...g.next,...v};g.stones.push(g.mine);g.next=null;g.moving=true;g.thrown++;g.sweep=0;g.bend=0;play('glide')
   setLeft(sheet.stones-g.thrown);setMoving(true)
 }
 // Sweeping beside the stone also bends its path to that side.
 const sweep=(side=0)=>{if(g.moving&&!g.over){g.sweep=.32;g.bend=side;g.brush++;play('brush');const m=g.mine;if(m)g.juice.burst(m.x,m.y-r-6,'#fff',5,60)}}
 // The keyboard aims with the arrows and throws, then sweeps, with space.
 const keyPull=()=>({x:Math.sin(g.aim)*pull*g.force,y:Math.cos(g.aim)*pull*g.force})
 useKeys((code,repeat)=>{
   if(g.moving&&(code==='ArrowLeft'||code==='ArrowRight')){if(!repeat)sweep(code==='ArrowLeft'?-1:1);return true}
   if(code==='ArrowLeft'||code==='ArrowRight'){g.keys=true;g.aim=Math.max(-.6,Math.min(.6,g.aim+(code==='ArrowLeft'?.02:-.02)));return true}
   if(code==='ArrowUp'||code==='ArrowDown'){g.keys=true;g.force=Math.max(.2,Math.min(1,g.force+(code==='ArrowUp'?.02:-.02)));return true}
   if(code==='Space'){if(!repeat){if(g.moving)sweep();else{const p=keyPull();if(g.keys)release(p.x,p.y);g.keys=true}}return true}
 })
 const canvas=useStage(w,h,(c,dt)=>{
   if(g.ended)return
   const {juice}=g
   // A stone creeping into the house gets a closer, slower look.
   const m=g.mine,close=!!m&&g.moving&&Math.hypot(m.x-house.x,m.y-house.y)<rings[2]+12&&Math.hypot(m.vx,m.vy)<125
   g.zoom+=((close?1:0)-g.zoom)*Math.min(1,dt*6)
   const go=juice.time(dt)*(close?.55:1)
   if(g.moving&&go){
     g.sweep=Math.max(0,g.sweep-go)
     // Small steps keep fast stones from passing through each other.
     for(let i=0;i<4&&g.moving;i++){
       if(g.mine&&g.sweep&&g.mine.vy)g.mine.vx+=g.bend*bend*go/4
       const before=g.stones,s=slide(g.stones,go/4,g.sweep?swept:ice)
       g.stones=s.stones;g.moving=s.moving
       if(s.knocks){play('knock');juice.hit(5)}
       for(const gone of before.filter(q=>q.guard&&!s.stones.includes(q))){
         g.bonus+=curlingBonus.guard;chime(true,4);juice.say(gone.x,gone.y,'밀어내기! +'+curlingBonus.guard,'#bfe0ff',20)
       }
       g.stars=g.stars.filter(p=>{
         if(!g.stones.some(q=>(q.vx||q.vy)&&Math.hypot(q.x-p.x,q.y-p.y)<r+9))return true
         g.bonus+=curlingBonus.star;chime(true,6);juice.burst(p.x,p.y,'#ffc12e',14);juice.say(p.x,p.y-14,'별! +'+curlingBonus.star,'#ffe28a',20)
         return false
       })
     }
     if(!g.moving){
       const mine=g.mine&&g.stones.includes(g.mine)?g.mine:null,points=mine?stonePoints(mine):0
       if(mine)juice.say(mine.x,mine.y-24,points===10?'한가운데! +10':points?'+'+points:'조금만 더!',points===10?'#ffe28a':'#fff',points===10?28:20)
       else juice.say(w/2,60,'앗, 너무 셌어요','#fff',22)
       if(points===10){juice.hit(6);juice.burst(house.x,house.y,'#ffd25a',30,190)}
       if(points)chime(true,points===10?8:points===6?4:2)
       setScore(total());setMoving(false);g.mine=null
       if(g.thrown>=sheet.stones){g.over=true;g.wait=1.6}
       else{g.next=start();if(g.stars.length<2)g.stars.push(prize())}
     }
   }
   if(g.over&&(g.wait-=dt)<=0){g.ended=true;done(total());return}
   c.save();juice.shift(c,dt)
   const z=1+g.zoom*.35;c.translate(house.x*(1-z),house.y*(1-z));c.scale(z,z)
   c.fillStyle='#dcecfb';c.fillRect(-10,-10,w+20,h+20)
   c.strokeStyle='#ffffffb0';c.lineWidth=2
   for(let i=0;i<7;i++){c.beginPath();c.moveTo(20+i*44,h);c.lineTo(50+i*44,0);c.stroke()}
   ;[['#3b7fc4',rings[2]],['#ffffff',rings[1]],['#d73140',rings[0]]].forEach(([f,q])=>dot(c,house.x,house.y,q as number,f as string))
   c.font='15px Jua';c.textAlign='center';c.textBaseline='middle'
   sheet.points.forEach((p,i)=>{c.fillStyle=i===1?'#21304d':'#fff';c.fillText(String(p),house.x,house.y+[0,44,78][i])})
   c.strokeStyle='#d7314077';c.beginPath();c.moveTo(0,440);c.lineTo(w,440);c.stroke()
   for(const p of g.stars)star(c,p.x,p.y,11)
   const stone=(s:Stone)=>{
     dot(c,s.x+2,s.y+4,r,'#21304d44');dot(c,s.x,s.y,r,s.guard?'#4a5162':'#8f1f2e');dot(c,s.x,s.y,r-4,s.guard?'#9aa3b3':'#ffe9e2')
     c.strokeStyle=s.guard?'#4a5162':'#d73140';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(s.x-4,s.y);c.lineTo(s.x+4,s.y);c.stroke()
   }
   g.stones.forEach(stone)
   if(g.mine&&g.moving){
     // Where to tap: beside the stone bends its path to that side.
     c.font='20px Jua';for(const k of [-1,1]){c.fillStyle=g.sweep&&g.bend===k?'#d73140':'#21304d70';c.fillText(k<0?'◀':'▶',g.mine.x+k*38,g.mine.y)}
   }
   if(g.mine&&g.sweep){
     const x=g.mine.x+(g.brush%2?9:-9)+g.bend*13,y=g.mine.y-r-9
     c.strokeStyle='#a4553d';c.lineWidth=4;c.beginPath();c.moveTo(x,y);c.lineTo(x+22,y-26);c.stroke();c.strokeStyle='#ffc83d';c.lineWidth=8;c.beginPath();c.moveTo(x-8,y);c.lineTo(x+8,y);c.stroke()
   }
   if(g.next){
     const p=g.pull??(g.keys?keyPull():null),l=p?Math.hypot(p.x,p.y):0
     if(p&&l>=8&&p.y>0){
       const k=Math.min(1,l/pull)
       c.strokeStyle=k>.85?'#d73140':'#e58a1f';c.lineWidth=5;c.setLineDash([2,10]);c.beginPath()
       c.moveTo(g.next.x,g.next.y);c.lineTo(g.next.x-p.x/l*230*k,g.next.y-p.y/l*230*k);c.stroke();c.setLineDash([])
     }
     stone(g.next)
     if(!p){c.fillStyle='#21304d';c.font='17px Jua';c.fillText('돌을 아래로 당겼다 놓으세요',w/2,h-24)}
   }
   juice.draw(c,dt,w);c.restore()
 })
 const from=useRef({x:0,y:0})
 return <>
  <div className="game-score"><span>남은 돌 {left}개 · <b>{score}</b>점{moving&&<em>연타해서 비질!</em>}</span></div>
  <canvas ref={canvas} className="stage tall lane" role="img" aria-label="얼음 컬링 경기장. 화살표로 방향과 세기를 맞추고 스페이스로 던져요. 돌이 미끄러질 때 스페이스를 연타하면 더 멀리 가고, 왼쪽이나 오른쪽 화살표를 연타하면 그쪽으로 휘어요."
   onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);if(g.moving){const x=local(e,w,h).x-(g.mine?.x??w/2);sweep(Math.abs(x)<34?0:Math.sign(x));return}from.current=local(e,w,h);g.pull={x:0,y:0}}}
   onPointerMove={e=>{if(g.pull){const p=local(e,w,h);g.pull={x:p.x-from.current.x,y:p.y-from.current.y}}}}
   onPointerUp={()=>{const p=g.pull;g.pull=null;if(p)release(p.x,p.y)}} onPointerCancel={()=>{g.pull=null}}/>
 </>
}
