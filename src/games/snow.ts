import * as T from 'three'
import type {VillageLink} from '../link'
import {distance} from '../model'
import {chime} from '../fx'
import {arena,inArena} from './spots'
import {aimAt,ballAt,cooldown,flight,touches,type Throw,type Hit} from './rules'
export type Tally={score:number;people:number;taken:number}
export type Snow=ReturnType<typeof createSnow>
type Ball={e:Throw;mesh:T.Mesh;prev:{x:number;y:number;z:number};mine:boolean}
const flakes=120
export function createSnow(scene:T.Scene,net:VillageLink,blocked:(x:number,z:number)=>boolean){
 const me=net.position
 const group=new T.Group();scene.add(group)
 const ballGeo=new T.SphereGeometry(.17,10,7),bodyGeo=new T.SphereGeometry(.5,14,10),coneGeo=new T.ConeGeometry(.5,1,8)
 const white=new T.MeshLambertMaterial({color:0xf6f9ff}),dark=new T.MeshLambertMaterial({color:0x2b2f4a})
 const red=new T.MeshLambertMaterial({color:0xd73140}),orange=new T.MeshLambertMaterial({color:0xf08a2c})
 const balls=new Map<string,Ball>()
 let listener:((t:Tally,note?:string)=>void)|null=null
 let tally:Tally={score:0,people:0,taken:0},seq=0,ready=0,safeUntil=0
 // Practice targets, so the game works even when nobody else is in the field.
 const men=[[-4,-3.4],[3.6,-2.6],[-2.6,4.4],[4.1,3.7]].map(([dx,dz])=>{
   let x=arena.x+dx,z=arena.z+dz
   for(let i=0;i<40&&blocked(x,z);i++){x+=(arena.x-x)*.12+Math.cos(i)*.2;z+=(arena.z-z)*.12+Math.sin(i)*.2}
   const root=new T.Group();root.position.set(x,0,z);root.rotation.y=Math.atan2(arena.x-x,arena.z-z)
   const add=(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,w:number,h=w,d=w)=>{
     const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);root.add(m);return m
   }
   add(bodyGeo,white,0,.44,0,1.06,.96,1.06);add(bodyGeo,white,0,1.12,0,.74)
   for(const s of [-1,1])add(bodyGeo,dark,s*.13,1.2,.34,.075)
   for(const y of [.42,.62])add(bodyGeo,dark,0,y,.5,.08)
   add(coneGeo,orange,0,1.1,.47,.1,.28,.1).rotation.x=Math.PI/2
   add(bodyGeo,red,0,.84,0,.72,.17,.72);add(coneGeo,red,0,1.62,0,.56,.58,.56);add(bodyGeo,white,0,1.92,0,.17)
   group.add(root)
   return {root,x,z,down:0}
 })
 const bits=new T.InstancedMesh(new T.IcosahedronGeometry(.075,0),white,flakes)
 bits.frustumCulled=false;group.add(bits)
 const state=Array.from({length:flakes},()=>({x:0,y:-9,z:0,vx:0,vy:0,vz:0,life:0}))
 let cursor=0
 const matrix=new T.Matrix4()
 function burst(x:number,y:number,z:number){
   for(let i=0;i<14;i++){
     const a=Math.random()*Math.PI*2,v=1+Math.random()*2.2
     state[cursor++%flakes]={x,y,z,vx:Math.cos(a)*v,vy:1+Math.random()*2.2,vz:Math.sin(a)*v,life:.7}
   }
 }
 function launch(e:Throw,mine:boolean){
   if(balls.has(e.id))return
   const mesh=new T.Mesh(ballGeo,white);group.add(mesh)
   balls.set(e.id,{e,mesh,prev:ballAt(e,0),mine})
 }
 function drop(id:string){const b=balls.get(id);if(b){group.remove(b.mesh);balls.delete(id)}}
 function report(note?:string){listener?.({...tally},note)}
 net.onSnow=(throws:Throw[],hits:Hit[])=>{
   for(const e of throws)if(e.from!==net.id&&!net.blocked.has(e.from))launch(e,false)
   for(const h of hits){
     drop(h.id)
     // The struck player has already seen their own burst.
     if(h.to!==net.id)burst(h.x,1.2,h.z)
     if(h.by===net.id&&listener){tally.score+=3;tally.people++;chime(true);report(h.name+'님을 맞혔어요! +3')}
   }
 }
 return {
   start(fn:(t:Tally,note?:string)=>void){tally={score:0,people:0,taken:0};listener=fn;ready=0;report()},
   stop(){listener=null},
   toss(yaw:number){
     const now=performance.now()
     if(!listener||now<ready||!inArena(me))return false
     ready=now+cooldown
     const people=net.players.filter(inArena)
     const a=aimAt(me,yaw+Math.PI,[...people,...men.filter(m=>!m.down)])
     me.a=a
     const n=++seq
     net.toss(n,a)
     launch({id:net.id+':'+n,from:net.id,name:'',x:me.x,z:me.z,a,at:net.now()},true)
     return true
   },
   update(dt:number){
     const now=net.now(),stamp=performance.now()
     group.visible=distance(me,arena)<45
     for(const [id,b] of balls){
       const t=(now-b.e.at)/1000
       if(t>flight+.6){drop(id);continue}
       const p=ballAt(b.e,Math.min(flight,Math.max(0,t)))
       b.mesh.position.set(p.x,p.y,p.z)
       if(b.mine){
         const man=men.find(m=>!m.down&&touches(b.prev,p,m))
         if(man){man.down=3;tally.score++;burst(man.x,1.1,man.z);chime(true);report('눈사람 명중! +1');drop(id);continue}
       }else if(stamp>safeUntil&&inArena(me)&&touches(b.prev,p,me)){
         safeUntil=stamp+1200
         net.hit(id);burst(me.x,1.3+me.h,me.z);chime(false)
         if(listener){tally.taken++;report(b.e.name+'님의 눈덩이에 맞았어요!')}
         drop(id);continue
       }
       b.prev=p
       if(t>=flight){burst(p.x,.1,p.z);drop(id)}
     }
     for(const m of men){
       if(m.down)m.down=Math.max(0,m.down-dt)
       const s=m.down?Math.max(.001,m.down>2.8?(m.down-2.8)*5:m.down<.3?1-m.down/.3:.001):1
       m.root.scale.set(1,s,1);m.root.visible=s>.01
     }
     state.forEach((f,i)=>{
       if(f.life>0){f.life-=dt;f.vy-=8*dt;f.x+=f.vx*dt;f.y=Math.max(.04,f.y+f.vy*dt);f.z+=f.vz*dt}
       const s=Math.max(0,Math.min(1,f.life*2.5))
       bits.setMatrixAt(i,matrix.makeScale(s,s,s).setPosition(f.x,f.y,f.z))
     })
     bits.instanceMatrix.needsUpdate=true
   },
   dispose(){
     net.onSnow=undefined;listener=null;scene.remove(group)
     for(const g of [ballGeo,bodyGeo,coneGeo,bits.geometry])g.dispose()
     for(const m of [white,dark,red,orange])m.dispose()
     bits.dispose()
   }
 }
}
