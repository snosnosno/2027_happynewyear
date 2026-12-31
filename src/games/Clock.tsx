import {useEffect,useRef,useState} from 'react'
import {chime,play} from '../fx'
import {clockRounds,clockScore,handAt,offHour} from './rules'
import type {Playing} from './Minigames'
import {useKeys} from './stage'
export default function Clock({done,progress}:Playing){
 const [rounds]=useState(()=>clockRounds(Math.random))
 const [round,setRound]=useState(0),[total,setTotal]=useState(0),[streak,setStreak]=useState(0)
 const [said,say]=useState<{text:string;mood:'great'|'good'|'bad'}|null>(null)
 const hand=useRef<SVGGElement>(null),turn=useRef(0),running=useRef(false),timer=useRef(0),sum=useRef(0),row=useRef(0)
 const now=rounds[round]
 useEffect(()=>progress(total),[total])
 useEffect(()=>{
   // Start well away from the called hour, so there is time to read it.
   const goal=(now.back?1-now.hour/12:now.hour/12)%1,from=goal-(.55+Math.random()*.3),began=performance.now()
   running.current=true
   let frame=0,passed=0
   const tick=()=>{
     if(!running.current)return
     const t=(performance.now()-began)/1000
     turn.current=handAt(now,from,t)
     // One tick for every two minutes the hand sweeps over.
     const mark=Math.floor(turn.current*30)
     if(mark!==passed){passed=mark;play('tick',.7)}
     hand.current?.setAttribute('transform','rotate('+turn.current*360+' 100 100)')
     // In the fog the hand fades out shortly before the called hour.
     const ahead=(((now.hour/12-turn.current)%1)+1)%1
     hand.current?.setAttribute('opacity',now.fog&&(ahead<.3||ahead>.95)?'.05':'1')
     frame=requestAnimationFrame(tick)
   }
   tick()
   return ()=>cancelAnimationFrame(frame)
 },[round])
 useEffect(()=>()=>clearTimeout(timer.current),[])
 const stop=()=>{
   if(!running.current)return
   running.current=false
   hand.current?.setAttribute('opacity','1')
   // Score exactly what is drawn, so the result matches what the player sees.
   const base=clockScore(offHour(turn.current,now.hour)),good=base>=60
   row.current=good?row.current+1:0
   const extra=good?Math.min(5,row.current-1)*10:0,points=(base+extra)*(now.double?2:1)
   sum.current+=points;setTotal(sum.current);setStreak(row.current)
   chime(good,base===100?row.current+1:row.current-1)
   try{if(!good)navigator.vibrate?.(40)}catch{}
   say({text:(base===100?'정확해요! ':good?'좋아요! ':points?'아깝다! ':'놓쳤어요, ')+(points?'+'+points:'0점')+(extra?' (연속 보너스 포함)':''),mood:base===100?'great':good?'good':'bad'})
   timer.current=window.setTimeout(()=>{
     if(round+1>=rounds.length)done(sum.current)
     else{say(null);setRound(round+1)}
   },1050)
 }
 useKeys((code,repeat)=>{if(code==='Space'||code==='Enter'){if(!repeat)stop();return true}})
 const goal=now.hour*30
 return <>
  <div className="game-score"><span>{round+1} / {rounds.length} · <b>{total}</b>점{streak>1&&<em>{streak}번 연속!</em>}</span></div>
  <p className="clock-call" key={round}><strong>{now.hour}시</strong>에 멈추세요<small>{now.call}</small></p>
  <button className={'clock-face '+(said?.mood??'')+(now.double?' finale':'')} aria-label={now.hour+'시에 시곗바늘 멈추기'} onPointerDown={e=>{e.preventDefault();stop()}} onClick={e=>{if(e.detail===0)stop()}}>
   <svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="96" fill={now.double?'#b3202f':'#713847'}/><circle cx="100" cy="100" r="86" fill={now.fog?'#d9dfec':'#ffe9ae'}/>
    <path d="M100 100L88.3 16.8A84 84 0 0 1 111.7 16.8Z" fill="#d7314040" transform={'rotate('+goal+' 100 100)'}/>
    {Array.from({length:12},(_,i)=>{const on=i===now.hour%12,a=i*Math.PI/6;return <g key={i}>
      <rect x="98.5" y="16" width="3" height="7" rx="1.5" fill="#8d4928" transform={'rotate('+i*30+' 100 100)'}/>
      <text x={100+Math.sin(a)*66} y={101-Math.cos(a)*66} textAnchor="middle" dominantBaseline="middle" fontSize={on?25:15} fontFamily="Fredoka" fontWeight="600" fill={on?'#d73140':'#8d4928'}>{i||12}</text></g>})}
    <g ref={hand}><path d="M96 108L98 22L100 17L102 22L104 108Z" fill="#212d48"/></g><circle cx="100" cy="100" r="8" fill="#d73140"/>
   </svg>
   {said?.mood==='great'&&<div className="sparks" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{rotate:i*22.5+'deg'}}/>)}</div>}
   <span role="status">{said?.text??'눌러서 멈추기'}</span>
  </button>
 </>
}
