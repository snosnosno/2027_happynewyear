import type { Bone, Group } from 'three'
import type { Point } from './avatarModel'

const lerp=(a:number,b:number,k:number)=>a+(b-a)*k
const {sin,cos,abs,max,PI}=Math
const blendTime=320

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

function pose(act:number,t:number):Pose|undefined{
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
 if(act===4){
   const beat=t*7.2,side=sin(beat/2),bounce=abs(cos(beat/2))
   return {at:[side*.1,.09*bounce,0],turn:[0,.42*sin(beat/4),side*.09],chest:[0,side*.22,-side*.13],head:[.05*bounce,0,side*.15],
     left:[-.35,0,-1.25-.75*side],right:[-.35,0,1.25-.75*side],
     legs:[[-.75*max(0,side),0,-.1],[-.75*max(0,-side),0,.1]]}
 }
 if(act===5)return {chest:[.13+.015*sin(t*1.4),0,0],head:[.24+.02*sin(t*1.4),0,0],...arms(1.75,1.12),reach:1,closed:true}
 if(act===6){
   const open=.5+.5*sin(t*15)
   return {at:[0,.025*open,0],chest:[-.02,0,.02*sin(t*3.7)],head:[-.04,0,.06*sin(t*3.7)],...arms(1.6,1.12-.72*open),reach:1}
 }
}

// Distant neighbours are one rigid mesh, so only the whole figure can move.
function rigid(act:number,t:number):Pose|undefined{
 const p=pose(act,t)
 if(!p)return
 if(act===5)return {turn:[.15,0,0]}
 if(act===6)return {at:[0,.05*abs(sin(t*7.5)),0],turn:[0,0,.03*sin(t*7.5)]}
 return {at:p.at,turn:p.turn}
}

/** Lays an action over the walking and idle animation and eases between them. */
export function poser(body:Group,bones:Bone[],simple:boolean){
 const joints=simple?[]:bones
 const shoulders=simple?[]:[bones[4].position.clone(),bones[5].position.clone()]
 let previous=0,since=-Infinity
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
     const p=simple?rigid(act,t):pose(act,t)
     if(p){
       body.position.set(...(p.at??[0,0,0]));body.rotation.set(...(p.turn??[0,0,0]))
       if(!simple){
         bones[1].rotation.set(...(p.chest??[0,0,0]));bones[2].rotation.set(...(p.head??[0,0,0]))
         bones[4].rotation.set(...(p.left??[0,0,0]));bones[5].rotation.set(...(p.right??[0,0,0]))
         bones[6].rotation.set(...(p.legs?.[0]??[0,0,0]));bones[7].rotation.set(...(p.legs?.[1]??[0,0,0]))
         if(p.closed)bones[3].scale.y=.09
         if(p.reach)[4,5].forEach((b,i)=>{
           bones[b].position.x=lerp(shoulders[i].x,(i?1:-1)*.23,p.reach!)
           bones[b].position.z=shoulders[i].z+.17*p.reach!
         })
       }
     }
     const stamp=performance.now()
     if(act!==previous){from=now;since=stamp;previous=act}
     const k=(stamp-since)/blendTime
     const target=read()
     if(k<1&&from.length===target.length){
       const e=k*k*(3-2*k)
       now=target.map((v,i)=>lerp(from[i],v,e))
       write(now)
     }else now=target
   }
 }
}
