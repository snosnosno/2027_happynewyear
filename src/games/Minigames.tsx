import {useEffect,useRef,useState,type RefObject} from 'react'
import {ArrowLeft,Medal,Megaphone,Play,RotateCcw,Snowflake,Trophy,X} from 'lucide-react'
import type {Game} from '../game'
import type {VillageLink} from '../link'
import {play as sound} from '../fx'
import {nearSpot,spots,type GameId} from './spots'
import {cooldown,feverAfter,type Stage} from './rules'
import {Bake,Fish} from './Buns'
import Clock from './Clock'
import Curling from './Curling'
import Sled from './Sled'
import Hop from './Hop'
import {starsForFever} from './runs'
import Ranking from './Ranking'
import Chase,{rivalsOf,type Rival} from './Rival'
import './games.css'
const memory:Partial<Record<GameId,number>>={}
// The second scoring has its own records: points from the first are not comparable.
const slot=(id:GameId)=>'village27.best2.'+id
const medals=['동메달','은메달','금메달'],shades=['bronze','silver','golden']
const earned=(goals:number[],score:number)=>goals.filter(n=>score>=n).length
function best(id:GameId){
 try{return Math.max(memory[id]??0,Number(localStorage.getItem(slot(id)))||0)}catch{return memory[id]??0}
}
function record(id:GameId,score:number){
 const old=best(id)
 if(score>old){memory[id]=score;try{localStorage.setItem(slot(id),String(score))}catch{}}
 return score>old
}
type Common={net:RefObject<VillageLink|null>;announce:(s:string)=>void}
function Result({id,score,unit,goals,boast,again,rank,showRanks,net,announce}:Common&{id:GameId;score:number;unit:string;goals:number[];boast:string;again:()=>void;rank?:number;showRanks:()=>void}){
 const [fresh]=useState(()=>record(id,score))
 const [told,tell]=useState(false)
 const medal=earned(goals,score)
 useEffect(()=>sound(medal?'cheer':'almost'),[])
 return <div className="game-result">
  <div className={'medal '+(shades[medal-1]??'none')}><Medal/><span>{medal?medals[medal-1]+'!':'메달까지 조금만 더!'}</span></div>
  <strong>{score}<small>{unit}</small></strong>
  <p>{fresh?'새로운 최고 기록이에요!':'최고 기록 '+best(id)+unit}{rank&&<b className="placed"> · 마을 {rank}위</b>}</p>
  {medal<3&&<p className="next">{medals[medal]}까지 {goals[medal]-score}{unit}</p>}
  <button className="cta" autoFocus onClick={again}><RotateCcw/> 다시 하기</button>
  <button className="plain" onClick={showRanks}><Trophy/> 랭킹 보기</button>
  <button className="plain" disabled={told||!score} onClick={()=>{
    if(net.current?.talk(boast,''))tell(true);else announce('연결이 돌아오면 다시 보내 주세요.')
  }}><Megaphone/> {told?'근처에 자랑했어요':'근처 대화에 자랑하기'}</button>
 </div>
}
function Dialog({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
 // The backdrop does not close a game: fast taps often land beside the button.
 return <div className="scrim"><section className="paper game" role="dialog" aria-modal="true" aria-label={title}>
  <button className="cross" onClick={close} aria-label="닫기"><X/></button><h2>{title}</h2>{children}
 </section></div>
}
/** What every game gets: report the score as it grows, then the final one. */
export type Playing={done:(score:number)=>void;progress:(score:number)=>void;rivals:Rival[]}
type Player=(p:Playing)=>React.ReactNode
type Entry={intro:React.ReactNode;Play:Player;start:string;unit:string;goals:[number,number,number];boast:(n:number)=>string}
const games:Record<GameId,Entry>={
 buns:{Play:Bake,start:'굽기 시작',unit:'점',goals:[80,200,330],boast:n=>'붕어빵 굽기에서 '+n+'점을 땄어요!',intro:<>
   <div className="stages">{(['raw','gold','burnt'] as Stage[]).map((s,i)=><div key={s} className={'mold '+s}><Fish/><span>{['아직','지금!','늦음'][i]}</span></div>)}</div>
   <p>노릇하게 익어 반짝일 때 꺼내세요. 연속으로 성공하면 점수가 최대 4배, 별이 붙은 황금 붕어빵은 5배예요. {feverAfter}개를 꺼내면 피버가 시작돼요!</p></>},
 clock:{Play:Clock,start:'시작하기',unit:'점',goals:[450,700,900],boast:n=>'열두시 맞히기에서 '+n+'점을 받았어요!',intro:
   <p>부르는 시각에 바늘을 딱 멈추세요. 거꾸로 돌고, 비틀거리고, 안개 속으로 숨기도 해요. 연속으로 맞히면 보너스, 마지막 열두시는 점수 두 배예요.</p>},
 curling:{Play:Curling,start:'시작하기',unit:'점',goals:[10,20,30],boast:n=>'얼음 컬링에서 '+n+'점을 땄어요!',intro:
   <p>돌을 아래로 당겼다 놓아 과녁 가운데에 세우세요. 미끄러지는 동안 연타하면 비질로 더 멀리 가고, 돌의 왼쪽이나 오른쪽을 두드리면 그쪽으로 휘어요. 별을 스치면 +3점, 회색 돌을 밀어내면 +2점이에요.</p>},
 sled:{Play:Sled,start:'출발하기',unit:'m',goals:[250,700,1500],boast:n=>'눈썰매로 '+n+'m를 내려갔어요!',intro:
   <p>화면을 누른 채 좌우로 움직여 나무를 피하세요. 키보드는 ← →를 써요. 별을 줍거나 나무를 아슬아슬하게 스치면 보너스! 파란 점프대는 나무 위로 날려 주고, 코코아는 한 번 지켜 줘요.</p>},
 hop:{Play:Hop,start:'달리기 시작',unit:'점',goals:[120,350,700],boast:n=>'양떼 대질주에서 '+n+'점을 땄어요!',intro:
   <p>누르면 점프, 공중에서 한 번 더 누르면 높이 뛰어요. 아기 양을 모을수록 점수가 커지고, 부딪히면 한 마리가 도망가요. 별 {starsForFever}개를 모으면 붉은 양으로 변신해요! 부엉이 밑으로는 뛰지 말고 지나가세요.</p>}
}
function Ready({go}:{go:()=>void}){
 const [text,say]=useState('준비')
 useEffect(()=>{
   const a=window.setTimeout(()=>{say('출발!');sound('begin')},550),b=window.setTimeout(go,1000)
   return ()=>{clearTimeout(a);clearTimeout(b)}
 },[])
 return <p className="ready" role="status"><b key={text}>{text}</b></p>
}
function Table({id,close,...rest}:Common&{id:GameId;close:()=>void}){
 const [step,setStep]=useState<'intro'|'ready'|'play'|'end'|'ranks'>('intro'),[score,setScore]=useState(0)
 const {intro,Play:Stage,start,unit,goals,boast}=games[id],top=best(id),got=earned(goals,top)
 const [live,setLive]=useState(0),[rivals,setRivals]=useState<Rival[]>([])
 // The records to chase stay as they were at the start of the run.
 const begin=()=>{sound('tick');setLive(0);setRivals(rivalsOf(ranks?.[id],best(id)));setStep('ready')}
 const net=rest.net,[ranks,setRanks]=useState(net.current?.ranks??null),[failed,fail]=useState(false)
 useEffect(()=>{
   const n=net.current
   if(!n)return
   n.onRanks=()=>{setRanks(n.ranks);fail(n.ranksFailed)}
   n.askRanks()
   const it=window.setInterval(()=>n.askRanks(),8000)
   return ()=>{clearInterval(it);n.onRanks=undefined}
 },[])
 // An older record made in this browser counts too, so send the best one.
 const finish=(n:number)=>{setScore(n);setStep('end');net.current?.leaveScore(id,Math.max(n,best(id)))}
 return <Dialog title={spots.find(s=>s.id===id)!.name} close={close}>
  {step==='intro'&&<>{intro}<div className="goals">{goals.map((n,i)=><span key={n} className={shades[i]+(got>i?' got':'')}><Medal/>{n}{unit}</span>)}</div>{top>0&&<p>최고 기록 {top}{unit}</p>}<button className="cta" autoFocus onClick={begin}><Play/> {start}</button>
   <button className="plain" onClick={()=>setStep('ranks')}><Trophy/> 랭킹 보기</button><p className="told">게임이 끝나면 최고 점수가 지금 이름으로 마을 랭킹에 올라가요.</p></>}
  {step==='ready'&&<Ready go={()=>setStep('play')}/>}
  {step==='play'&&<><Chase rivals={rivals} score={live} unit={unit}/><Stage done={finish} progress={setLive} rivals={rivals}/></>}
  {step==='end'&&<Result {...rest} id={id} score={score} unit={unit} goals={goals} boast={boast(score)} again={begin} rank={ranks?.[id].me?.[0]} showRanks={()=>setStep('ranks')}/>}
  {step==='ranks'&&<><Ranking id={id} ranks={ranks} failed={failed}/><button className="cta" autoFocus onClick={begin}><Play/> {start}</button><button className="plain" onClick={()=>setStep('intro')}><ArrowLeft/> 게임 설명</button></>}
 </Dialog>
}
type Props=Common&{engine:RefObject<Game|null>;light:boolean;hidden:boolean;blocked:boolean;open:boolean;setOpen:(on:boolean)=>void}
export default function Minigames({net,engine,light,hidden,blocked,open,setOpen,announce}:Props){
 const [near,setNear]=useState<GameId|null>(null)
 const [thrown,count]=useState(0),[game,choose]=useState<GameId>('buns')
 const play=(id:GameId)=>{choose(id);setOpen(true)}
 useEffect(()=>{
   let asked=0
   const it=window.setInterval(()=>{
     const p=net.current?.position
     if(p)setNear(nearSpot(p)?.id??null)
     // The boards stand all over the village, so keep them fresh at a slow pace.
     const n=net.current
     if(n&&performance.now()-asked>(n.ranks?20000:3000)&&n.askRanks())asked=performance.now()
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
