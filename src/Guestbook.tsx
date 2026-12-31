import {useEffect,useRef,useState,type RefObject} from 'react'
import {Flag,NotebookPen,Pin,X} from 'lucide-react'
import type {VillageLink} from './link'
import {distance} from './model'
import {play} from './fx'
import {ago,board,nearBoard,noteLength,papers,type Note} from './notes'
import './guestbook.css'
// Kept here so a countdown that closes the book does not lose the words.
let draft=''
type Props={net:RefObject<VillageLink|null>;hidden:boolean;blocked:boolean;open:boolean;setOpen:(on:boolean)=>void;announce:(s:string)=>void}
export default function Guestbook({net,hidden,blocked,open,setOpen,announce}:Props){
 const [near,setNear]=useState(false)
 useEffect(()=>{
   let asked=0
   const it=window.setInterval(()=>{
     const n=net.current
     if(!n)return
     setNear(nearBoard(n.position))
     // The board itself needs notes only when someone could read it.
     const wait=latest.current.open?4000:distance(n.position,board)<26?20000:Infinity
     if(performance.now()-asked>wait||(!n.notes&&performance.now()-asked>3000))if(n.askNotes())asked=performance.now()
   },200)
   return ()=>clearInterval(it)
 },[])
 const latest=useRef({off:false,near,open});latest.current={off:hidden||blocked,near,open}
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     const a=latest.current
     if(e.code!=='KeyG'||a.off||!a.near||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||(e.target as HTMLElement)?.closest?.('input,textarea,select'))return
     e.preventDefault();setOpen(true)
   }
   window.addEventListener('keydown',key)
   return ()=>window.removeEventListener('keydown',key)
 },[])
 if(hidden)return null
 return <>
  {!blocked&&near&&<button className="game-start" onClick={()=>setOpen(true)}><NotebookPen className="line"/>방명록 보기<kbd>G</kbd></button>}
  {open&&<Book net={net} announce={announce} close={()=>setOpen(false)}/>}
 </>
}
function Book({net,announce,close}:Pick<Props,'net'|'announce'>&{close:()=>void}){
 const [notes,setNotes]=useState<Note[]|null>(net.current?.notes??null),[failed,fail]=useState(net.current?.notesFailed??false)
 const [text,write]=useState(draft),[color,pick]=useState(()=>Math.floor(Math.random()*papers.length))
 const [busy,setBusy]=useState(false),[asking,ask]=useState('')
 const timer=useRef(0)
 useEffect(()=>{
   const n=net.current
   if(!n)return
   n.onNotes=()=>{setNotes(n.notes);fail(n.notesFailed)}
   n.onNoted=(ok,said)=>{
     clearTimeout(timer.current);setBusy(false);announce(said)
     if(ok){draft='';write('');play('arrive')}
   }
   n.askNotes()
   return ()=>{clearTimeout(timer.current);n.onNotes=n.onNoted=undefined}
 },[])
 const send=()=>{
   if(busy||!text.trim())return
   if(!net.current?.leaveNote(text,color)){announce('연결이 돌아오면 다시 붙여 주세요.');return}
   setBusy(true)
   timer.current=window.setTimeout(()=>{setBusy(false);announce('메모를 붙이지 못했어요. 다시 시도해 주세요.')},9000)
 }
 const now=net.current?.now()??Date.now()
 return <div className="scrim" onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <section className="paper guestbook" role="dialog" aria-modal="true" aria-label="새해 방명록">
   <button className="cross" onClick={close} aria-label="닫기"><X/></button>
   <h2>새해 방명록</h2>
   <form style={{background:papers[color]}} onSubmit={e=>{e.preventDefault();send()}}>
    <textarea value={text} rows={2} maxLength={noteLength} aria-label="남길 메모" placeholder="새해 소원이나 인사를 남겨 주세요" onChange={e=>{draft=e.target.value;write(draft)}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();send()}}}/>
    <div>
     <span role="group" aria-label="종이 색">{papers.map((p,i)=><button type="button" key={p} aria-label={['노란','분홍','초록','파란'][i]+' 종이'} aria-pressed={color===i} style={{background:p}} onClick={()=>pick(i)}/>)}</span>
     <small>{Array.from(text).length}/{noteLength}</small>
     <button className="cta" disabled={busy||!text.trim()}><Pin/>{busy?'붙이는 중':'붙이기'}</button>
    </div>
   </form>
   <p>모두에게 보이고 계속 남아요. 이름은 지금 쓰는 이름으로 적혀요. 연락처 같은 개인 정보는 쓰지 마세요.</p>
   {!notes?.length&&<p className="empty" role="status">{failed?'메모를 불러오지 못했어요. 잠시 뒤 다시 보여 드릴게요.':notes?'아직 메모가 없어요. 첫 메모를 붙여 주세요!':'메모를 불러오고 있어요.'}</p>}
   <ul>{notes?.map(n=><li key={n.id} style={{background:papers[n.color]}}>
     <span>{n.text}</span>
     <footer><bdi>{n.name}</bdi><time>{ago(n.at,now)}</time>
      <button aria-label={asking===n.id?undefined:n.name+'의 메모 신고'} onClick={()=>{if(asking===n.id){net.current?.send({t:'flag',id:n.id});ask('')}else ask(n.id)}}>{asking===n.id?'신고할까요?':<Flag/>}</button></footer>
    </li>)}</ul>
  </section></div>
}
