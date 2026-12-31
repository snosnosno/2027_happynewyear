import {places,distance,type Position} from '../model'
// Spots follow the named place, so moving a place on the map moves its game too.
export type GameId='buns'|'snow'
export type Spot={id:GameId;name:string;place:string;dx:number;dz:number;near:number}
const list:Spot[]=[
 {id:'buns',name:'붕어빵 굽기',place:'겨울 장터',dx:0,dz:0,near:6},
 {id:'snow',name:'눈싸움',place:'양떼 들판',dx:0,dz:0,near:10}
]
export const spots=list.map(s=>{
 const home=places.find(p=>p.name===s.place)??places[0]
 return {...s,x:home.x+s.dx,z:home.z+s.dz}
})
export const arena=spots.find(s=>s.id==='snow')!
export const arenaRadius=12
export const inArena=(p:Pick<Position,'x'|'z'>)=>distance(p,arena)<=arenaRadius
export const nearSpot=(p:Pick<Position,'x'|'z'>)=>spots.find(s=>distance(p,s)<=s.near)
