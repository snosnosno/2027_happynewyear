// Pure rules, kept free of the DOM so they can be tested on their own. Seconds and metres.
export const bakeTime=30
export type Bun={start:number;raw:number;gold:number;burnt:number}
export type Stage='empty'|'raw'|'gold'|'burnt'|'gone'
export function pour(now:number,rng:()=>number):Bun{
 const pace=1-.42*Math.min(1,now/bakeTime)
 return {start:now+.2+rng()*.8,raw:(1.3+rng()*1.3)*pace,gold:Math.max(.72,1.15*pace),burnt:.8}
}
export function stageOf(b:Bun,now:number):Stage{
 let t=now-b.start
 if(t<0)return 'empty'
 if((t-=b.raw)<0)return 'raw'
 if((t-=b.gold)<0)return 'gold'
 return t<b.burnt?'burnt':'gone'
}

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

// Stop the hand at twelve. Within 3 degrees counts as exact.
export const spins=[2.2,1.75,1.4,1.1,.85]
export const offTwelve=(turns:number)=>{const f=((turns%1)+1)%1;return Math.min(f,1-f)*360}
export const clockScore=(degrees:number)=>degrees<=3?100:Math.max(0,Math.round(100-(degrees-3)*2))

// Curling, in sheet units: 300 wide, 420 long, the stone starts near the bottom.
export const sheet={w:300,h:420,x:150,y:350,r:14,house:{x:150,y:96},rings:[22,48,76],points:[10,6,3],stones:5}
export type Stone={x:number;y:number;vx:number;vy:number}
export function shot(pullX:number,pullY:number){
 const l=Math.hypot(pullX,pullY),power=Math.min(1,l/110)*430
 return l<8?undefined:{vx:-pullX/l*power,vy:-pullY/l*power}
}
export function stonePoints(s:Stone){
 const d=Math.hypot(s.x-sheet.house.x,s.y-sheet.house.y)
 return sheet.points[sheet.rings.findIndex(r=>d<=r)]??0
}
// Moves every stone, bounces equal masses apart and drops those that left the ice.
export function slide(stones:Stone[],dt:number){
 let knocks=0
 for(const s of stones){
  const v=Math.hypot(s.vx,s.vy),next=Math.max(0,v-190*dt)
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

// Sledding: rows of trees with one open lane that never jumps out of reach.
export const slope={w:300,h:400,sled:92,steer:430,gap:150}
export const sledSpeed=(metres:number)=>Math.min(440,190+metres*.55)
export function treeRow(lane:number,rng:()=>number){
 const next=Math.max(48,Math.min(slope.w-48,lane+(rng()-.5)*200))
 const trees:number[]=[]
 for(let x=14+rng()*24;x<slope.w;x+=40+rng()*26)if(Math.abs(x-next)>48&&rng()<.8)trees.push(x)
 return {lane:next,trees}
}

// Sheep hurdles. Time in the air is fixed, so spacing grows with speed.
export const field={w:480,h:230,ground:190,sheep:90,fence:34}
export const hopSpeed=(cleared:number)=>Math.min(440,215+cleared*7)
export const hopHeight=(air:number)=>Math.max(0,560*air-900*air*air)
export const hopTime=560/900
export const fenceGap=(speed:number,rng:()=>number)=>speed*(1.02+rng()*.85)
