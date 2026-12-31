import {places,distance,type Position} from '../model'
// Spots follow the named place, so moving a place on the map moves its game too.
export type GameId='buns'|'clock'|'curling'|'sled'|'hop'
export type Spot={id:GameId;name:string;place:string;dx:number;dz:number;near:number}
const list:Spot[]=[
 {id:'buns',name:'붕어빵 굽기',place:'겨울 장터',dx:0,dz:0,near:6},
 // Beside the arrival point, so the button does not greet everyone who enters.
 {id:'clock',name:'열두시 맞히기',place:'시계탑 광장',dx:5,dz:-3,near:4.3},
 {id:'curling',name:'얼음 컬링',place:'별빛 빙판',dx:0,dz:0,near:6},
 {id:'sled',name:'눈썰매 타기',place:'소원 언덕',dx:0,dz:0,near:6},
 {id:'hop',name:'양떼 대질주',place:'양떼 들판',dx:0,dz:0,near:6}
]
export const spots=list.map(s=>{
 const home=places.find(p=>p.name===s.place)??places[0]
 return {...s,x:home.x+s.dx,z:home.z+s.dz}
})
export const nearSpot=(p:Pick<Position,'x'|'z'>)=>spots.find(s=>distance(p,s)<=s.near)
