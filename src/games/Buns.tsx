import {useEffect,useRef,useState} from 'react'
import {chime} from '../fx'
import {bakeTime,pour,stageOf,type Bun,type Stage} from './rules'
const stageName:Record<Stage,string>={empty:'빈 틀',raw:'굽는 중',gold:'노릇노릇, 꺼내세요',burnt:'탔어요',gone:'빈 틀'}
export function Fish(){
 return <svg viewBox="0 0 100 70" aria-hidden="true">
  <path className="body" d="M8 36C16 12 48 6 68 26L92 10Q88 35 92 60L68 45C48 65 16 60 8 36Z"/>
  <path className="line" d="M34 18Q42 36 34 54M48 26q6 5 0 10M48 40q6 5 0 10M60 30q5 5 0 10M76 28l8-6M76 36h9M76 43l8 6"/>
  <circle cx="23" cy="31" r="3.6"/>
 </svg>
}
export function Bake({done}:{done:(n:number)=>void}){
 const [stages,setStages]=useState<Stage[]>(Array(6).fill('empty'))
 const [count,setCount]=useState(0)
 const [flash,setFlash]=useState<{i:number;text:string;n:number}|null>(null)
 const buns=useRef<Bun[]>([]),began=useRef(0),total=useRef(0),bar=useRef<HTMLElement>(null)
 useEffect(()=>{
   began.current=performance.now()
   buns.current=Array.from({length:6},()=>pour(0,Math.random))
   let frame=0,key=''
   const tick=()=>{
     const t=(performance.now()-began.current)/1000
     if(t>=bakeTime){done(total.current);return}
     buns.current.forEach((b,i)=>{if(stageOf(b,t)==='gone')buns.current[i]=pour(t,Math.random)})
     const next=buns.current.map(b=>stageOf(b,t))
     if(next.join()!==key){key=next.join();setStages(next)}
     if(bar.current)bar.current.style.transform='scaleX('+(1-t/bakeTime)+')'
     frame=requestAnimationFrame(tick)
   }
   frame=requestAnimationFrame(tick)
   const keys=(e:KeyboardEvent)=>{
     const n=/^(?:Digit|Numpad)([1-6])$/.exec(e.code)
     if(n&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();take(Number(n[1])-1)}
   }
   window.addEventListener('keydown',keys)
   return ()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',keys)}
 },[])
 function take(i:number){
   const t=(performance.now()-began.current)/1000,stage=stageOf(buns.current[i],t)
   if(t>=bakeTime||stage==='empty'||stage==='gone')return
   const good=stage==='gold'
   if(good)setCount(++total.current)
   chime(good)
   setFlash(f=>({i,text:good?'+1':stage==='raw'?'덜 익었어요':'탔어요',n:(f?.n??0)+1}))
   buns.current[i]=pour(t,Math.random)
 }
 return <>
  <div className="game-score"><span>구운 붕어빵 <b>{count}</b>개</span><div className="game-time"><i ref={bar}/></div></div>
  <div className="griddle">{stages.map((s,i)=><button key={i} className={'mold '+s} aria-label={(i+1)+'번 틀, '+stageName[s]}
    onPointerDown={e=>{e.preventDefault();take(i)}} onClick={e=>{if(e.detail===0)take(i)}}>
    <Fish/><kbd>{i+1}</kbd>{flash?.i===i&&<em key={flash.n}>{flash.text}</em>}
  </button>)}</div>
 </>
}
