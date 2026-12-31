import type {Position} from './model'
type Point=Pick<Position,'x'|'z'>
// The map pictures are parallel projections of the real village (scripts/map.ts),
// so one straight formula puts a pin exactly where a visitor stands.
export type View={file:string;width:number;height:number;tilt:number;lift:number}
export const wide:View={file:'map.webp',width:84,height:47.25,tilt:.62,lift:2.6}
export const tall:View={file:'map-tall.webp',width:79,height:67.5,tilt:1,lift:1.6}
export const pin=(v:View,p:Point)=>({x:.5+p.x/v.width,y:.5+(p.z*Math.sin(v.tilt)+v.lift)/v.height})
export const unpin=(v:View,x:number,y:number)=>({x:(x-.5)*v.width,z:((y-.5)*v.height-v.lift)/Math.sin(v.tilt)})
