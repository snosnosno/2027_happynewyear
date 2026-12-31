import {lazy,Suspense,useState,useEffect,useRef,useSyncExternalStore} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,ChevronRight,Volume2,VolumeX,UserRoundPlus,Users,Lock, X,Clock3} from 'lucide-react'
import {opening} from './copy'
import {initial,isRoom,midnight,roomLength,timeText,validCode,validProfile,type Profile} from './model'
import {inviteCode} from './link'
import {beganSilent,keepSound,onSounding,play,setMood,setSound,sounding,type Choice} from './fx'
import {countVisits} from './visits'
import Credit from './Credit'
import './style.css'

const Wardrobe=lazy(()=>import('./Wardrobe'))
const Plaza=lazy(()=>import('./Plaza'))
const supplied=new URLSearchParams(location.search).get('join')?.toUpperCase()
function saved(){
 try{
   const p=JSON.parse(localStorage.getItem('village27.me')||'null')
   if(validProfile(p))return p as Profile
 }catch{}
 return {...initial,name:''}
}
const soundKey='village27.sound.2'
// Sound is on until the visitor turns it off. The choice is kept in this browser.
function savedSound():Choice{
 try{
   const s=JSON.parse(localStorage.getItem(soundKey)||'null'),old=JSON.parse(localStorage.getItem('village27.sound')||'null')
   if(typeof s?.music==='boolean'&&typeof s?.effects==='boolean')return s
   // The first version could turn everything off on the tap meant to start it, so that state is not carried over.
   if(old&&(old.music===true||old.effects===true))return {music:old.music===true,effects:old.effects===true}
 }catch{}
 return {music:true,effects:true}
}
function App(){
 const [profile,setProfile]=useState(saved)
 const [left,setLeft]=useState(midnight-Date.now())
 const after=left<=0
 useEffect(()=>{const i=setInterval(()=>setLeft(midnight-Date.now()),1000);return ()=>clearInterval(i)},[])
 const [mode,setMode]=useState<'start'|'wardrobe'|'village'>('start')
 const [sound,choose]=useState(savedSound),wanted=sound.music||sound.effects,audible=useSyncExternalStore(onSounding,sounding)&&wanted
 const latest=useRef(sound);latest.current=sound
 const [invite,showInvite]=useState(false)
 const [team,setTeam]=useState(validCode(supplied)?supplied:'')
 const [made,setMade]=useState(''),[alone,setAlone]=useState(false)
 const [entry,setEntry]=useState('')
 const [error,setError]=useState('')
 const code=useRef(inviteCode())
 // The address keeps the code, so a refresh returns to the same friends.
 const join=(s:string)=>{setTeam(s);history.replaceState(null,'',s?'/?join='+s:'/')}
 const makeRoom=()=>{const s=inviteCode(roomLength);setMade(s);join(s)}
 const change=(next:Choice)=>{
    setSound(next);choose(next);try{localStorage.setItem(soundKey,JSON.stringify(next))}catch{}
 }
 // The first tap on the speaker starts the sound. Only a tap made while it plays stops it.
 const toggle=()=>wanted&&beganSilent()?setSound(sound):change({music:!wanted,effects:!wanted})
 useEffect(()=>keepSound(()=>latest.current),[])
 // The village picks its own songs. Everything before it shares the title song.
 useEffect(()=>{if(mode!=='village')setMood('title')},[mode])
 useEffect(()=>{
   // Game boards answer with their own sounds.
   const tap=(e:MouseEvent)=>{if((e.target as HTMLElement)?.closest?.('button,a,input[type=checkbox]')&&!(e.target as HTMLElement).closest('.griddle,.clock-face,.toss'))play('tap')}
   document.addEventListener('click',tap)
   return ()=>document.removeEventListener('click',tap)
 },[])
 const store=(p:Profile)=>{
   setProfile(p);try{localStorage.setItem('village27.me',JSON.stringify(p))}catch{}
 }
 useEffect(()=>{
   const timer=window.setTimeout(()=>{void import('./Wardrobe');void import('./Plaza')},800)
   return ()=>clearTimeout(timer)
 },[])
 const loading=<div className="load"><Clock3 size={56}/><p>마을에 불을 켜고 있어요</p></div>
 if(mode==='wardrobe')return <Suspense fallback={loading}><Wardrobe initial={profile} editing={false} onBack={()=>setMode('start')} onSave={p=>{store(p);setMode('village')}}/></Suspense>
 if(mode==='village')return <Suspense fallback={loading}><Plaza key={team||code.current} made={!!team&&made===team} makeRoom={makeRoom} leaveRoom={()=>join('')} profile={profile} store={store} code={team||code.current} sound={sound} change={change} toggleAll={toggle} exit={()=>setMode('start')}/></Suspense>
 const words=opening(left,!!team,isRoom(team))
 return <main className="intro">
    <div className="intro-bg"/><div className="flakes" aria-hidden/>
    <button aria-label={audible?'소리 끄기':'소리 켜기'} className="circle intro-mute" onClick={toggle}>{audible?<Volume2/>:<VolumeX/>}</button>
    <section className="invite">
      <div className="event-date"><img src="/clock.svg" alt=""/>2026. 12. 31 <ArrowRight/> 2027. 01. 01</div>
      <h1>열두시 마을</h1>
      <h2>{words.title}</h2>
      <p>{words.text}</p>
      {!after&&<div className="until" role="timer" aria-label="한국 시간 기준 새해까지 남은 시간">새해까지<b>{timeText(left)}</b></div>}
      <div className="launch">
        {!team&&<div className="where" role="group" aria-label="어디로 들어갈까요?">
          <button aria-pressed={!alone} onClick={()=>setAlone(false)}><b><Users/>공개 마을</b>모두 함께 놀아요</button>
          <button aria-pressed={alone} onClick={()=>setAlone(true)}><b><Lock/>비공개 방</b>링크 받은 친구끼리만</button>
        </div>}
        <button className="cta" onClick={()=>{if(!team&&alone)makeRoom();setMode('wardrobe')}}>{!team&&alone?'비공개 방 만들기':profile.name?'내 캐릭터로 입장':'내 캐릭터 만들기'}<ChevronRight/></button>
        <button className="subpill" onClick={()=>{setEntry(team);setError('');showInvite(true)}}>{isRoom(team)?<Lock/>:<UserRoundPlus/>}{team?(isRoom(team)?'비공개 방  ':'모임 코드  ')+team:'초대 코드로 만나기'}</button>
      </div>
    </section>
    <Credit/>
    {invite&&<div className="scrim" onKeyDown={e=>e.key==='Escape'&&showInvite(false)} onClick={e=>e.target===e.currentTarget&&showInvite(false)}>
      <form className="paper" onSubmit={e=>{
         e.preventDefault()
         const s=entry.trim().toUpperCase()
         if(!validCode(s)){setError('모임 코드는 8자리, 비공개 방 코드는 10자리예요. 다시 확인해 주세요.');return}
         join(s);showInvite(false);setMode('wardrobe')
      }}>
        <button type="button" className="cross" onClick={()=>showInvite(false)} aria-label="닫기"><X/></button>
        <h2>초대 코드로 만나기</h2>
        <p>친구에게 받은 코드를 적어 주세요. 8자리는 공개 마을 모임, 10자리는 비공개 방으로 들어가요.</p>
        <input autoFocus className="code-input" value={entry} placeholder="초대 코드" aria-label="초대 코드" maxLength={roomLength} onChange={e=>{setEntry(e.target.value.toUpperCase());setError('')}}/>
        {error&&<p role="alert">{error}</p>}
        <button className="cta">캐릭터 고르기 <ChevronRight/></button>
        {team&&<button type="button" className="plain" onClick={()=>{join('');showInvite(false)}}>{isRoom(team)?'비공개 방에서 나가기':'모임에서 나가기'}</button>}
      </form>
    </div>}
 </main>
}
countVisits()
createRoot(document.getElementById('root')!).render(<App/>)
