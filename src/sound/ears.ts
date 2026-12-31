import {distance,struck,throwing,type Position} from '../model'
import type {Effect} from './effects'
type Heard={x:number;z:number;h:number;act:number;walked:number;seen:number}
export const hearing=13
/** 1 beside the listener, fading to nothing at the edge of hearing. */
export const loudness=(d:number)=>Math.max(0,1-d/hearing)**1.6
// The walking animation puts a foot down every 1.33 m at full speed.
export const stride=1.33
const byAction:Partial<Record<number,Effect>>={1:'wave',2:'sit',3:'lie',4:'dance',5:'pray',6:'clap',[throwing]:'scoop'}
const icy=(p:{x:number;z:number})=>Math.hypot(p.x+20,p.z+19)<6.5
/** Turns what visitors do into sound: footsteps, jumps and actions, quieter with distance. */
export function createEars(me:Position,play:(e:Effect,v:number)=>void){
 const known=new Map<string,Heard>()
 let round=0
 function follow(id:string,p:Position,own:boolean){
   const was=known.get(id)
   if(!was){known.set(id,{x:p.x,z:p.z,h:p.h,act:p.act,walked:0,seen:round});return}
   const moved=distance(was,p),v=own?1:loudness(distance(p,me))*.75
   if(v>0){
     if(moved>4){if(own)play('warp',.8);was.walked=0}
     else if(p.h<=0&&(was.walked+=moved)>=stride){was.walked%=stride;play(icy(p)?'skate':'step',v*(own?.8:.7))}
     if(p.h>0&&was.h<=0)play('jump',v)
     if(p.h<=0&&was.h>0)play('land',v)
     if(p.act!==was.act&&p.act!==struck){const e=byAction[p.act];if(e)play(e,v)}
   }
   was.x=p.x;was.z=p.z;was.h=p.h;was.act=p.act;was.seen=round
 }
 return (others:readonly (Position&{id:string})[])=>{
   round++
   follow('me',me,true)
   for(const p of others)if(distance(p,me)<hearing+4)follow(p.id,p,false)
   // Someone who left and returns starts silent, without a pile of missed steps.
   for(const [id,h] of known)if(h.seen!==round)known.delete(id)
 }
}
