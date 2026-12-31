import { DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Shape, ShapeGeometry, SphereGeometry, Vector2, type Bone } from 'three'
import { struck, throwing } from './model'
import { releaseAt } from './games/rules'
import type { Point } from './avatarModel'

const lerp=(a:number,b:number,k:number)=>a+(b-a)*k
const {sin,cos,abs,max,PI}=Math
const blendTime=320
// Shared by every avatar for the page's lifetime, so avatars never dispose it.
const snowGeo=new SphereGeometry(.13,9,7),snowMat=new MeshLambertMaterial({color:0xf6f9ff})

type Pose={
 at?:Point;turn?:Point          // whole figure
 chest?:Point;head?:Point
 left?:Point;right?:Point       // arms
 legs?:[Point,Point]
 reach?:number                  // 1 brings both shoulders forward so short arms can meet
 closed?:boolean
}
// Arms hang slightly outward at rest. A positive lift swings them forward, inward brings the hands together.
const arms=(lift:number,inward:number)=>({left:[-lift,0,inward] as Point,right:[-lift,0,-inward] as Point})

// Blend through [time, value] steps, easing in and out of each one.
function track(u:number,...steps:[number,number][]){
 let i=1
 while(i<steps.length-1&&u>steps[i][0])i++
 const [a,x]=steps[i-1],[b,y]=steps[i],k=max(0,Math.min(1,(u-a)/(b-a)))
 return lerp(x,y,k*k*(3-2*k))
}

const beats=2.3 // per second
// Whole turns end where they began, so nothing unwinds in the next blend.
const wrap=(a:number)=>Math.atan2(sin(a),cos(a))
const smooth=(k:number)=>k*k*(3-2*k)
type Step=Required<Pick<Pose,'at'|'turn'|'chest'|'head'|'left'|'right'|'legs'>>
// Each step lasts four beats. side swings between -1 and 1 and hop rises once a beat.
const steps:((b:number)=>Step)[]=[
 // Running man: high knees with pumping arms.
 b=>{
   const side=sin(b*PI),hop=abs(side)
   return {at:[side*.12,.13*hop,0],turn:[.06,side*.35,-side*.1],chest:[.12,-side*.35,side*.1],head:[-.12+.16*hop,side*.25,side*.12],
     left:[-1.3*side-.3,0,-.25],right:[1.3*side-.3,0,.25],legs:[[-1.25*max(0,side)+.55*max(0,-side),0,-.08],[-1.25*max(0,-side)+.55*max(0,side),0,.08]]}
 },
 // Disco: lunge from side to side, one arm pointing at the sky.
 b=>{
   const s=sin(b*PI),side=Math.sign(s)*Math.sqrt(abs(s)),up=max(0,side),down=max(0,-side)
   return {at:[side*.26,.05*abs(cos(b*PI)),0],turn:[0,side*.3,side*.17],chest:[0,side*.3,side*.14],head:[-.16,side*.35,side*.12],
     left:[-.5,0,-.35-2*down],right:[-.5,0,.35+2*up],legs:[[-.15,0,-.15-.5*up],[-.15,0,.15+.5*down]]}
 },
 // Star jumps: both arms thrown up, feet apart at the top.
 b=>{
   const hop=abs(sin(b*PI)),sway=sin(b*PI/2)
   return {at:[0,.42*hop-.05*(1-hop),0],turn:[0,sway*.5,sway*.08],chest:[.2*(1-hop)-.1*hop,0,0],head:[.18-.4*hop,0,sway*.16],
     left:[-.4,0,-.2-2.1*hop],right:[-.4,0,.2+2.1*hop],legs:[[0,0,-.62*hop],[0,0,.62*hop]]}
 },
 // Two spins on one foot with the arms out, then a jump to finish.
 b=>{
   const k=b%4,leap=k>3?sin((k-3)*PI):0,out=1-leap
   return {at:[0,.07*abs(sin(b*PI))*out+.5*leap,0],turn:[0,0,.1*out],chest:[-.1*leap,0,0],head:[-.3*leap,0,-.12*out],
     left:[-.2,0,-1.25-.7*leap],right:[-.2,0,1.25+.7*leap],legs:[[-.05-.7*leap,0,-.1],[-.95*out-.7*leap,0,.1]]}
 }
]
const mix=(a:Point,b:Point,k:number)=>a.map((v,i)=>lerp(v,b[i],k)) as Point
function dance(b:number):Pose{
 const i=Math.floor(b/4),k=smooth(Math.min(1,b%4/.5))
 const to=steps[i%4](b),from=i?steps[(i-1)%4](b):to
 const p:Step={at:mix(from.at,to.at,k),turn:mix(from.turn,to.turn,k),chest:mix(from.chest,to.chest,k),head:mix(from.head,to.head,k),
   left:mix(from.left,to.left,k),right:mix(from.right,to.right,k),legs:[mix(from.legs[0],to.legs[0],k),mix(from.legs[1],to.legs[1],k)]}
 // Added after mixing and kept within half a turn, so nothing ever unwinds.
 if(i%4===3){const spin=4*PI*smooth(Math.min(1,b%4/3));p.turn[1]+=Math.atan2(sin(spin),cos(spin))}
 return p
}

