import * as T from 'three'
import type {VillageLink} from '../link'
import {distance,struck,throwing} from '../model'
import {chime,play} from '../fx'
import {loudness} from '../sound/ears'
import {aimAt,ballAt,cooldown,flight,releaseAt,touches,type Throw,type Hit} from './rules'
type Target={id:string;x:number;z:number}
type Ball={e:Throw;mesh:T.Mesh;prev:{x:number;y:number;z:number};mine:boolean;trail:number}
type Shout={sprite:T.Sprite;wide:number;y:number;tilt:number;age:number}
const flakes=300,trailGap=.4
const words=['퍽!','철퍽!','앗 차가워!','으악!']
// Comic words are drawn once each and shared by every hit.
const papers=new Map<string,{map:T.CanvasTexture;wide:number}>()
function paper(text:string,color:string){
 let p=papers.get(text)
 if(!p){
   const c=document.createElement('canvas'),g=c.getContext('2d')!,font='92px Jua, sans-serif'
   g.font=font
   c.width=Math.ceil(g.measureText(text).width)+56;c.height=136
   g.font=font;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
   g.lineWidth=22;g.strokeStyle='#3a2350';g.strokeText(text,c.width/2,72)
   g.fillStyle=color;g.fillText(text,c.width/2,72)
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
   papers.set(text,p={map,wide:c.width/c.height})
 }
 return p
}
/** Thrown snow. Each visitor's browser decides whether that visitor was hit. */
export function createSnow(scene:T.Scene,net:VillageLink,act:(id:number)=>void,residents:()=>Target[],flags:{labels:boolean;reduced:boolean}){
 const me=net.position
 const group=new T.Group();scene.add(group)
 const ballGeo=new T.SphereGeometry(.2,12,9),bitGeo=new T.IcosahedronGeometry(.075,0)
 const white=new T.MeshLambertMaterial({color:0xf6f9ff})
 const balls=new Map<string,Ball>(),flinch=new Map<string,number>()
 let seq=0,ready=0,release=0,safeUntil=0,jolt=0,streak=0,view=()=>0
 const bits=new T.InstancedMesh(bitGeo,white,flakes)
 bits.frustumCulled=false;group.add(bits)
 const state=Array.from({length:flakes},()=>({x:0,y:-9,z:0,vx:0,vy:0,vz:0,life:0,size:1,pull:8}))
 const shouts=new Set<Shout>()
 let cursor=0
 const matrix=new T.Matrix4()
 function burst(x:number,y:number,z:number){
   play('splat',loudness(distance(me,{x,z})))
   spray(x,y,z,14,1)
 }
 function spray(x:number,y:number,z:number,count:number,power:number){
   for(let i=0;i<count;i++){
     const a=Math.random()*Math.PI*2,v=(1+Math.random()*2.2)*power
     state[cursor++%flakes]={x,y,z,vx:Math.cos(a)*v,vy:(1+Math.random()*2.2)*power,vz:Math.sin(a)*v,life:.7,size:.7+Math.random()*power,pull:8}
   }
 }
 /** Snow in someone's face: a big splash, a comic word and a silly noise. */
 function smack(x:number,y:number,z:number,mine=false){
   const d=distance(me,{x,z})
   play('bonk',loudness(d));spray(x,y,z,34,1.5)
   if(d>18||!flags.labels)return
   const text=mine?'명중!':words[Math.floor(Math.random()*words.length)],{map,wide}=paper(text,mine?'#ffd34d':'#ffffff')
   const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false}))
   sprite.position.set(x,y+1.7,z);sprite.scale.setScalar(.01);sprite.renderOrder=9;group.add(sprite)
   shouts.add({sprite,wide,y:y+1.7,tilt:(Math.random()-.5)*.5,age:0})
 }
 function hush(s:Shout){group.remove(s.sprite);s.sprite.material.dispose();shouts.delete(s)}
 function launch(e:Throw,mine:boolean){
   if(balls.has(e.id))return
   const mesh=new T.Mesh(ballGeo,white);group.add(mesh)
   balls.set(e.id,{e,mesh,prev:ballAt(e,0),mine,trail:0});play('throw',loudness(distance(me,e)))
 }
 function drop(id:string){const b=balls.get(id);if(b){group.remove(b.mesh);balls.delete(id)}}
 const aim=()=>aimAt(me,view()+Math.PI,[...net.players,...residents()])
 net.onSnow=(throws:Throw[],hits:Hit[])=>{
   for(const e of throws)if(e.from!==net.id&&!net.blocked.has(e.from))launch(e,false)
   for(const h of hits){
     drop(h.id)
     // The struck visitor has already seen their own burst.
     if(h.to!==net.id)smack(h.x,1.2,h.z,h.by===net.id)
     if(h.by===net.id)chime(true,streak++)
   }
 }
 return {
   toss(yaw:()=>number){
     const now=performance.now()
     if(now<ready)return false
     ready=now+cooldown;release=now+releaseAt*1000;view=yaw
     me.a=aim();act(throwing)
     return true
   },
   /** How hard the view should shake just after this visitor is struck, 1 to 0. */
   shake:()=>flags.reduced?0:Math.max(0,1-(performance.now()-jolt)/380)*Number(jolt>0),
   struck:(id:string)=>(flinch.get(id)??0)>performance.now(),
   update(dt:number){
     const now=net.now(),stamp=performance.now()
     if(release&&stamp>=release){
       release=0
       // Being hit during the wind-up knocks the snow out of the hand.
       if(me.act===throwing){
         const n=++seq,a=me.a=aim()
         net.toss(n,a)
         launch({id:net.id+':'+n,from:net.id,x:me.x,z:me.z,a,at:now},true)
       }
     }
     for(const [id,b] of balls){
       const t=(now-b.e.at)/1000
       if(t>flight+.6){drop(id);continue}
       const p=ballAt(b.e,Math.min(flight,Math.max(0,t)))
       b.mesh.position.set(p.x,p.y,p.z)
       // Stretch along the flight and leave a powdery tail.
       const v=2.6-9*Math.min(flight,Math.max(0,t))
       b.mesh.rotation.set(-Math.atan2(v,13),b.e.a,0,'YXZ');b.mesh.scale.set(.92,.92,1.45)
       b.trail+=Math.hypot(p.x-b.prev.x,p.z-b.prev.z)
       for(;b.trail>trailGap;b.trail-=trailGap)
         state[cursor++%flakes]={x:p.x,y:p.y+(Math.random()-.5)*.16,z:p.z,vx:(Math.random()-.5)*.5,vy:.2,vz:(Math.random()-.5)*.5,life:.42,size:.9,pull:1.2}
       if(b.mine){
         const r=residents().find(r=>touches(b.prev,p,r))
         if(r){flinch.set(r.id,stamp+1500);smack(r.x,1.2,r.z,true);chime(true,streak++);drop(id);continue}
       }else if(stamp>safeUntil&&distance(me,b.e)<14&&touches(b.prev,p,me)){
         // Long enough to get up again before the next one.
         safeUntil=stamp+1900;jolt=stamp
         net.hit(id);act(struck);smack(me.x,1.3+me.h,me.z)
         drop(id);continue
       }
       b.prev=p
       if(t>=flight){if(b.mine)streak=0;burst(p.x,.1,p.z);drop(id)}
     }
     state.forEach((f,i)=>{
       if(f.life>0){f.life-=dt;f.vy-=f.pull*dt;f.x+=f.vx*dt;f.y=Math.max(.04,f.y+f.vy*dt);f.z+=f.vz*dt}
       const s=Math.max(0,Math.min(1,f.life*2.5))*f.size
       bits.setMatrixAt(i,matrix.makeScale(s,s,s).setPosition(f.x,f.y,f.z))
     })
     bits.instanceMatrix.needsUpdate=true
     for(const s of shouts){
       s.age+=dt
       if(s.age>1||!flags.labels){hush(s);continue}
       // Pops in too big, settles, drifts up and fades.
       const k=Math.min(1,s.age/.16),size=.8*(flags.reduced?1:k*(1+.55*Math.sin(k*Math.PI)))
       s.sprite.scale.set(size*s.wide,size,1);s.sprite.position.y=s.y+.4*s.age
       s.sprite.material.rotation=s.tilt;s.sprite.material.opacity=Math.min(1,(1-s.age)*3.5)
     }
   },
   dispose(){
     net.onSnow=undefined;shouts.forEach(hush);scene.remove(group)
     ballGeo.dispose();bitGeo.dispose();white.dispose();bits.dispose()
   }
 }
}
