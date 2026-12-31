import {useEffect,useRef,useState} from 'react'
import {chime,play} from '../fx'
import {field,flockSpeed,flockTime,heights,hopFlock,newFlock,sprintTime,starsForFever,stepFlock} from './runs'
import type {Playing} from './Minigames'
import {createJuice,star} from './juice'
import {dot,useKeys,useStage} from './stage'
const {w,h,ground}=field
function sheep(c:CanvasRenderingContext2D,x:number,y:number,s:number,stride:number,tilt:number,red:boolean){
 const wool=red?'#d92b40':'#fffaef'
 c.save();c.translate(x,ground-26*s-y);c.scale(s,s);c.rotate(tilt)
 c.strokeStyle='#3b2a33';c.lineWidth=5;c.lineCap='round'
 for(const [lx,k] of [[-11,1],[-5,-1],[7,-1],[12,1]]){c.beginPath();c.moveTo(lx,10);c.lineTo(lx+stride*k*7,25);c.stroke()}
 for(const [a,b,r] of [[-16,0,11],[-7,-8,12],[5,-8,12],[14,-1,11],[4,6,12],[-8,6,12]])dot(c,a,b,r,wool)
 dot(c,24,-10,10,'#ffdfb4',9);dot(c,17,-18,7,wool);dot(c,15,-9,4.5,red?'#e9a23b':'#e8b98a',red?5:3);dot(c,27,-12,1.9,'#212d48');dot(c,32,-8,1.6,'#d88')
 c.fillStyle=red?'#ffc83d':'#d73140';c.fillRect(12,-1,13,5);dot(c,22,6,3.4,'#ffc83d')
 c.restore()
}
export default function Hop({done,progress}:Playing){
 const [shown,show]=useState({score:0,left:flockTime})
 const g=useRef({s:newFlock(),juice:createJuice(),trail:[] as {t:number;y:number}[],end:0,ended:false,streak:0,sprint:false,flip:0,clears:0}).current
 useEffect(()=>progress(shown.score),[shown.score])
 const jump=()=>{if(hopFlock(g.s)){play('hop');if(g.s.jumps===2)g.flip=.42;g.juice.burst(field.sheep-14,ground-g.s.y,'#eaf1ff',6,70)}}
 useKeys((code,repeat)=>{if(code==='Space'||code==='ArrowUp'){if(!repeat)jump();return true}})
 const canvas=useStage(w,h,(c,dt)=>{
   if(g.ended)return
   const {s,juice}=g
   if(s.over&&(g.end-=dt)<=0){g.ended=true;done(s.score);return}
   // Fixed small steps keep fast runs fair on slow phones.
   const go=juice.time(dt)
   g.flip=Math.max(0,g.flip-go)
   for(let i=0;i<3&&go&&!s.over;i++)for(const e of stepFlock(s,go/3,Math.random)){
     const y=ground-20-e.y
     if(e.kind==='star'){g.streak++;chime(true,g.streak%9);juice.burst(e.x,y,'#ffd25a',7,90);juice.say(e.x,y-16,'+'+e.points,'#ffe28a',16)}
     if(e.kind==='clear'){
       juice.say(field.sheep+18,y-34,'+'+e.points,'#fff',18)
       if(++g.clears%10===0){chime(true,7);juice.burst(field.sheep,y,'#9ff0d0',18,170);juice.say(w/2,112,g.clears+'개 연속으로 넘었어요!','#9ff0d0',22)}
     }
     if(e.kind==='lamb'){chime(true,6);play('lamb');juice.burst(e.x,y,'#fff',14);juice.say(field.sheep,y-44,'아기 양 합류! ×'+(1+s.lambs),'#9ff0d0',20)}
     if(e.kind==='fever'){chime(true,8);play('bleat');juice.hit(6);juice.burst(field.sheep,y,'#ff5a6e',26,190);juice.say(w/2,84,'붉은 양 변신! 다 부숴요!','#ff9aa8',27)}
     if(e.kind==='smash'){play('smash');juice.hit(7);juice.burst(e.x,y,'#c4744f',16,200);juice.say(e.x,y-30,'+'+e.points,'#ffb3bd',22)}
     if(e.kind==='hurt'){g.streak=0;g.clears=0;play('smash');juice.hit(9);juice.burst(field.sheep,y,'#fff',16,170);juice.say(field.sheep+30,y-44,s.lambs?'앗, 아기 양이 도망갔어요':'마지막 기회예요!','#ffb3bd',20)}
     if(e.kind==='over'){g.end=1.1;play('crash');juice.hit(12);juice.burst(field.sheep,y,'#fff',24,200);juice.say(w/2,90,'쿵!','#fff',34)}
     if(e.kind==='home'){g.end=1.6;chime(true,8);juice.burst(w/2,100,'#ffd25a',40,240);juice.say(w/2,90,'무사히 도착! 양떼 보너스 +'+e.points,'#ffe28a',26)}
     if(e.kind==='land')juice.burst(field.sheep-6,ground,'#e6eeff',4,50)
   }
   if(!g.sprint&&s.t>flockTime-sprintTime){g.sprint=true;chime(true,7);juice.say(w/2,84,'막판 질주! 점수 두 배','#ffe28a',27)}
   const left=Math.max(0,Math.ceil(flockTime-s.t))
   if(s.score!==shown.score||left!==shown.left)show({score:s.score,left})
   g.trail.unshift({t:s.t,y:s.y});if(g.trail.length>90)g.trail.length=90
   const red=s.red>0,gait=s.run*.07
   c.save();juice.shift(c,dt)
   const sky=c.createLinearGradient(0,0,0,ground)
   // Dawn breaks as the run goes on.
   const dawn=Math.min(1,s.t/flockTime)
   sky.addColorStop(0,red?'#4d1238':'#14214d');sky.addColorStop(1,red?'#d6586a':'hsl('+(228+dawn*110)+' '+(33+dawn*25)+'% '+(51+dawn*14)+'%)')
   c.fillStyle=sky;c.fillRect(-10,-10,w+20,ground+20)
   for(let i=0;i<24;i++)dot(c,(i*83)%w,(i*37)%110+8,i%3?1:1.7,'#fff')
   dot(c,w-64,42+(1-dawn)*4,19,'#ffe9ae')
   for(let i=0;i<4;i++)dot(c,((i*190-s.run*.25)%760+760)%760-130,ground+34,140,red?'#d98a9f':'#a9b9e6',84)
   c.fillStyle='#eef4ff';c.fillRect(-10,ground,w+20,h-ground+10)
   for(let i=0;i<9;i++)dot(c,((i*66-s.run)%594+594)%594-40,ground+12+(i*13)%22,9,'#d3def3',2.4)
   if(red||flockSpeed(s.t)>400){
     c.strokeStyle='#ffffff66';c.lineWidth=2
     for(let i=0;i<7;i++){const x=((i*97-s.run*1.7)%(w+80)+w+80)%(w+80)-60,y=30+(i*47)%150;c.beginPath();c.moveTo(x,y);c.lineTo(x+46,y);c.stroke()}
   }
   for(const o of s.things){
     if(o.kind==='star'){if(!o.done)star(c,o.x,ground-o.y-12,10);continue}
     if(o.kind==='lamb'){if(!o.done){sheep(c,o.x,o.y+Math.abs(Math.sin(s.t*7))*6,.62,0,0,false);c.fillStyle='#fff';c.font='15px Jua';c.textAlign='center';c.fillText('메에~',o.x,ground-o.y-50)}continue}
     if(o.done&&o.x>field.sheep-22)continue
     if(o.kind==='owl'){
       const y=ground-(heights.owlLow+heights.owlHigh)/2,flap=Math.sin(s.t*13)*13
       c.strokeStyle='#6d4a3a';c.lineWidth=8;c.lineCap='round'
       for(const k of [-1,1]){c.beginPath();c.moveTo(o.x+k*8,y);c.lineTo(o.x+k*26,y-flap);c.stroke()}
       dot(c,o.x,y,14,'#8c614a',17);dot(c,o.x,y+5,8,'#e8cfae',9)
       for(const k of [-5,5]){dot(c,o.x+k,y-6,5,'#fff');dot(c,o.x+k-1,y-6,2.2,'#212d48')}
       c.fillStyle='#f3a02c';c.beginPath();c.moveTo(o.x-3,y-1);c.lineTo(o.x+3,y-1);c.lineTo(o.x,y+5);c.fill()
       continue
     }
     const top=o.kind==='tall'?heights.tall:heights.fence
     c.fillStyle=o.kind==='tall'?'#7d3547':'#a4553d'
     for(const k of [-9,5])c.fillRect(o.x+k,ground-top,5,top+3)
     for(let y=13;y<top;y+=15)c.fillRect(o.x-13,ground-y,27,5)
     c.fillStyle='#fff';c.beginPath();c.roundRect(o.x-14,ground-top-4,29,6,3);c.fill()
   }
   // Each lamb repeats the leader's jump a moment later.
   const blink=s.safe>0&&!red&&Math.floor(s.t*14)%2===0
   for(let i=s.lambs-1;i>=0;i--){
     const y=g.trail.find(p=>p.t<=s.t-(i+1)*.09)?.y??0
     sheep(c,field.sheep-32-i*17,y,.56,y?.7:Math.sin(gait*1.3+i),0,red)
   }
   dot(c,field.sheep,ground+4,24-s.y*.12,'#8fa5cc88',5)
   if(!blink)sheep(c,field.sheep,s.y,red?1.22:1,s.jumps?.7:Math.sin(gait),s.over&&!s.home?Math.min(1.5,(1.1-g.end)*5):g.flip?(1-g.flip/.42)*Math.PI*2:-s.vy*.0006,red)
   // The star gauge drains while the flock is red.
   c.fillStyle='#17213fa6';c.beginPath();c.roundRect(12,12,122,16,8);c.fill()
   c.fillStyle=red?'#ff5a6e':'#ffc83d';const fill=red?s.red/5:s.stars/starsForFever
   if(fill>.05){c.beginPath();c.roundRect(14,14,118*fill,12,6);c.fill()}
   star(c,14,20,11)
   c.fillStyle='#fff';c.font='21px Jua';c.textAlign='right';c.textBaseline='middle';c.fillText('×'+(1+s.lambs)*(g.sprint?2:1),w-14,21)
   if(s.t<3.2){c.textAlign='center';c.font='19px Jua';c.fillText('누르면 점프, 공중에서 한 번 더!',w/2,72)}
   juice.draw(c,dt,w);c.restore()
 })
 return <>
  <div className="game-score"><span><b>{shown.score}</b>점 · 남은 시간 {shown.left}초</span></div>
  <canvas ref={canvas} className="stage" role="img" aria-label="양떼 대질주. 스페이스로 점프하고 공중에서 한 번 더 뛰어요." onPointerDown={e=>{e.preventDefault();jump()}}/>
 </>
}
