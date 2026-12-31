import {useEffect,useRef,useState} from 'react'
import {chime} from '../fx'
import {clockScore,offTwelve,spins} from './rules'
import {useKeys} from './stage'
export default function Clock({done}:{done:(n:number)=>void}){
 const [round,setRound]=useState(0),[total,setTotal]=useState(0)
 const [said,say]=useState<{text:string;good:boolean}|null>(null)
 const hand=useRef<SVGGElement>(null),turn=useRef(0),running=useRef(true),timer=useRef(0),sum=useRef(0)
 useEffect(()=>{
   const from=.2+Math.random()*.6,began=performance.now()
   running.current=true
   let frame=0
   const tick=()=>{
     if(!running.current)return
     turn.current=from+(performance.now()-began)/1000/spins[round]
     hand.current?.setAttribute('transform','rotate('+turn.current*360+' 100 100)')
     frame=requestAnimationFrame(tick)
   }
   tick()
   return ()=>cancelAnimationFrame(frame)
 },[round])
 useEffect(()=>()=>clearTimeout(timer.current),[])
 const stop=()=>{
   if(!running.current)return
   running.current=false
   // Score exactly what is drawn, so the result matches what the player sees.
   const off=offTwelve(turn.current),points=clockScore(off)
   sum.current+=points;setTotal(sum.current);chime(points>=70)
   say({text:points===100?'딱 열두시! +100':points?'+'+points:'아쉬워요, 0점',good:points>=70})
   timer.current=window.setTimeout(()=>{
     if(round+1>=spins.length)done(sum.current)
     else{say(null);setRound(round+1)}
   },1100)
 }
 useKeys((code,repeat)=>{if(code==='Space'||code==='Enter'){if(!repeat)stop();return true}})
 return <>
  <div className="game-score"><span>{round+1}번째 / {spins.length}번 · <b>{total}</b>점</span></div>
  <button className="clock-face" aria-label="시곗바늘 멈추기" onPointerDown={e=>{e.preventDefault();stop()}} onClick={e=>{if(e.detail===0)stop()}}>
   <svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="96" fill="#713847"/><circle cx="100" cy="100" r="86" fill="#ffe9ae"/>
    <path d="M100 100L93.4 16A84 84 0 0 1 106.6 16Z" fill="#d7314033"/>
    {Array.from({length:12},(_,i)=><rect key={i} x={i?98:96} y="18" width={i?4:8} height={i%3?9:16} rx="2" fill={i?'#8d4928':'#d73140'} transform={'rotate('+i*30+' 100 100)'}/>)}
    <text x="100" y="56" textAnchor="middle" fontSize="23" fontFamily="Fredoka" fontWeight="600" fill="#d73140">12</text>
    <g ref={hand}><path d="M96 108L98 22L100 17L102 22L104 108Z" fill="#212d48"/></g><circle cx="100" cy="100" r="8" fill="#d73140"/>
   </svg>
   <span className={said?.good?'good':''} role="status">{said?.text??'눌러서 멈추기'}</span>
  </button>
 </>
}