// Several ways to take a snowball. Each lasts 1.5 seconds and ends at rest.
const hurt:((u:number)=>Pose)[]=[
 // Whirl: two turns in the air, then a dizzy stagger.
 u=>{
   const up=track(u,[0,0],[.18,1],[.42,0]),fling=track(u,[0,0],[.1,1],[.55,.85],[.8,.3],[1.5,0])
   const dizzy=track(u,[.4,0],[.6,1],[1.1,.7],[1.5,0]),w=u*9
   return {at:[.14*sin(w)*dizzy,.5*up,-.2*track(u,[0,0],[.3,1],[1.5,0])],turn:[-.12*fling,wrap(4*PI*track(u,[0,0],[.75,1])),.2*sin(w)*dizzy],
     chest:[-.2*fling+.12*cos(w)*dizzy,0,.16*sin(w+1)*dizzy],head:[.22*cos(w)*dizzy,0,.34*sin(w+.8)*dizzy],
     left:[-.3*fling,0,-1.5*fling-.3*sin(w)*dizzy],right:[-.3*fling,0,1.5*fling-.3*sin(w)*dizzy],
     legs:[[-.5*up,0,-.35*fling],[.5*up,0,.35*fling]],closed:u<1.15}
 },
 // Flop: knocked flat on the back with the feet kicking, then a bounce upright.
 u=>{
   const down=track(u,[0,0],[.3,1],[1.02,1],[1.26,0]),up=track(u,[0,0],[.14,1],[.3,0])+.3*track(u,[.3,0],[.38,1],[.47,0])+.75*track(u,[1.02,0],[1.18,1],[1.36,0])
   const kick=track(u,[.3,0],[.42,1],[.9,1],[1.05,0]),w=u*24
   return {at:[0,.37*down+.4*up,.5*down],turn:[-PI/2*down,0,0],head:[.12*down,.2*sin(u*15)*kick,0],
     left:[-.5*kick,0,-1.7*down+.25*sin(w)*kick],right:[-.5*kick,0,1.7*down+.25*sin(w)*kick],
     legs:[[(-.85+.5*sin(w))*kick,0,-.15*down],[(-.85-.5*sin(w))*kick,0,.15*down]],closed:u<.95}
 },
 // Freeze: stiff with cold, a fast shiver, then a big shake to throw the snow off.
 u=>{
   const jolt=track(u,[0,0],[.08,1],[.22,.55],[.9,.55],[1.05,0]),cold=track(u,[.12,0],[.25,1],[.85,1],[.95,0])
   const shake=track(u,[.85,0],[.98,1],[1.25,1],[1.45,0]),hop=track(u,[.9,0],[1.02,1],[1.16,0]),s=sin(u*60)*cold,w=sin(u*30)*shake
   return {at:[.035*s,.16*track(u,[0,0],[.08,1],[.2,0])+.24*hop,-.18*jolt],turn:[-.24*jolt,.3*w,.05*s],
     chest:[-.1*jolt+.16*cold,.35*w,0],head:[-.3*jolt+.2*cold,-.7*w,.05*s],
     left:[-1.25*cold,0,.75*cold-.9*jolt*(1-cold)-1.3*shake],right:[-1.25*cold,0,-.75*cold+.9*jolt*(1-cold)+1.3*shake],
     legs:[[0,0,.07*cold-.2*shake],[0,0,-.07*cold+.2*shake]],closed:u<.9}
 }
]
export const hurtStyles=hurt.length

