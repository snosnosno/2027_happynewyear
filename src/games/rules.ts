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

export const roundTime=60
export const cooldown=800
export const flight=.95
export type Throw={id:string;from:string;name:string;x:number;z:number;a:number;at:number}
export type Hit={id:string;by:string;to:string;name:string;x:number;z:number}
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
