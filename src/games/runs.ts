// The two endless runs as plain state machines: step(state, dt, input, rng) reports what happened.
export type Happening={kind:'star'|'near'|'jump'|'land'|'clear'|'smash'|'hurt'|'over'|'lamb'|'fever'|'calm'|'shield'|'ramp'|'fly'|'home';x:number;y:number;points?:number}
type Rng=()=>number

// ---- Sledding. The view scrolls up the slope; one open lane is always within reach.
export const slope={w:300,h:400,sled:92,steer:430,gap:150}
export const sledSpeed=(metres:number)=>Math.min(520,170+metres*.65)
// The lane narrows as the run goes on.
export const laneWidth=(metres:number)=>Math.max(33,48-metres*.022)
export function treeRow(lane:number,rng:Rng,room=48){
 const next=Math.max(48,Math.min(slope.w-48,lane+(rng()-.5)*200))
 const trees:number[]=[]
 for(let x=14+rng()*24;x<slope.w;x+=40+rng()*26)if(Math.abs(x-next)>room&&rng()<.8)trees.push(x)
 return {lane:next,trees}
}
type Extra={kind:'star'|'ramp'|'shield';x:number}
export type Row={y:number;trees:number[];extra:Extra|null;passed:boolean}
export const flightTime=1.05
export function newSled(){return {x:slope.w/2,run:0,bonus:0,lane:slope.w/2,rows:[] as Row[],next:slope.h*.8,count:0,combo:0,warm:0,air:0,shield:false,safe:0,over:false}}
export type SledState=ReturnType<typeof newSled>
export const sledMetres=(s:SledState)=>Math.floor(s.run/12)+s.bonus
export function stepSled(s:SledState,dt:number,move:number,rng:Rng):Happening[]{
 const out:Happening[]=[]
 if(s.over)return out
 const go=sledSpeed(s.run/12)*(s.air>0?1.25:1)*dt
 s.run+=go;s.next-=go;s.safe=Math.max(0,s.safe-dt)
 if(s.combo&&(s.warm-=dt)<=0)s.combo=0
 if(s.air>0&&(s.air-=dt)<=0){s.air=0;s.safe=Math.max(s.safe,.35);out.push({kind:'land',x:s.x,y:slope.sled})}
 while(s.next<slope.h+40){
  const {lane,trees}=treeRow(s.lane,rng,Math.max(laneWidth(s.run/12),84-s.count*6));s.lane=lane;s.count++
  const roll=rng()
  const kind=s.count%22===6&&!s.shield?'shield':roll<.13&&s.count>3?'ramp':roll<.5?'star':null
  s.rows.push({y:s.next,trees,extra:kind?{kind,x:lane}:null,passed:false});s.next+=slope.gap
 }
 s.x=Math.max(16,Math.min(slope.w-16,s.x+Math.max(-1,Math.min(1,move))*slope.steer*dt))
 const gain=(kind:Happening['kind'],n:number,x:number,y:number)=>{
  s.combo=Math.min(9,s.combo+1);s.warm=3.2
  const points=n*(1+Math.floor(s.combo/3));s.bonus+=points;out.push({kind,x,y,points})
 }
 for(const r of s.rows){
  r.y-=go
  const near=r.trees.reduce((d,x)=>Math.min(d,Math.abs(x-s.x)),999)
  if(!s.air&&!s.safe&&Math.abs(r.y-slope.sled)<18&&near<20){
   if(s.shield){s.shield=false;s.safe=1.1;s.combo=0;out.push({kind:'hurt',x:s.x,y:slope.sled})}
   else{s.over=true;out.push({kind:'over',x:s.x,y:slope.sled});return out}
  }
  if(r.extra&&Math.hypot(r.extra.x-s.x,r.y-slope.sled)<(r.extra.kind==='ramp'?30:27)){
   const {kind,x}=r.extra
   if(kind==='star'){gain('star',4,x,r.y);r.extra=null}
   else if(kind==='shield'){s.shield=true;out.push({kind,x,y:r.y});r.extra=null}
   else if(!s.air){s.air=flightTime;out.push({kind,x,y:r.y});r.extra=null}
  }
  if(!r.passed&&r.y<slope.sled-18){
   r.passed=true
   if(s.air&&r.trees.length)gain('fly',3,s.x,slope.sled)
   else if(near<34&&!s.safe)gain('near',2,s.x,slope.sled)
  }
 }
 s.rows=s.rows.filter(r=>r.y>-50)
 return out
}