// t is the scene clock, u the seconds since this action began, style the way to be struck.
export function pose(act:number,t:number,u:number,style=0):Pose|undefined{
 if(act===throwing){
   // Dig in, swing the arm through a full circle, leap to let go at releaseAt, then spin with the follow-through.
   const bend=track(u,[0,0],[.14,1],[.24,1],[.4,-.35],[.54,.55],[.95,0])
   const twist=track(u,[.2,0],[.4,-.7],[.54,.6],[.95,0])
   const leap=track(u,[.34,0],[.5,1],[.68,0]),kick=track(u,[.24,0],[.4,1],[.54,-.55],[.8,0])
   const swing=track(u,[0,0],[.14,-.8],[.24,-.8],[.38,1.9],[.54,5.2],[.8,2*PI],[.95,2*PI])
   return {at:[0,.34*leap-.14*max(0,bend),.12*leap],turn:[0,wrap(track(u,[.5,0],[.88,2*PI],[.95,2*PI])),0],
     chest:[.95*bend,twist,0],head:[-.45*max(0,bend),-twist*.6,0],
     right:[wrap(swing),0,track(u,[0,.1],[.24,.1],[.38,.5],[.54,.2],[.95,0])],
     left:[track(u,[0,0],[.14,.5],[.4,-1.7],[.54,.9],[.95,0]),0,track(u,[0,-.15],[.4,-.5],[.6,-1.1],[.95,0])],
     legs:[[-1.5*max(0,kick)+.7*max(0,-kick),0,0],[.35*max(0,kick)-.5*max(0,-kick),0,0]]}
 }
 if(act===struck)return hurt[style](u)
 if(act===2){
   const sway=sin(t*1.5)
   return {at:[0,-.19,0],chest:[-.05,0,sway*.025],head:[.02,sway*.16,0],
     left:[.3,0,-.12],right:[.3,0,.12],legs:[[-1.42+.07*max(0,sin(t*3)),.12,0],[-1.42+.07*max(0,-sin(t*3)),-.12,0]]}
 }
 if(act===3){
   const breath=sin(t*1.7)
   return {at:[0,.37,.82],turn:[-PI/2,0,0],chest:[.012*breath,0,0],head:[.05,0,.05],
     left:[0,0,-.55],right:[0,0,.55],legs:[[0,0,-.14],[0,0,.14]],closed:true}
 }
 if(act===4)return dance(u*beats)
 if(act===5)return {chest:[.13+.015*sin(t*1.4),0,0],head:[.24+.02*sin(t*1.4),0,0],...arms(1.75,1.12),reach:1,closed:true}
 if(act===6){
   const open=.5+.5*sin(t*15)
   return {at:[0,.025*open,0],chest:[-.02,0,.02*sin(t*3.7)],head:[-.04,0,.06*sin(t*3.7)],...arms(1.6,1.12-.72*open),reach:1}
 }
}

// Distant neighbours are one rigid mesh, so only the whole figure can move.
function rigid(act:number,t:number,u:number,style:number):Pose|undefined{
 const p=pose(act,t,u,style)
 if(!p)return
 if(act===throwing)return {at:p.at,turn:[.4*p.chest![0],p.chest![1]+p.turn![1],0]}
 if(act===5)return {turn:[.15,0,0]}
 if(act===6)return {at:[0,.05*abs(sin(t*7.5)),0],turn:[0,0,.03*sin(t*7.5)]}
 return {at:p.at,turn:p.turn}
}

const starGeo=new ShapeGeometry(new Shape(Array.from({length:10},(_,i)=>new Vector2(sin(i*PI/5),cos(i*PI/5)).multiplyScalar(i%2?.05:.115))))
const starMat=new MeshBasicMaterial({color:0xffd34d,side:DoubleSide})
// Snow stuck to the face, then stars circling the head. Made the first time this visitor is struck.
function createDaze(head:Bone){
 const mask=new Group(),ring=new Group()
 for(const [x,y,s] of [[0,.36,1.5],[.17,.27,.95],[-.18,.3,1.05],[.09,.52,.9],[-.1,.17,.8]]){
   const m=new Mesh(snowGeo,snowMat);m.position.set(x,y,.36);m.scale.set(s,s,s*.62);mask.add(m)
 }
 for(let i=0;i<5;i++)ring.add(new Mesh(starGeo,starMat))
 ring.position.y=.98
 head.add(mask,ring)
 return {update(u:number){
   // Scale never reaches zero, which would leave a matrix that cannot be inverted.
   const stuck=track(u,[0,1],[.75,1],[1.05,0]),dizzy=track(u,[.25,0],[.4,1],[1.2,1],[1.45,0])
   mask.visible=u>=0&&stuck>.01;ring.visible=u>=0&&dizzy>.01
   if(mask.visible)mask.scale.set(stuck,stuck,1)
   if(ring.visible){
     ring.scale.setScalar(dizzy)
     ring.children.forEach((s,i)=>{const a=u*7+i*PI*.4;s.position.set(.5*sin(a),.06*sin(a*2),.5*cos(a));s.rotation.set(0,a,u*5)})
   }
 }}
}

