import {useEffect,useRef,useState} from 'react'
import {chime} from '../fx'
import type {Ranking} from './ranking'
/** A record on the village board to chase during a run, lowest first. */
export type Rival={name:string;score:number;place?:number}
export function rivalsOf(list:Ranking|undefined,own:number):Rival[]{
 const others:Rival[]=(list?.top??[]).map(([name,score],i)=>({name,score,place:i+1})).filter(r=>r.place!==list?.me?.[0])
 return [...others,...(own?[{name:'내 최고 기록',score:own}]:[])].sort((a,b)=>a.score-b.score)
}
// An equal score stays behind the older record, so passing takes one more.
export const passedBy=(rivals:Rival[],n:number)=>rivals.filter(r=>n>r.score).length
export default function Chase({rivals,score,unit}:{rivals:Rival[];score:number;unit:string}){
 const passed=passedBy(rivals,score),before=useRef(0),timer=useRef(0)
 const [cheer,setCheer]=useState('')
 useEffect(()=>{
   if(passed>before.current){
     const r=rivals[passed-1]
     chime(true,8);setCheer(r.place?r.name+' 추월!':'내 최고 기록을 넘었어요!')
     clearTimeout(timer.current);timer.current=window.setTimeout(()=>setCheer(''),1700)
   }
   before.current=passed
 },[passed])
 useEffect(()=>()=>clearTimeout(timer.current),[])
 const next=rivals[passed]
 if(!rivals.length)return null
 return <p className={'chase'+(cheer?' passed':'')} role="status">{cheer?<b key={cheer}>{cheer}</b>
  :next?<>{next.place&&<i>{next.place}위</i>}<bdi>{next.name}</bdi><span>까지 {next.score+1-score}{unit}</span></>
  :<b>마을 최고 기록을 넘고 있어요!</b>}</p>
}
