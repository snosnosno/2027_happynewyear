// Pure rules, kept free of the DOM so they can be tested on their own. Seconds and metres.
export const bakeTime=30,feverAfter=12,feverTime=5
export type Bun={start:number;raw:number;gold:number;burnt:number;royal:boolean}
export type Stage='empty'|'raw'|'gold'|'burnt'|'gone'
export function pour(now:number,rng:()=>number,fever=false):Bun{
 if(fever)return {start:now+rng()*.12,raw:.18+rng()*.25,gold:1.5,burnt:.6,royal:rng()<.25}
 const pace=1-.42*Math.min(1,now/bakeTime),royal=rng()<.13
 return {start:now+.2+rng()*.8,raw:(1.3+rng()*1.3)*pace,gold:Math.max(.72,1.15*pace)*(royal?.8:1),burnt:.8,royal}
}
export function stageOf(b:Bun,now:number):Stage{
 let t=now-b.start
 if(t<0)return 'empty'
 if((t-=b.raw)<0)return 'raw'
 if((t-=b.gold)<0)return 'gold'
 return t<b.burnt?'burnt':'gone'
}
// Every five buns in a row raise the multiplier, up to four times.
export const bunFactor=(combo:number)=>Math.min(4,1+Math.floor(combo/5))

export const releaseAt=.5,cooldown=1100,flight=.95
export type Throw={id:string;from:string;x:number;z:number;a:number;at:number}
export type Hit={id:string;by:string;to:string;x:number;z:number}
export const ballAt=(b:Pick<Throw,'x'|'z'|'a'>,t:number)=>({
 x:b.x+Math.sin(b.a)*13*t,z:b.z+Math.cos(b.a)*13*t,y:1.25+2.6*t-4.5*t*t
})
type Point={x:number;y:number;z:number}
// Test the whole step, not just its end, so a slow frame cannot skip a target.
export function touches(from:Point,to:Point,body:{x:number;z:number;h?:number},radius=.62){
 const dx=to.x-from.x,dz=to.z-from.z,l=dx*dx+dz*dz
 const t=l?Math.max(0,Math.min(1,((body.x-from.x)*dx+(body.z-from.z)*dz)/l)):0
 const y=from.y+(to.y-from.y)*t-(body.h??0)
 return y>0&&y<2.1&&Math.hypot(from.x+dx*t-body.x,from.z+dz*t-body.z)<radius
}
// Help thumbs aim: pick the target closest to where the camera looks.
export function aimAt(me:{x:number;z:number},facing:number,targets:{x:number;z:number}[]){
 let best=facing,score=.62
 for(const p of targets){
  const dx=p.x-me.x,dz=p.z-me.z,d=Math.hypot(dx,dz)
  if(d<.3||d>11)continue
  const a=Math.atan2(dx,dz),off=Math.abs(Math.atan2(Math.sin(a-facing),Math.cos(a-facing)))
  if(off<.55&&off+d*.012<score){score=off+d*.012;best=a}
 }
 return best
}

// Stop the hand at the called hour. Within 3 degrees counts as exact.
export type Round={hour:number;spin:number;back?:boolean;wobble?:boolean;fog?:boolean;double?:boolean;call:string}
export function clockRounds(rng:()=>number):Round[]{
 const hour=()=>1+Math.floor(rng()*11)
 return [
  {hour:12,spin:2.3,call:'몸풀기'},
  {hour:3,spin:2,call:'목표가 바뀌었어요'},
  {hour:9,spin:1.9,back:true,call:'거꾸로 돌아요'},
  {hour:hour(),spin:1.6,call:'조금 더 빠르게'},
  {hour:hour(),spin:1.9,wobble:true,call:'바늘이 비틀거려요'},
  {hour:12,spin:1.7,fog:true,call:'안개 속으로 사라져요'},
  {hour:hour(),spin:1.35,back:true,call:'거꾸로, 더 빠르게'},
  {hour:12,spin:1,double:true,call:'마지막 열두시! 점수 두 배'}
 ]
}
export const handAt=(r:Round,from:number,t:number)=>(r.back?-1:1)*(from+t/r.spin+(r.wobble?.055*Math.sin(t*5.2):0))
export const offHour=(turns:number,hour:number)=>{const f=(((turns-hour/12)%1)+1)%1;return Math.min(f,1-f)*360}
export const clockScore=(degrees:number)=>degrees<=3?100:Math.max(0,Math.round(100-(degrees-3)*2))

// Curling, in sheet units: 300 wide, 600 long, the stone starts near the bottom.
export const sheet={w:300,h:600,x:150,y:530,r:14,pull:130,house:{x:150,y:108},rings:[28,60,95],points:[10,6,3],stones:5}
export type Stone={x:number;y:number;vx:number;vy:number;guard?:boolean}
export function shot(pullX:number,pullY:number){
 const l=Math.hypot(pullX,pullY),power=Math.min(1,l/sheet.pull)*554
 return l<8?undefined:{vx:-pullX/l*power,vy:-pullY/l*power}
}
export function stonePoints(s:Stone){
 if(s.guard)return 0
 const d=Math.hypot(s.x-sheet.house.x,s.y-sheet.house.y)
 return sheet.points[sheet.rings.findIndex(r=>d<=r)]??0
}
// Moves every stone, bounces equal masses apart and drops those that left the ice.
export const ice=190,swept=105,bend=46
export function slide(stones:Stone[],dt:number,friction=ice){
 let knocks=0
 for(const s of stones){
  const v=Math.hypot(s.vx,s.vy),next=Math.max(0,v-friction*dt)
  s.x+=s.vx*dt;s.y+=s.vy*dt
  s.vx=v?s.vx*next/v:0;s.vy=v?s.vy*next/v:0
 }
 for(let i=0;i<stones.length;i++)for(let j=i+1;j<stones.length;j++){
  const a=stones[i],b=stones[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.01
  if(d>=sheet.r*2)continue
  const nx=dx/d,ny=dy/d,gap=(sheet.r*2-d)/2
  a.x-=nx*gap;a.y-=ny*gap;b.x+=nx*gap;b.y+=ny*gap
  const p=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny
  if(p<=0)continue
  a.vx-=p*nx*.95;a.vy-=p*ny*.95;b.vx+=p*nx*.95;b.vy+=p*ny*.95;knocks++
 }
 const kept=stones.filter(s=>s.x>-sheet.r&&s.x<sheet.w+sheet.r&&s.y>-sheet.r&&s.y<sheet.h+sheet.r)
 return {stones:kept,knocks,moving:kept.some(s=>s.vx||s.vy)}
}
