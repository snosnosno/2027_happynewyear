import {useCallback,useEffect,useRef,useState,useSyncExternalStore,type CSSProperties,type PointerEvent,type ReactNode} from 'react'
import {ArrowUpFromLine,Camera,Check,ChevronRight,Clock3,Copy,Hand,LogOut,Map as MapIcon,MapPin,MessageCircle,Plus,Send,Settings,Shirt,Smile,Users,Volume2,VolumeX,X,ChevronDown,Ellipsis,RotateCcw} from 'lucide-react'
import Wardrobe from './Wardrobe'
import Credit from './Credit'
import Welcome,{firstVisit} from './Welcome'
import {type Profile,type Message,places,midnight,catalogs,timeText,distance,actions,maxParties,partyCode,roomLength} from './model'
import {type Connection,VillageLink} from './link'
import {startGame,type Game} from './game'
import Minigames from './games/Minigames'
import Guestbook from './Guestbook'
import {board,desk} from './notes'
import {spots} from './games/spots'
import {pin,wide,tall} from './mapView'
import {partyLabel,tones,type Party} from './parties'
import {arrivals,greeting} from './copy'
import {onSounding,play,setMood,sounding,type Choice} from './fx'
import {moodAt,type Mood} from './sound/mood'
import './plaza.css'
type Props={parties:Party[];first:string;join:(code:string)=>boolean;create:()=>string;leave:(code:string)=>void;keep:(code:string)=>void;profile:Profile;store:(p:Profile)=>void;sound:Choice;change:(c:Choice)=>void;toggleAll:()=>void;exit:()=>void}
type Panel='map'|'settings'|'party'|'wardrobe'|'faces'|'game'|'notes'|null
function Sheet({title,close,children,extra=''}:{title:string,close:()=>void,children:ReactNode,extra?:string}){
 return <div className={'scrim '+extra} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <section className="paper" role="dialog" aria-label={title}>
    <button className="cross" onClick={close} aria-label="닫기"><X/></button>
    <h2>{title}</h2>{children}
  </section></div>
}
const statusLabel:Record<Connection,string>={joining:'접속 중',waiting:'입장 대기 중',offline:'다시 연결 중',slow:'연결 지연',live:''}
export default function Plaza({profile,store,sound:choice,change,toggleAll,exit,parties,first,join,create,leave,keep}:Props){
 const {music,effects:sound}=choice,audible=useSyncExternalStore(onSounding,sounding)&&(music||sound)
 const toggle=()=>change({music,effects:!sound})
 const host=useRef<HTMLDivElement>(null),engine=useRef<Game|null>(null),net=useRef<VillageLink|null>(null)
 const [light,setLight]=useState(false)
 const [phase,setPhase]=useState(Date.now()-midnight)
 const [panel,setPanel]=useState<Panel>(null)
 const [chat,openChat]=useState(false), [party,inParty]=useState(false)
 // What neighbours just said, on screen for a while even when the chat is closed.
 const [nearby,setNearby]=useState<Message[]>([])
 const [chosen,choose]=useState(first),active=parties.find(p=>p.code===chosen)??parties[0]
 // When each party was last read, and the party whose leave button was tapped once.
 const [read,setRead]=useState<Record<string,number>>({}),[leaving,setLeaving]=useState('')
 const [entry,setEntry]=useState(''),several=parties.length>1
 const [msgs,setMsgs]=useState<Message[]>([])
 const [toast,setToast]=useState('')
 const [conn,setConn]=useState<{s:Connection,n:number}>({s:'joining',n:0})
 const [acting,setActing]=useState(false)
 const [free,freeView]=useState(false)
 const [current,setCurrent]=useState(0),[arrived,arrive]=useState(-1)
 const visited=useRef(new Set([0]))
 const [follow,setFollow]=useState(true),[photo,setPhoto]=useState('')
 const [selected,select]=useState('')
 const [reduced,reduce]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 const [low,setLow]=useState(false)
 const [chase,setChase]=useState(()=>{
   // On for everyone, reduced motion included, until they switch it off themselves.
   try{return localStorage.getItem('village27.chase')!=='off'}catch{return true}
 })
 const timer=useRef(0)
 const flags=useRef({paused:false,reduced,labels:true,free:false,low,chase})
 const log=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null)
 const [hint,showHint]=useState(true)
 const [welcome,setWelcome]=useState(firstVisit)
 const [ready,setReady]=useState(false)
 const announce=useCallback((s:string)=>{
   clearTimeout(timer.current);setToast(s);play('notice')
   timer.current=window.setTimeout(()=>setToast(''),3300)
 },[])
 useEffect(()=>{
   const n=new VillageLink(profile,parties,{
     status:(s,n)=>setConn({s,n}),
     chat:m=>{play(m.from===n.id?'send':'receive');setMsgs(old=>[...old.slice(-139),m])
       if(m.party)return
       setNearby(old=>[...old.slice(-2),m])
       setTimeout(()=>setNearby(old=>old.filter(o=>o!==m)),9000)
     },
     notice:announce
   })
   net.current=n
   const update=()=>{
     const time=n.now()-midnight;setPhase(time)
     if(time>=-10000&&time<0){setPanel(null);openChat(false);setPhoto('');setActing(false)}
     let place=-1,best=11
     places.forEach((a,i)=>{const d=distance(n.position,a);if(d<best){place=i;best=d}})
     setCurrent(place)
   }
   let it=0
   const beat=()=>{
     update()
     // In the last 30 seconds wake right on each second, so the number and its sound land together.
     const time=n.now()-midnight
     it=window.setTimeout(beat,time>-31000&&time<0?Math.min(200,-time%1000+4):200)
   }
   it=window.setTimeout(beat,200)
   return ()=>{clearTimeout(it);clearTimeout(timer.current);n.close()}
 },[])
 useEffect(()=>{
   if(welcome)return
   const tip=window.setTimeout(()=>showHint(false),7500)
   return ()=>clearTimeout(tip)
 },[welcome])
 useEffect(()=>{
   const el=host.current!
   let pending=true
   const boot=async()=>{
     setReady(false)
     try{
       if(light){
          const {startLight}=await import('./light')
          if(!pending)return
          engine.current=startLight(el,net.current!,flags.current)
       }else engine.current=startGame(el,net.current!,flags.current,()=>setLight(true))
       setReady(true)
     }catch(e){
       console.error('village display',e)
       if(!light){setLight(true);announce('이 기기에서는 가벼운 지도로 열어요.')}
     }
   }
   void boot()
   return ()=>{pending=false;engine.current?.dispose();engine.current=null;el.replaceChildren()}
 },[light])
 const countdown=phase>=-10000&&phase<0
 const showing=phase>=0&&phase<30000
 // Big numbers from 30. The screen turns to the sky at 10, and every number lands hard from 5.
 const counting=phase>=-30000&&phase<0,final=phase>=-5000&&phase<0,number=Math.ceil(-phase/1000)
 const greet=phase>=greeting.from&&phase<greeting.to&&!photo&&!welcome
 const quiet=(countdown||showing)&&!free
 useEffect(()=>{if(counting||showing)setWelcome(false)},[counting,showing])
 const last=useRef<Mood>('plaza')
 const mood=last.current=moodAt(phase,current,panel==='game',last.current,sound),after=phase>=0
 useEffect(()=>setMood(mood,after),[mood,after])
 const blocked=!!(panel||photo||chat||welcome)
 flags.current.paused=blocked||conn.s==='waiting'
 flags.current.reduced=reduced
 flags.current.labels=!quiet&&!photo
 flags.current.free=free
 flags.current.low=low
 flags.current.chase=chase
 useEffect(()=>{if(blocked){engine.current?.stop();setActing(false)}},[blocked])
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     if(e.isComposing)return
     if(e.key==='Escape'){
       openChat(false);setPhoto('');setPanel(null);select('');setActing(false);return
     }
     if(e.key==='Enter'&&!blocked&&!quiet&&!(e.target as HTMLElement)?.closest?.('button,a,input,textarea,select')){e.preventDefault();openChat(true)}
   }
   window.addEventListener('keydown',key)
   return ()=>window.removeEventListener('keydown',key)
 },[blocked,quiet])
 useEffect(()=>{
   if(!chat)return
   input.current?.focus({preventScroll:true})
   const viewport=window.visualViewport
   if(!viewport)return
   const box=input.current?.closest<HTMLElement>('.chatbox')
   const fit=()=>{
     if(!box)return
     box.style.setProperty('--keyboard',Math.max(0,innerHeight-viewport.height-viewport.offsetTop)+'px')
     box.style.setProperty('--visible',viewport.height+'px')
   }
   fit()
   viewport.addEventListener('resize',fit)
   viewport.addEventListener('scroll',fit)
   return ()=>{
     viewport.removeEventListener('resize',fit)
     viewport.removeEventListener('scroll',fit)
   }
 },[chat,party])
 useEffect(()=>{if(chat&&log.current)log.current.scrollTop=log.current.scrollHeight},[chat,party,active.code,msgs])
 // Party messages count as read while the party tab is open.
 useEffect(()=>{if(chat&&party)setRead(old=>({...old,[active.code]:msgs.filter(m=>m.code===active.code).at(-1)?.at??0}))},[chat,party,active.code,msgs])
 useEffect(()=>{net.current?.setParties(parties)},[parties])
 // A party that a friend has joined is no longer an empty one to be replaced.
 const met=parties.find(p=>p.fresh&&net.current?.players.some(v=>v.parties?.includes(p.code)))?.code
 useEffect(()=>{if(met)keep(met)},[met])
 useEffect(()=>()=>{if(photo)URL.revokeObjectURL(photo)},[photo])
 // Greet the visitor once at each place, when nothing else is on screen.
 useEffect(()=>{
   if(current<0||blocked||quiet||visited.current.has(current))return
   visited.current.add(current);arrive(current);play('arrive');showHint(false)
 },[current,blocked,quiet])
 useEffect(()=>{
   if(arrived<0)return
   const it=window.setTimeout(()=>arrive(-1),3600)
   return ()=>clearTimeout(it)
 },[arrived])
 const spot=(p:{x:number;z:number})=>{
   const a=pin(wide,p),b=pin(tall,p)
   return {'--x':a.x*100+'%','--y':a.y*100+'%','--tx':b.x*100+'%','--ty':b.y*100+'%'} as CSSProperties
 }
 const save=(p:Profile)=>{store(p);net.current?.edit(p);setPanel(null)}
 const close=()=>setPanel(null)
 const snap=async()=>{
   play('shutter')
   const b=await engine.current?.photo()
   if(b)setPhoto(URL.createObjectURL(b));else announce('사진을 저장하지 못했어요.')
 }
 const friends=net.current?.players.filter(v=>v.friend)??[]
 const go=(x:number,z:number,a?:number)=>{
    if(engine.current?.warp(x,z,a)){setPanel(null);showHint(false)}else announce('조금 뒤 다시 시도해 주세요.')
 }
 const stick=(e:PointerEvent<HTMLDivElement>)=>{
    const el=e.currentTarget,g=engine.current
    if(!g)return
    if(e.type==='pointerdown')el.setPointerCapture(e.pointerId)
    if(!el.hasPointerCapture(e.pointerId))return
    const b=el.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2
    const l=Math.max(30,Math.hypot(dx,dy))
    g.stick.x=dx/l;g.stick.z=dy/l
    el.firstElementChild!.setAttribute('style','transform: translate('+dx/l*28+'px,'+dy/l*28+'px)')
    showHint(false)
 }
 const reset=(e:PointerEvent<HTMLDivElement>)=>{
    if(engine.current)engine.current.stick.x=engine.current.stick.z=0
    e.currentTarget.firstElementChild!.removeAttribute('style')
 }
 function chatSend(){
    const s=input.current?.value.trim()
    if(!s)return
    if(!net.current?.talk(s,party?active.code:'')){announce('연결이 돌아오면 다시 보내 주세요.');return}
    input.current!.value=''
    input.current?.focus()
 }
 const label=(p:Party)=>partyLabel(p.code,parties)
 const members=(code:string)=>friends.filter(f=>f.parties?.includes(code))
 const heard=msgs.filter(m=>!net.current?.blocked.has(m.from)&&(!m.party||parties.some(p=>p.code===m.code)))
 const rows=heard.filter(m=>party?m.party&&m.code===active.code:!m.party)
 const fresh=heard.filter(m=>m.party&&m.at>(read[m.code!]??0)&&m.from!==net.current?.id),unread=fresh.length
 const unreadIn=(code:string)=>fresh.filter(m=>m.code===code).length
 const enter=(code:string)=>{inParty(true);choose(code);openChat(true);setPanel(null)}
 const share=async(p:Party)=>{
   keep(p.code)
   const link=location.origin+'/?join='+p.code
   try{await navigator.clipboard.writeText(link);announce('초대 링크를 복사했어요.')}catch{window.prompt('초대 링크를 복사해 주세요.',link)}
 }
 const add=(code:string)=>{
   if(!code){announce('8자리 모임 코드를 확인해 주세요.');return}
   if(!join(code)){announce('모임은 '+maxParties+'개까지 참여할 수 있어요.');return}
   choose(code);setEntry('');announce(partyLabel(code,parties)+' 모임에 들어왔어요.')
 }
 return <main className={'plaza'+(final&&!reduced?' beat-'+number%2:'')} onPointerDown={e=>{if((e.target as HTMLElement).tagName==='CANVAS'){openChat(false);showHint(false);setActing(false)}}}>
  <div className="world" ref={host}/>
  {!ready&&<div className="load"><Clock3/><p>눈길을 열고 있어요</p></div>}
  <div className="vignette"/>
  {!reduced&&!photo&&(final||showing&&phase<1800)&&<div className={'pulse'+(final?'':' zero')} key={final?number:0} style={{'--n':final?5-number:5} as CSSProperties} aria-hidden><i/><i/></div>}
  {greet&&<div className="greeting" role="status"><small>2027. 01. 01</small><strong>{greeting.title}</strong>{greeting.text}</div>}
  {!showing&&!greet&&<div className={'remaining'+(light?' on-map':'')+(counting?final?' final':countdown?' last':' soon':'')+(reduced?' calm':'')}><strong>{phase>=0?'새해 복 많이 받으세요!':'2027년까지'}</strong>
   <div key={counting?number:'clock'}>{counting?number:timeText(-phase)}</div></div>}
  {showing&&<div className="newdate"><img src="/clock.svg" alt=""/> 2027. 01. 01</div>}
  {!quiet&&<>
   <button className="zone" onClick={()=>setPanel('map')} aria-label="마을 지도"><span><MapIcon/></span><div>{places[current]?.name??'마을 골목길'}<small className={conn.s}><i/>{conn.s==='live'?'마을에 '+conn.n+'명':statusLabel[conn.s]}</small></div></button>
   <div className="corner">
     <button aria-label="친구 초대" className="circle" onClick={()=>setPanel('party')}><Users/></button>
     <button aria-label={audible?'소리 끄기':'소리 켜기'} className="circle" onClick={toggleAll}>{audible?<Volume2/>:<VolumeX/>}</button>
     <button aria-label="설정" className="circle" onClick={()=>setPanel('settings')}><Settings/></button>
   </div>
   {!chat&&<>
    <div className="overheard" role="log" aria-label="근처 대화">{nearby.filter(m=>!net.current?.blocked.has(m.from)).map(m=><p key={m.id}><bdi>{m.name}</bdi>{m.text}</p>)}</div>
    <button className="chat-fold" aria-label={(party?'모임 대화':'근처 대화')+(unread?', 새 모임 메시지 '+unread+'개':'')} onClick={()=>openChat(true)}>
     <span><MessageCircle/> {party?'모임 대화':'근처 대화'} {unread>0&&<em>{unread}</em>}<ChevronRight/></span>
     <small>{rows.length?<bdi>{rows.at(-1)?.name}　{rows.at(-1)?.text}</bdi>:party?'친구에게 인사 남기기':'새해 인사 남기기'}<kbd>Enter</kbd></small>
    </button>
    <div className="touchstick" onPointerDown={stick} onPointerMove={stick} onLostPointerCapture={reset} onPointerCancel={reset} onPointerUp={reset}><i/></div>
    <nav className="tools" aria-label="광장 도구">
     <button onClick={()=>setPanel('wardrobe')}><span><Shirt/></span>옷장</button>
     <button onClick={()=>setPanel('faces')}><span><Smile/></span>표정</button>
     <button aria-expanded={acting} aria-controls="actions" onClick={()=>{setActing(!acting);showHint(false)}}><span><Hand/></span>행동</button>
     {acting&&<div className="actions" id="actions" role="group" aria-label="행동 고르기">
      {actions.map((a,i)=>i>0&&!a.hidden&&<button key={i} onClick={()=>{engine.current?.act(i);setActing(false)}}><i aria-hidden>{a.emoji}</i>{a.name}<kbd>{i}</kbd></button>)}
     </div>}
     <button onClick={snap}><span><Camera/></span>사진</button>
     {/* A second finger never makes a click while the stick is held, so jump on touch-down. */}
     <button onPointerDown={e=>{e.preventDefault();engine.current?.jump()}} onClick={e=>{if(e.detail===0)engine.current?.jump()}}><span><ArrowUpFromLine/></span>점프</button>
    </nav>
    {hint&&!light&&!welcome&&!counting&&<aside className="hint"><span>WASD 또는 방향키로 걷기　·　드래그로 둘러보기　·　F로 눈 던지기</span><b>왼쪽 스틱으로 걷고 화면을 밀어 둘러보세요</b></aside>}
   </>}
   {chat&&<section className="chatbox">
    <header><button className={!party?'chosen':''} onClick={()=>inParty(false)}>근처</button><button className={party?'chosen ours':'ours'} onClick={()=>inParty(true)}>모임 대화{several?'':' '+(friends.length+1)}{unread>0&&<em>{unread}</em>}</button><button className="fold" aria-label="대화 접기" onClick={()=>openChat(false)}><ChevronDown/></button></header>
    {party&&several&&<div className="party-tabs" role="group" aria-label="대화할 모임">{parties.map(p=><button key={p.code} aria-pressed={p===active} style={{'--tone':tones[p.tone]} as CSSProperties} onClick={()=>choose(p.code)}>{label(p)} {members(p.code).length+1}{unreadIn(p.code)>0&&<em>{unreadIn(p.code)}</em>}</button>)}</div>}
    <div className="messages" ref={log} aria-live="polite">
     <p>{party?(several?label(active)+' 모임 친구에게만 보여요. 다른 모임에는 보이지 않아요.':'같은 링크로 들어온 친구에게만 보여요. 멀리 있어도 이야기할 수 있어요.'):'15m 안에 있는 이웃에게 들려요. 반갑게 인사해 보세요!'}</p>
     {party&&!members(active.code).length&&<button className="subpill call" onClick={()=>share(active)}><Copy/>초대 링크 복사하고 친구 부르기</button>}
     {rows.map(m=><div className={'msg'+(m.party?' kin':'')} style={m.party?{'--tone':tones[active.tone]} as CSSProperties:undefined} key={m.id}>
      <bdi className={net.current?.id===m.from?'mine':''}>{m.name}</bdi><span>{m.text}</span>
      {m.from!==net.current?.id&&<button aria-label="대화 관리" onClick={()=>select(selected===m.id?'':m.id)}><Ellipsis size={18}/></button>}
      {selected===m.id&&<div className="mod"><button onClick={()=>{net.current?.mute(m.from,true);select('');announce('이웃을 차단했어요.')}}>차단</button><button onClick={()=>{net.current?.send({t:'report',id:m.id});select('')}}>신고</button></div>}
     </div>)}
    </div>
    <div className="say"><input ref={input} aria-label="메시지" enterKeyHint="send" placeholder={party?several?label(active)+' 모임에 말하기':'친구에게 말하기':'근처에 말하기'} maxLength={80} autoComplete="off" onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();chatSend()}}}/><button aria-label="보내기" onClick={chatSend}><Send size={22}/></button></div>
   </section>}
  </>}
  {welcome&&ready&&!quiet&&!counting&&<Welcome name={profile.name} after={phase>=0} close={()=>setWelcome(false)}/>}
  {!welcome&&!chat&&<Credit/>}
  {arrived>=0&&!greet&&!blocked&&!quiet&&!toast&&<div className="arrival" role="status" key={arrived}><strong>{places[arrived].name}</strong>{arrivals[arrived](phase>=0)}</div>}
  <Minigames net={net} engine={engine} light={light} hidden={quiet} blocked={blocked} open={panel==='game'} setOpen={on=>setPanel(on?'game':null)} announce={announce}/>
  <Guestbook net={net} hidden={quiet} blocked={blocked} open={panel==='notes'} setOpen={on=>setPanel(on?'notes':null)} announce={announce}/>
  {quiet&&<button className="circle corner" aria-label={audible?'소리 끄기':'소리 켜기'} onClick={toggleAll}>{audible?<Volume2/>:<VolumeX/>}</button>}
  {quiet&&<div className="watch"><button className="subpill" onClick={()=>freeView(true)}>자유 시점으로</button>{showing&&<button className="circle" onClick={snap} aria-label="불꽃 사진"><Camera/></button>}</div>}
  {conn.s==='waiting'&&<div className="queue">광장이 가득 찼어요. 관람하면서 기다려 주세요. · 대기 {conn.n}번째</div>}
  {panel==='wardrobe'&&<Wardrobe initial={profile} editing onBack={close} onSave={save}/>}
  {panel==='map'&&<Sheet extra="map-modal" title="마을 지도" close={close}>
    <div className="map-area">
     {places.map((p,i)=><button key={i} style={spot(p)} className={'subpill '+(current===i?'here':'')} onClick={()=>go(p.x,p.z)}><MapPin/><span>{p.name}<small>{spots.find(s=>s.place===p.name)?.name}</small></span></button>)}
     <button style={spot(board)} className="subpill memo" onClick={()=>go(desk.x,desk.z,board.a+Math.PI)}>방명록</button>
     {friends.map(p=><i key={p.id} className="dot friend" style={spot(p)} title={p.name}/>)}
     {net.current&&<i className="dot" style={spot(net.current.position)} title="내 위치"/>}
    </div>
    <p>가고 싶은 곳을 누르면 바로 이동해요.<span className="legend"><i className="dot"/> 나 <i className="dot friend"/> 모임 친구</span></p>
  </Sheet>}
  {panel==='faces'&&<Sheet title="어떤 표정을 지을까요?" close={close}>
    <div className="faces">{catalogs[5].map((n,i)=><button aria-pressed={profile.face===i} key={i} onClick={()=>save({...profile,face:i})}><span style={{backgroundPosition:i%3*50+'% '+Math.floor(i/3)*100+'%'}}/>{n}</button>)}</div>
  </Sheet>}
  {panel==='party'&&<Sheet title="친구와 만나기" close={close}>
    <p>링크를 보내 친구를 부르세요. 모임마다 대화가 따로 있고, {maxParties}개까지 함께 참여할 수 있어요.</p>
    {parties.map(p=><section className="party" key={p.code} style={{'--tone':tones[p.tone]} as CSSProperties}>
     <header><span className="party-name"><i/>{label(p)}</span><small>{p.fresh?'아직 나 혼자':members(p.code).length+1+'명'}</small></header>
     <strong>{p.code}</strong>
     <button className="subpill" onClick={()=>share(p)}><Copy/>초대 링크 복사</button>
     <div><button onClick={()=>enter(p.code)}>대화 열기</button>{!p.fresh&&<button className="leave" onClick={()=>{if(leaving===p.code){leave(p.code);setLeaving('');if(p===active&&input.current)input.current.value='';announce(label(p)+' 모임에서 나왔어요.')}else setLeaving(p.code)}}>{leaving===p.code?'정말 나갈까요?':'나가기'}</button>}</div>
     {members(p.code).map(f=><div className="setting" key={f.id}><bdi>{f.name}</bdi><button disabled={!f.follow} onClick={()=>go(f.x+.88,f.z)}>친구에게 가기</button></div>)}
    </section>)}
    <form className="party-add" onSubmit={e=>{e.preventDefault();add(partyCode(entry.trim().toUpperCase()))}}><input value={entry} aria-label="받은 모임 코드" placeholder="받은 모임 코드" maxLength={roomLength} autoComplete="off" onChange={e=>setEntry(e.target.value.toUpperCase())}/><button>추가</button></form>
    {!parties.some(p=>p.fresh)&&parties.length<maxParties&&<button className="plain" onClick={()=>{const code=create();if(code)choose(code)}}><Plus/> 새 모임 만들기</button>}
    <label className="setting">친구가 내 옆으로 이동하기<input type="checkbox" checked={follow} onChange={()=>{setFollow(!follow);if(net.current){net.current.follow=!follow;net.current.edit(profile)}}}/></label>
  </Sheet>}
  {panel==='settings'&&<Sheet title="마을 설정" close={close}>
    <label className="setting">배경음악<input type="checkbox" checked={music} onChange={()=>change({music:!music,effects:sound})}/></label>
    <label className="setting">효과음<input type="checkbox" checked={sound} onChange={toggle}/></label>
    {!light&&<label className="setting">걸을 때 시점 자동 회전<input type="checkbox" checked={chase} onChange={()=>{setChase(!chase);try{localStorage.setItem('village27.chase',chase?'off':'on')}catch{}}}/></label>}
    <label className="setting">눈과 섬광 줄이기<input type="checkbox" checked={reduced} onChange={()=>reduce(!reduced)}/></label>
    <label className="setting">그래픽 해상도 낮추기<input type="checkbox" checked={low} onChange={()=>{setLow(!low);requestAnimationFrame(()=>engine.current?.resize())}}/></label>
    <label className="setting">가벼운 2D 지도 모드<input type="checkbox" checked={light} onChange={()=>setLight(!light)}/></label>
    <p>방향키로 이동 · {light?'화면을 눌러 걷기':'드래그로 회전'} · 스페이스로 점프 · 숫자 1~6으로 행동 · F로 눈 던지기 · G로 미니게임과 방명록<br/>화면을 눌러 걷거나 왼쪽 스틱을 사용하세요.</p>
    <button className="plain" onClick={()=>go(0,8)}><RotateCcw/> 광장으로 돌아가기</button>
    <button className="plain leave" onClick={exit}><LogOut/> 마을 나가기</button>
  </Sheet>}
  {photo&&<Sheet title="마을에서 한 컷" close={()=>setPhoto('')} extra="photo"><img src={photo} alt="방금 찍은 사진"/><a download="열두시-마을.png" className="cta" href={photo}>사진 저장 <Check/></a></Sheet>}
  {toast&&<div className="notice" role="status">{toast}</div>}
 </main>
}
