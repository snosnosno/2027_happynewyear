import {useRef,useState} from 'react'
import {chime} from '../fx'
import {fenceGap,field,hopHeight,hopSpeed,hopTime} from './rules'
import {dot,useKeys,useStage} from './stage'
const {w,h,ground}=field
export default function Hop({done}:{done:(n:number)=>void}){
 const [shown,show]=useState(0)
 const g=useRef({air:-1,early:0,run:0,cleared:0,fences:[{x:w+130,over:false}],crash:0,ended:false}).current
 const jump=()=>{if(g.crash)return;if(g.air<0)g.air=0;else g.early=.14}
 useKeys((code,repeat)=>{if(code==='Space'||code==='ArrowUp'){if(!repeat)jump();return true}})
 const canvas=useStage(w,h,(c,dt)=>{
   if(g.ended)return
   if(g.crash){
     g.crash-=dt
     if(g.crash<=0){g.ended=true;done(g.cleared);return}
   }else{
     const speed=hopSpeed(g.cleared)
     g.run+=speed*dt;g.early=Math.max(0,g.early-dt)
     if(g.air>=0&&(g.air+=dt)>=hopTime){
       // A tap just before landing still counts.
       g.air=g.early?0:-1;g.early=0
     }
     for(const f of g.fences)f.x-=speed*dt
     const last=g.fences.at(-1)!
     if(last.x<w)g.fences.push({x:last.x+fenceGap(speed,Math.random),over:false})
     g.fences=g.fences.filter(f=>f.x>-30)
     const y=g.air<0?0:hopHeight(g.air)
     for(const f of g.fences){
       if(Math.abs(f.x-field.sheep)<21&&y<field.fence-7){g.crash=.9;chime(false)}
       else if(!f.over&&f.x<field.sheep-21){f.over=true;g.cleared++;show(g.cleared);chime(true)}
     }
   }
   const sky=c.createLinearGradient(0,0,0,ground)
   sky.addColorStop(0,'#14214d');sky.addColorStop(1,'#5b6cab');c.fillStyle=sky;c.fillRect(0,0,w,h)
   for(let i=0;i<24;i++)dot(c,(i*83)%w,(i*37)%110+8,i%3?1:1.7,'#fff')
   dot(c,w-64,42,19,'#ffe9ae')
   for(let i=0;i<4;i++)dot(c,((i*190-g.run*.25)%760+760)%760-130,ground+34,140,'#a9b9e6',84)
   c.fillStyle='#eef4ff';c.fillRect(0,ground,w,h-ground)
   for(let i=0;i<9;i++)dot(c,((i*66-g.run)%594+594)%594-40,ground+12+(i*13)%22,9,'#d3def3',2.4)
   for(const f of g.fences){
     c.fillStyle='#a4553d'
     for(const s of [-9,5])c.fillRect(f.x+s,ground-field.fence,5,field.fence+3)
     c.fillRect(f.x-13,ground-26,27,5);c.fillRect(f.x-13,ground-13,27,5)
     c.fillStyle='#fff';c.beginPath();c.roundRect(f.x-14,ground-field.fence-4,29,6,3);c.fill()
   }
   const y=g.air<0?0:hopHeight(g.air),x=field.sheep,step=g.air<0&&!g.crash?Math.sin(g.run*.07):.7
   dot(c,x,ground+4,24-y*.12,'#8fa5cc88',5)
   c.save();c.translate(x,ground-26-y);if(g.crash)c.rotate(Math.min(1.5,(.9-g.crash)*5));else c.rotate(g.air<0?0:(g.air/hopTime-.5)*.5)
   c.strokeStyle='#3b2a33';c.lineWidth=5;c.lineCap='round'
   for(const [lx,s] of [[-11,1],[-5,-1],[7,-1],[12,1]]){c.beginPath();c.moveTo(lx,10);c.lineTo(lx+step*s*7,25);c.stroke()}
   for(const [a,b,r] of [[-16,0,11],[-7,-8,12],[5,-8,12],[14,-1,11],[4,6,12],[-8,6,12]])dot(c,a,b,r,'#fffaef')
   dot(c,24,-10,10,'#ffdfb4',9);dot(c,17,-18,7,'#fffaef');dot(c,15,-9,4.5,'#e8b98a',3);dot(c,27,-12,1.9,'#212d48');dot(c,32,-8,1.6,'#d88')
   c.fillStyle='#d73140';c.fillRect(12,-1,13,5);dot(c,22,6,3.4,'#ffc83d')
   c.restore()
   if(g.crash){c.fillStyle='#fff';c.font='30px Jua';c.textAlign='center';c.fillText('앗!',w/2,86)}
   else if(!g.cleared){c.fillStyle='#fff';c.font='18px Jua';c.textAlign='center';c.fillText('울타리 앞에서 누르세요',w/2,86)}
 })
 return <>
  <div className="game-score"><span>넘은 울타리 <b>{shown}</b>개</span></div>
  <canvas ref={canvas} className="stage" role="img" aria-label="양 점프. 스페이스로 울타리를 넘어요." onPointerDown={e=>{e.preventDefault();jump()}}/>
 </>
}
