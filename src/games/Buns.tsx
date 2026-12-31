import type {Playing} from './Minigames'
import {useEffect,useRef,useState} from 'react'
import {chime,play} from '../fx'
import {bakeTime,bunFactor,feverAfter,feverTime,pour,stageOf,type Bun,type Stage} from './rules'
const stageName:Record<Stage,string>={empty:'빈 틀',raw:'굽는 중',gold:'노릇노릇, 꺼내세요',burnt:'탔어요',gone:'빈 틀'}
export function Fish(){
 return <svg viewBox="0 0 100 70" aria-hidden="true">
  <path className="body" d="M8 36C16 12 48 6 68 26L92 10Q88 35 92 60L68 45C48 65 16 60 8 36Z"/>
  <path className="line" d="M34 18Q42 36 34 54M48 26q6 5 0 10M48 40q6 5 0 10M60 30q5 5 0 10M76 28l8-6M76 36h9M76 43l8 6"/>
  <circle cx="23" cy="31" r="3.6"/>
 </svg>
}
export function Bake({done,progress}:Playing){
 const [stages,setStages]=useState<{s:Stage;royal:boolean}[]>(()=>Array.from({length:6},()=>({s:'empty',royal:false})))
 const [hud,setHud]=useState({score:0,combo:0,gauge:0,fever:false})
 const [flash,setFlash]=useState<Record<number,{text:string;n:number;good:boolean}>>({})
 const buns=useRef<Bun[]>([]),began=useRef(0),bar=useRef<HTMLElement>(null),n=useRef(0)
 const [hurry,setHurry]=useState(false)
 useEffect(()=>progress(hud.score),[hud.score])
 const run=useRef({score:0,combo:0,gauge:0,feverEnd:0}).current
 const report=(t:number)=>setHud({score:run.score,combo:run.combo,gauge:run.gauge,fever:run.feverEnd>t})
 useEffect(()=>{
   began.current=performance.now()
   buns.current=Array.from({length:6},()=>pour(0,Math.random));play('sizzle')
   let frame=0,key='',late=5
   const tick=()=>{
     const t=(performance.now()-began.current)/1000
     if(t>=bakeTime){done(run.score);return}
     if(bakeTime-t<=late){late--;setHurry(true);play('tick')}
     if(run.feverEnd&&t>=run.feverEnd){
       run.feverEnd=0;report(t)
       // Fever buns left on the griddle go too, so the calm starts evenly.
       buns.current=buns.current.map(()=>pour(t,Math.random))
     }
     buns.current.forEach((b,i)=>{if(stageOf(b,t)==='gone')buns.current[i]=pour(t,Math.random,run.feverEnd>t)})
     const next=buns.current.map(b=>({s:stageOf(b,t),royal:b.royal}))
     const now=next.map(b=>b.s+b.royal).join()
     if(now!==key){key=now;setStages(next)}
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
   const t=(performance.now()-began.current)/1000,b=buns.current[i],stage=stageOf(b,t)
   if(t>=bakeTime||stage==='empty'||stage==='gone')return
   const good=stage==='gold',fever=run.feverEnd>t
   let text=stage==='raw'?'덜 익었어요':'탔어요'
   if(good){
     run.combo++
     const points=(b.royal?5:1)*bunFactor(run.combo)
     run.score+=points;text='+'+points
     if(!fever&&++run.gauge>=feverAfter){
       run.gauge=0;run.feverEnd=t+feverTime
       buns.current=buns.current.map(()=>pour(t,Math.random,true))
       chime(true,8)
     }
   }else if(fever){
     // A hasty tap during fever costs nothing: the bun is simply not ready yet.
     return
   }else run.combo=0
   chime(good,b.royal?8:run.combo%9)
   play('sizzle')
   const id=++n.current
   setFlash(f=>({...f,[i]:{text,n:id,good}}));report(t)
   // Taken away by time, not by the fade: with reduced motion there is no fade to end it.
   window.setTimeout(()=>setFlash(f=>{if(f[i]?.n!==id)return f;const {[i]:_,...rest}=f;return rest}),800)
   if(!(good&&run.feverEnd===t+feverTime))buns.current[i]=pour(t,Math.random,run.feverEnd>t)
 }
 return <>
  <div className="game-score"><span><b>{hud.score}</b>점{hud.combo>1&&<em key={hud.combo}>{hud.combo}개 연속 ×{bunFactor(hud.combo)}</em>}</span>{hurry&&<strong className="hurry">마지막 5초!</strong>}<div className={'game-time'+(hurry?' late':'')}><i ref={bar}/></div>
   <div className={'game-gauge'+(hud.fever?' on':'')}><i style={{transform:'scaleX('+(hud.fever?1:hud.gauge/feverAfter)+')'}}/><span>{hud.fever?'피버! 마구 꺼내세요!':'피버까지 '+(feverAfter-hud.gauge)+'개'}</span></div></div>
  <div className={'griddle'+(hud.fever?' fever':'')}>{stages.map(({s,royal},i)=><button key={i} className={'mold '+s+(royal?' royal':'')} aria-label={(i+1)+'번 틀, '+(royal?'황금 붕어빵, ':'')+stageName[s]}
    onPointerDown={e=>{e.preventDefault();take(i)}} onClick={e=>{if(e.detail===0)take(i)}}>
    <Fish/><kbd>{i+1}</kbd>{royal&&(s==='raw'||s==='gold')&&<u aria-hidden="true">★</u>}{flash[i]?.good&&<span key={'fly'+flash[i].n} className="fly" aria-hidden="true"><Fish/></span>}{flash[i]&&<em key={flash[i].n} className={flash[i].good?'':'miss'}>{flash[i].text}</em>}
  </button>)}</div>
 </>
}
