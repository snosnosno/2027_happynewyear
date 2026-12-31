import * as T from 'three'
import type {VillageLink} from '../link'
import {distance,struck,throwing} from '../model'
import {chime,play} from '../fx'
import {loudness} from '../sound/ears'
import {aimAt,ballAt,cooldown,flight,releaseAt,touches,type Throw,type Hit} from './rules'
type Target={id:string;x:number;z:number}
type Ball={e:Throw;mesh:T.Mesh;prev:{x:number;y:number;z:number};mine:boolean}
const flakes=120
/** Thrown snow. Each visitor's browser decides whether that visitor was hit. */
export function createSnow(scene:T.Scene,net:VillageLink,act:(id:number)=>void,residents:()=>Target[]){
 const me=net.position
 const group=new T.Group();scene.add(group)
 const ballGeo=new T.SphereGeometry(.15,10,7),bitGeo=new T.IcosahedronGeometry(.075,0)
 const white=new T.MeshLambertMaterial({color:0xf6f9ff})
 const balls=new Map<string,Ball>(),flinch=new Map<string,number>()
 let seq=0,ready=0,release=0,safeUntil=0,view=()=>0
 const bits=new T.InstancedMesh(bitGeo,white,flakes)
 bits.frustumCulled=false;group.add(bits)
 const state=Array.from({length:flakes},()=>({x:0,y:-9,z:0,vx:0,vy:0,vz:0,life:0}))
 let cursor=0
 const matrix=new T.Matrix4()
 function burst(x:number,y:number,z:number){
   play('splat',loudness(distance(me,{x,z})))
   for(let i=0;i<14;i++){
     const a=Math.random()*Math.PI*2,v=1+Math.random()*2.2
     state[cursor++%flakes]={x,y,z,vx:Math.cos(a)*v,vy:1+Math.random()*2.2,vz:Math.sin(a)*v,life:.7}
   }
 }
 function launch(e:Throw,mine:boolean){
   if(balls.has(e.id))return
   const mesh=new T.Mesh(ballGeo,white);group.add(mesh)
   balls.set(e.id,{e,mesh,prev:ballAt(e,0),mine});play('throw',loudness(distance(me,e)))
 }
 function drop(id:string){const b=balls.get(id);if(b){group.remove(b.mesh);balls.delete(id)}}
 const aim=()=>aimAt(me,view()+Math.PI,[...net.players,...residents()])
 net.onSnow=(throws:Throw[],hits:Hit[])=>{
   for(const e of throws)if(e.from!==net.id&&!net.blocked.has(e.from))launch(e,false)
   for(const h of hits){
     drop(h.id)
     // The struck visitor has already seen their own burst.
     if(h.to!==net.id)burst(h.x,1.2,h.z)
     if(h.by===net.id)chime(true)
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
       if(b.mine){
         const r=residents().find(r=>touches(b.prev,p,r))
         if(r){flinch.set(r.id,stamp+800);burst(r.x,1.2,r.z);chime(true);drop(id);continue}
       }else if(stamp>safeUntil&&distance(me,b.e)<14&&touches(b.prev,p,me)){
         safeUntil=stamp+1200
         net.hit(id);act(struck);burst(me.x,1.3+me.h,me.z);chime(false)
         drop(id);continue
       }
       b.prev=p
       if(t>=flight){burst(p.x,.1,p.z);drop(id)}
     }
     state.forEach((f,i)=>{
       if(f.life>0){f.life-=dt;f.vy-=8*dt;f.x+=f.vx*dt;f.y=Math.max(.04,f.y+f.vy*dt);f.z+=f.vz*dt}
       const s=Math.max(0,Math.min(1,f.life*2.5))
       bits.setMatrixAt(i,matrix.makeScale(s,s,s).setPosition(f.x,f.y,f.z))
     })
     bits.instanceMatrix.needsUpdate=true
   },
   dispose(){
     net.onSnow=undefined;scene.remove(group)
     ballGeo.dispose();bitGeo.dispose();white.dispose();bits.dispose()
   }
 }
}