// ---- The flock run. Lambs behind the lead sheep are both lives and the score multiplier.
export const field={w:430,h:250,ground:206,sheep:104,flock:5}
export const heights={fence:32,tall:88,owlLow:52,owlHigh:86}
const gravity=1800,firstJump=520,secondJump=480
export const starsForFever=12,redTime=5
export type Thing={kind:'fence'|'tall'|'owl'|'lamb'|'star';x:number;y:number;done:boolean}
// A run lasts a minute. The last stretch pays double and every lamb brought home adds more.
export const flockTime=60,sprintTime=12,homeBonus=20
export const flockSpeed=(t:number)=>225+t*4.6
export function newFlock(){return {t:0,run:0,y:0,vy:0,jumps:0,early:0,lambs:2,score:0,stars:0,red:0,safe:0,things:[] as Thing[],next:field.w+60,count:0,over:false,home:false}}
export type FlockState=ReturnType<typeof newFlock>
export function hopFlock(s:FlockState){
 if(s.over)return false
 if(s.jumps===0){s.vy=firstJump;s.jumps=1;return true}
 if(s.jumps===1){s.vy=secondJump;s.jumps=2;return true}
 s.early=.13
 return false
}
export function stepFlock(s:FlockState,dt:number,rng:Rng):Happening[]{
 const out:Happening[]=[]
 if(s.over)return out
 const speed=flockSpeed(s.t)*(s.red>0?1.3:1),go=speed*dt
 s.t+=dt;s.run+=go;s.next-=go;s.safe=Math.max(0,s.safe-dt);s.early=Math.max(0,s.early-dt)
 if(s.red&&(s.red-=dt)<=0){s.red=0;s.safe=1;out.push({kind:'calm',x:field.sheep,y:s.y})}
 if(s.jumps){
  s.y+=s.vy*dt-gravity*dt*dt/2;s.vy-=gravity*dt
  if(s.y<=0){
   s.y=0;s.vy=0;s.jumps=0;out.push({kind:'land',x:field.sheep,y:0})
   // A tap just before landing still counts.
   if(s.early){s.early=0;hopFlock(s);out.push({kind:'jump',x:field.sheep,y:0})}
  }
 }
 while(s.next<field.w+60){
  const x=s.next,pace=flockSpeed(s.t),add=(kind:Thing['kind'],dx=0,y=0)=>{s.things.push({kind,x:x+dx,y,done:false})}
  const roll=rng();s.count++
  let room=.95
  if(s.count%11===4&&s.lambs<field.flock){add('lamb',0,rng()<.4?46:0);room=.6}
  else if(s.t>16&&roll<.22){add('owl');for(let i=-1;i<2;i++)add('star',i*30,8);room=.85}
  else if(s.t>7&&roll<.47){add('tall');add('star',0,122);room=1.25}
  else if(s.t>11&&roll<.62){add('fence');add('fence',pace*.92);add('star',pace*.46,14);room=1.85}
  else{add('fence');for(let i=-1;i<2;i++)if(roll<.86)add('star',i*34,i?58:72)}
  s.next+=pace*(room*Math.max(.74,1-s.t*.005)+rng()*.45)
 }
 if(s.t>=flockTime){
  const points=s.lambs*homeBonus
  s.over=s.home=true;s.score+=points;out.push({kind:'home',x:field.sheep,y:s.y,points});return out
 }
 const worth=(1+s.lambs)*(s.t>flockTime-sprintTime?2:1)
 for(const o of s.things){
  o.x-=go
  if(o.done)continue
  const dx=Math.abs(o.x-field.sheep)
  if(o.kind==='star'||o.kind==='lamb'){
   if(dx<30&&Math.abs(o.y+12-(s.y+18))<34){
    o.done=true
    if(o.kind==='lamb'){s.lambs=Math.min(field.flock,s.lambs+1);out.push({kind:'lamb',x:o.x,y:o.y})}
    else{
     s.score+=worth;out.push({kind:'star',x:o.x,y:o.y,points:worth})
     if(!s.red&&++s.stars>=starsForFever){s.stars=0;s.red=redTime;out.push({kind:'fever',x:field.sheep,y:s.y})}
    }
   }
   continue
  }
  const touch=dx<22&&(o.kind==='owl'?s.y+34>heights.owlLow&&s.y<heights.owlHigh:s.y<(o.kind==='tall'?heights.tall:heights.fence)-6)
  if(touch&&s.red){o.done=true;s.score+=worth*2;out.push({kind:'smash',x:o.x,y:o.kind==='owl'?70:20,points:worth*2})}
  else if(touch&&!s.safe){
   o.done=true
   if(!s.lambs){s.over=true;out.push({kind:'over',x:field.sheep,y:s.y});return out}
   s.lambs--;s.safe=1.2;out.push({kind:'hurt',x:field.sheep,y:s.y})
  }else if(o.x<field.sheep-22){
   o.done=true
   if(!s.safe){const points=worth*(o.kind==='tall'?2:1);s.score+=points;out.push({kind:'clear',x:o.x,y:s.y,points})}
  }
 }
 s.things=s.things.filter(o=>o.x>-40)
 return out
}
