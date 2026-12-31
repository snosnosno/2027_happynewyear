import {useEffect,useRef,useState,type RefObject} from 'react'
import {Megaphone,Play,RotateCcw,Snowflake,X} from 'lucide-react'
import type {Game} from '../game'
import type {VillageLink} from '../link'
import {chime} from '../fx'
import {nearSpot,spots,type GameId} from './spots'
import {bakeTime,cooldown,pour,stageOf,type Bun,type Stage} from './rules'
import './games.css'
const memory:Partial<Record<GameId,number>>={}
const slot=(id:GameId)=>'village27.best.'+id
function best(id:GameId){
 try{return Math.max(memory[id]??0,Number(localStorage.getItem(slot(id)))||0)}catch{return memory[id]??0}
}
function record(id:GameId,score:number){
 const old=best(id)
 if(score>old){memory[id]=score;try{localStorage.setItem(slot(id),String(score))}catch{}}
 return score>old
}
type Common={net:RefObject<VillageLink|null>;announce:(s:string)=>void}
function Result({id,score,unit,boast,again,net,announce}:Common&{id:GameId;score:number;unit:string;boast:string;again:()=>void}){
 const [fresh]=useState(()=>record(id,score))
 const [told,tell]=useState(false)
 return <div className="game-result">
  <strong>{score}<small>{unit}</small></strong>
  <p>{fresh?'새로운 최고 기록이에요!':'최고 기록 '+best(id)+unit}</p>
  <button className="cta" autoFocus onClick={again}><RotateCcw/> 다시 하기</button>
  <button className="plain" disabled={told||!score} onClick={()=>{
    if(net.current?.talk(boast,false))tell(true);else announce('연결이 돌아오면 다시 보내 주세요.')
  }}><Megaphone/> {told?'근처에 자랑했어요':'근처 대화에 자랑하기'}</button>
 </div>
}
function Dialog({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
 // The backdrop does not close a game: fast taps often land beside the button.
 return <div className="scrim"><section className="paper game" role="dialog" aria-modal="true" aria-label={title}>
  <button className="cross" onClick={close} aria-label="닫기"><X/></button><h2>{title}</h2>{children}
 </section></div>
}
const stageName:Record<Stage,string>={empty:'빈 틀',raw:'굽는 중',gold:'노릇노릇, 꺼내세요',burnt:'탔어요',gone:'빈 틀'}
function Fish(){
 return <svg viewBox="0 0 100 70" aria-hidden="true">
  <path className="body" d="M8 36C16 12 48 6 68 26L92 10Q88 35 92 60L68 45C48 65 16 60 8 36Z"/>
  <path className="line" d="M34 18Q42 36 34 54M48 26q6 5 0 10M48 40q6 5 0 10M60 30q5 5 0 10M76 28l8-6M76 36h9M76 43l8 6"/>
  <circle cx="23" cy="31" r="3.6"/>
 </svg>
}
function Bake({done}:{done:(n:number)=>void}){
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
function Buns({close,...rest}:Common&{close:()=>void}){
 const [step,setStep]=useState<'intro'|'play'|'end'>('intro'),[score,setScore]=useState(0)
 const begin=()=>setStep('play')
 return <Dialog title="붕어빵 굽기" close={close}>
  {step==='intro'&&<>
   <div className="stages">{(['raw','gold','burnt'] as Stage[]).map((s,i)=><div key={s} className={'mold '+s}><Fish/><span>{['아직','지금!','늦음'][i]}</span></div>)}</div>
   <p>노릇하게 익어 반짝일 때 눌러서 꺼내세요. {bakeTime}초 동안 많이 구울수록 좋아요.</p>
   {best('buns')>0&&<p>최고 기록 {best('buns')}개</p>}
   <button className="cta" autoFocus onClick={begin}><Play/> 굽기 시작</button>
  </>}
  {step==='play'&&<Bake done={n=>{setScore(n);setStep('end')}}/>}
  {step==='end'&&<Result {...rest} id="buns" score={score} unit="개" boast={'붕어빵 굽기에서 '+score+'개를 구웠어요!'} again={begin}/>}
 </Dialog>
}
type Props=Common&{engine:RefObject<Game|null>;light:boolean;hidden:boolean;blocked:boolean;open:boolean;setOpen:(on:boolean)=>void}
export default function Minigames({net,engine,light,hidden,blocked,open,setOpen,announce}:Props){
 const [near,setNear]=useState<GameId|null>(null)
 const [thrown,count]=useState(0)
 useEffect(()=>{
   const it=window.setInterval(()=>{
     const p=net.current?.position
     if(p)setNear(nearSpot(p)?.id??null)
   },200)
   return ()=>clearInterval(it)
 },[])
 const toss=()=>{if(engine.current?.toss())count(n=>n+1)}
 const actions=useRef({off:false,near});actions.current={off:hidden||blocked,near}
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     const a=actions.current
     if(!['KeyF','KeyG'].includes(e.code)||a.off||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||(e.target as HTMLElement)?.closest?.('input,textarea,select'))return
     e.preventDefault()
     if(e.code==='KeyF')toss()
     else if(a.near)setOpen(true)
   }
   window.addEventListener('keydown',key)
   return ()=>window.removeEventListener('keydown',key)
 },[])
 if(hidden)return null
 return <>
  {!blocked&&near&&<button className="game-start" onClick={()=>setOpen(true)}><Play/>{spots.find(s=>s.id===near)!.name}<kbd>G</kbd></button>}
  {!blocked&&!light&&<button className="toss" aria-label="눈 던지기" onPointerDown={e=>{e.preventDefault();toss()}} onClick={e=>{if(e.detail===0)toss()}}>
    <i key={thrown} style={{animationDuration:thrown?cooldown+'ms':'0s'}}/><Snowflake/><span>눈 던지기</span><kbd>F</kbd></button>}
  {open&&<Buns net={net} announce={announce} close={()=>setOpen(false)}/>}
 </>
}
