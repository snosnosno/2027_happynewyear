import {distance,type Position} from './model.js'
// The guest book behind the square. The server and the village share these rules.
export type Note={id:string;name:string;text:string;color:number;at:number}
export const papers=['#fff0b8','#ffd3d8','#cfeedd','#d3e2ff']
export const noteLength=80,notesShown=100,hideAfter=3
export const cleanText=(s:string)=>Array.from(s.trim().replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,' ')).slice(0,noteLength).join('')
export const hasLink=(s:string)=>/https?:|www\.|discord\.gg|카톡방/iu.test(s)
export const validPaper=(n:unknown):n is number=>Number.isInteger(n)&&(n as number)>=0&&(n as number)<papers.length
// On the snow beside the south street, turned towards the clock and the tree.
export const board={x:-4.9,z:14.9,a:2.52,width:3.8}
/** Where a reader stands. */
export const desk={x:board.x+1.7*Math.sin(board.a),z:board.z+1.7*Math.cos(board.a)}
export const nearBoard=(p:Pick<Position,'x'|'z'>)=>distance(p,desk)<=3
export function ago(at:number,now:number){
 const m=Math.floor(Math.max(0,now-at)/60000)
 return m<1?'방금':m<60?m+'분 전':m<1440?Math.floor(m/60)+'시간 전':Math.floor(m/1440)+'일 전'
}
