import { actions,validAction,type Position } from './model'

export const actionKey=(code:string)=>code==='KeyE'?1:/^Digit[1-6]$/.test(code)?Number(code[5]):0

// Both the 3D village and the 2D map drive the visitor's own action with this.
export function performer(me:Position){
 let end=0
 const set=(id:number)=>{me.act=id;me.wave=id===1}
 return {
   start(id:number){
     if(!validAction(id))return
     const length=actions[id].length
     if(!length&&me.act===id){set(0);return}
     set(id);end=length?performance.now()+length:Infinity
   },
   stop(){set(0)},
   // Waving and clapping work on the move, the other poses end with a step or jump.
   update(stamp:number,moving:boolean){
     if(me.act&&(stamp>=end||(moving&&!actions[me.act].length)))set(0)
   }
 }
}
