import {useEffect,useRef,useState,type RefObject} from 'react'
import {Megaphone,Play,RotateCcw,Snowflake,X} from 'lucide-react'
import type {Game} from '../game'
import type {VillageLink} from '../link'
import {nearSpot,spots,type GameId} from './spots'
import {bakeTime,cooldown,type Stage} from './rules'
import {Bake,Fish} from './Buns'
import Clock from './Clock'
import Curling from './Curling'
import Sled from './Sled'
import Hop from './Hop'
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
type Player=(p:{done:(score:number)=>void})=>React.ReactNode
const games:Record<GameId,{intro:React.ReactNode;Play:Player;start:string;unit:string;boast:(n:number)=>string}>={
 buns:{Play:Bake,start:'굽기 시작',unit:'개',boast:n=>'붕어빵 굽기에서 '+n+'개를 구웠어요!',intro:<>
   <div className="stages">{(['raw','gold','burnt'] as Stage[]).map((s,i)=><div key={s} className={'mold '+s}><Fish/><span>{['아직','지금!','늦음'][i]}</span></div>)}</div>
   <p>노릇하게 익어 반짝일 때 눌러서 꺼내세요. {bakeTime}초 동안 많이 구울수록 좋아요.</p></>},
 clock:{Play:Clock,start:'시작하기',unit:'점',boast:n=>'열두시 맞히기에서 '+n+'점을 받았어요!',intro:
   <p>돌아가는 시곗바늘이 딱 12시를 가리킬 때 멈추세요. 기회는 다섯 번이고, 바늘은 점점 빨라져요. 만점은 500점이에요.</p>},
 curling:{Play:Curling,start:'시작하기',unit:'점',boast:n=>'얼음 컬링에서 '+n+'점을 땄어요!',intro:
   <p>돌을 뒤로 당겼다 놓으면 반대로 미끄러져요. 돌 다섯 개를 과녁 가운데에 가깝게 세우세요. 부딪힌 돌은 밀려나요. 만점은 50점이에요.</p>},
 sled:{Play:Sled,start:'출발하기',unit:'m',boast:n=>'눈썰매로 '+n+'m를 내려갔어요!',intro:
   <p>화면을 누른 채 좌우로 움직여 나무를 피하세요. 키보드는 ← →를 써요. 별을 주우면 10m를 더해요.</p>},
 hop:{Play:Hop,start:'달리기 시작',unit:'개',boast:n=>'양 점프에서 울타리를 '+n+'개 넘었어요!',intro:
   <p>화면이나 스페이스를 누르면 양이 뛰어요. 울타리를 최대한 많이 넘으세요. 갈수록 빨라져요.</p>}
}
function Table({id,close,...rest}:Common&{id:GameId;close:()=>void}){
 const [step,setStep]=useState<'intro'|'play'|'end'>('intro'),[score,setScore]=useState(0)
 const {intro,Play:Stage,start,unit,boast}=games[id]
 const begin=()=>setStep('play')
 return <Dialog title={spots.find(s=>s.id===id)!.name} close={close}>
  {step==='intro'&&<>{intro}{best(id)>0&&<p>최고 기록 {best(id)}{unit}</p>}<button className="cta" autoFocus onClick={begin}><Play/> {start}</button></>}
  {step==='play'&&<Stage done={n=>{setScore(n);setStep('end')}}/>}
  {step==='end'&&<Result {...rest} id={id} score={score} unit={unit} boast={boast(score)} again={begin}/>}
 </Dialog>
}
type Props=Common&{engine:RefObject<Game|null>;light:boolean;hidden:boolean;blocked:boolean;open:boolean;setOpen:(on:boolean)=>void}
export default function Minigames({net,engine,light,hidden,blocked,open,setOpen,announce}:Props){
 const [near,setNear]=useState<GameId|null>(null)
 const [thrown,count]=useState(0),[game,choose]=useState<GameId>('buns')
 const play=(id:GameId)=>{choose(id);setOpen(true)}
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
     else if(a.near)play(a.near)
   }
   window.addEventListener('keydown',key)
   return ()=>window.removeEventListener('keydown',key)
 },[])
 if(hidden)return null
 return <>
  {!blocked&&near&&<button className="game-start" onClick={()=>play(near)}><Play/>{spots.find(s=>s.id===near)!.name}<kbd>G</kbd></button>}
  {!blocked&&!light&&<button className="toss" aria-label="눈 던지기" onPointerDown={e=>{e.preventDefault();toss()}} onClick={e=>{if(e.detail===0)toss()}}>
    <i key={thrown} style={{animationDuration:thrown?cooldown+'ms':'0s'}}/><Snowflake/><span>눈 던지기</span><kbd>F</kbd></button>}
  {open&&<Table key={game} id={game} net={net} announce={announce} close={()=>setOpen(false)}/>}
 </>
}