/** Lays an action over the walking and idle animation and eases between them. */
export function poser(body:Group,bones:Bone[],simple:boolean){
 const joints=simple?[]:bones
 const shoulders=simple?[]:[bones[4].position.clone(),bones[5].position.clone()]
 const snowball=simple?undefined:new Mesh(snowGeo,snowMat)
 if(snowball){snowball.position.set(.06,-.36,.05);snowball.visible=false;bones[5].add(snowball)}
 let previous=0,since=-Infinity,style=0,daze:ReturnType<typeof createDaze>|undefined
 let from:number[]=[],now:number[]=[]
 const read=()=>{
   const out=[...body.position.toArray(),body.rotation.x,body.rotation.y,body.rotation.z]
   for(const b of joints)out.push(b.position.x,b.position.y,b.position.z,b.rotation.x,b.rotation.y,b.rotation.z,b.scale.y)
   return out
 }
 const write=(v:number[])=>{
   body.position.set(v[0],v[1],v[2]);body.rotation.set(v[3],v[4],v[5])
   joints.forEach((b,i)=>{
     const o=6+i*7
     b.position.set(v[o],v[o+1],v[o+2]);b.rotation.set(v[o+3],v[o+4],v[o+5]);b.scale.y=v[o+6]
   })
 }
 return {
   // Joints the walking animation never writes have to start each frame at rest.
   rest(){
     body.position.set(0,0,0);body.rotation.set(0,0,0)
     if(simple)return
     bones[1].rotation.y=0
     for(const i of [4,5,6,7])bones[i].rotation.set(0,0,0)
     bones[4].position.copy(shoulders[0]);bones[5].position.copy(shoulders[1])
   },
   apply(act:number,t:number){
     const stamp=performance.now(),u=act===previous?(stamp-since)/1000:0
     if(act===struck&&act!==previous)style=Math.floor(Math.random()*hurtStyles)
     const p=simple?rigid(act,t,u,style):pose(act,t,u,style)
     if(snowball){
       // The snow grows as it is packed.
       snowball.visible=act===throwing&&u>.12&&u<releaseAt
       if(snowball.visible)snowball.scale.setScalar(.5+1.1*Math.min(1,(u-.12)/.2))
     }
     if(!simple&&act===struck)daze??=createDaze(bones[2])
     daze?.update(act===struck?u:-1)
     if(p){
       body.position.set(...(p.at??[0,0,0]));body.rotation.set(...(p.turn??[0,0,0]))
       if(!simple){
         bones[1].rotation.set(...(p.chest??[0,0,0]));bones[2].rotation.set(...(p.head??[0,0,0]))
         bones[4].rotation.set(...(p.left??[0,0,0]));bones[5].rotation.set(...(p.right??[0,0,0]))
         // Without leg poses of its own, an action keeps the walking legs.
         if(p.legs){bones[6].rotation.set(...p.legs[0]);bones[7].rotation.set(...p.legs[1])}
         if(p.closed)bones[3].scale.y=.09
         if(p.reach)[4,5].forEach((b,i)=>{
           bones[b].position.x=lerp(shoulders[i].x,(i?1:-1)*.23,p.reach!)
           bones[b].position.z=shoulders[i].z+.17*p.reach!
         })
       }
     }
     if(act!==previous){from=now;since=stamp;previous=act}
     const k=(stamp-since)/(act===throwing||act===struck?90:blendTime)
     const target=read()
     if(k<1&&from.length===target.length){
       const e=k*k*(3-2*k)
       now=target.map((v,i)=>lerp(from[i],v,e))
       write(now)
     }else now=target
   }
 }
}
