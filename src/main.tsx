import {lazy,Suspense,useState,useEffect,useRef,useSyncExternalStore} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,ChevronRight,Volume2,VolumeX,UserRoundPlus, X,Clock3} from 'lucide-react'
import {opening} from './copy'
import {initial,maxParties,midnight,partyCode,roomLength,timeText,validProfile,type Profile} from './model'
import {addParty,firstParties,inviteCode,keepParty,leaveParty,partyLabel,storedParties,storeParties,tones,type Party} from './parties'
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
const invitedTo=partyCode(supplied)
const tooMany='모임은 '+maxParties+'개까지 참여할 수 있어요. 한 모임에서 나간 뒤 다시 시도해 주세요.'
function begin(){
 const kept=firstParties(storedParties()??[])
 const next=invitedTo?addParty(kept,invitedTo):{list:kept,ok:true}
 storeParties(next.list)
 return next
}
function App(){
 const [profile,setProfile]=useState(saved)
 const [left,setLeft]=useState(midnight-Date.now())
 const after=left<=0
 useEffect(()=>{const i=setInterval(()=>setLeft(midnight-Date.now()),1000);return ()=>clearInterval(i)},[])
 useEffect(()=>{if(after)document.title='새해 복 많이 받으세요! · 열두시 마을'},[after])
 const [mode,setMode]=useState<'start'|'wardrobe'|'village'>('start')
 const [sound,choose]=useState(savedSound),wanted=sound.music||sound.effects,audible=useSyncExternalStore(onSounding,sounding)&&wanted
 const latest=useRef(sound);latest.current=sound
 const [start]=useState(begin)
 const [invite,showInvite]=useState(()=>!start.ok)
 const [parties,setParties]=useState(start.list),mine=parties.filter(p=>!p.fresh)
 // The party to talk to first: the one from the latest link or code.
 const [latestParty,setLatestParty]=useState(start.ok&&invitedTo||start.list.at(-1)!.code)
 const [entry,setEntry]=useState(()=>start.ok?'':invitedTo)
 const [error,setError]=useState(()=>start.ok?'':tooMany)
 // Another tab may have changed the list, so each change starts from what is stored.
 const update=(change:(list:Party[])=>Party[])=>{
   const next=change(firstParties(storedParties()??parties))
   storeParties(next);setParties(next)
 }
 // The address keeps the newest code, so a refresh works without storage too.
 const join=(code:string)=>{
   if(!addParty(firstParties(storedParties()??parties),code).ok)return false
   update(list=>addParty(list,code).list);setLatestParty(code);history.replaceState(null,'','/?join='+code)
   return true
 }
 const create=()=>{const code=inviteCode();return join(code)?code:''}
 const leave=(code:string)=>{
   update(list=>leaveParty(list,code))
   if(partyCode(new URLSearchParams(location.search).get('join')?.toUpperCase())===code)history.replaceState(null,'','/')
 }
 const keep=(code:string)=>update(list=>keepParty(list,code))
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
 if(mode==='village')return <Suspense fallback={loading}><Plaza parties={parties} first={parties.some(p=>p.code===latestParty)?latestParty:parties[0].code} join={join} create={create} leave={leave} keep={keep} profile={profile} store={store} sound={sound} change={change} toggleAll={toggle} exit={()=>setMode('start')}/></Suspense>
 const words=opening(left,!!invitedTo)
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
        <button className="cta" onClick={()=>setMode('wardrobe')}>{profile.name?'내 캐릭터로 입장':'내 캐릭터 만들기'}<ChevronRight/></button>
        <button className="subpill" onClick={()=>{setEntry('');setError('');showInvite(true)}}><UserRoundPlus/>{mine.length>1?'내 모임 '+mine.length+'개':mine.length?partyLabel(mine[0].code,parties)+' 모임':'초대 코드로 만나기'}</button>
      </div>
    </section>
    <Credit/>
    {invite&&<div className="scrim" onKeyDown={e=>e.key==='Escape'&&showInvite(false)} onClick={e=>e.target===e.currentTarget&&showInvite(false)}>
      <form className="paper" onSubmit={e=>{
         e.preventDefault()
         const s=partyCode(entry.trim().toUpperCase())
         if(!s){setError('영문과 숫자로 된 8자리 코드를 확인해 주세요.');return}
         if(!join(s)){setError(tooMany);return}
         showInvite(false);setMode('wardrobe')
      }}>
        <button type="button" className="cross" onClick={()=>showInvite(false)} aria-label="닫기"><X/></button>
        <h2>초대 코드로 만나기</h2>
        <p>친구에게 받은 모임 코드 8자리를 적으면 마을에서 바로 만날 수 있어요. 모임은 {maxParties}개까지 함께 참여할 수 있어요.</p>
        <input autoFocus className="code-input" value={entry} placeholder="모임 코드" aria-label="모임 코드" maxLength={roomLength} onChange={e=>{setEntry(e.target.value.toUpperCase());setError('')}}/>
        {error&&<p role="alert">{error}</p>}
        <button className="cta">캐릭터 고르기 <ChevronRight/></button>
        {mine.map(p=><div className="setting" key={p.code}><span className="party-name"><i style={{background:tones[p.tone]}}/>{partyLabel(p.code,parties)}</span><button type="button" onClick={()=>{leave(p.code);setError('')}}>나가기</button></div>)}
      </form>
    </div>}
 </main>
}
countVisits()
createRoot(document.getElementById('root')!).render(<App/>)
