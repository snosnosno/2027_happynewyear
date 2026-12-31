import http from 'node:http'
import {randomUUID,createHash} from 'node:crypto'
import {WebSocketServer, WebSocket} from 'ws'
import type {Hit,Throw} from '../src/games/rules.js'
import {cleanText,hasLink,hideAfter,notesShown,validPaper,type Note} from '../src/notes.js'
import {gameIds,ranksKept,ranksShown,validGame,validKey,validScore,type Rankings} from '../src/games/ranking.js'
import type {GameId} from '../src/games/spots.js'
import {isRoom,packPlayer,readAction,validCode,validParties,validProfile,spawn, type Message,type Position,type Profile} from '../src/model.js'

// `room` is empty in the public village. Nothing may cross between two rooms.
// `team` is the first party. `teams` lists them all, only when there are several.
type Guest=Position & Profile & {id:string,team:string,teams?:string[],room:string,follow:boolean}
type Chat=Message & {team:string,room:string,x:number,z:number}
type Snow={id:string,at:number,room:string}&({snow:'throw',body:Throw}|{snow:'hit',body:Hit})
type Outgoing={id:string,from:string,encoded:string}
// `codes` maps each party's hash to its code and never leaves this process.
type Peer={ws:WebSocket,slot:number,ip:string,noted:number,asked:number,ranked:number,rankId:string,compact:boolean,multi:boolean,codes:Map<string,string>,who:Guest,active:boolean,seen:number,chat:number,toss:number,report:number,count:number,last:number,edited:number,blocked:Set<string>,delivered:Set<string>,outbox:Outgoing[],lastState?:string,lastStateAt?:number}
type Host={players:Guest[],events:(Chat|Snow)[]}
const server=http.createServer((_req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.writeHead(200,{'Content-Type':'application/json'})
  res.end(JSON.stringify({now:Date.now()}))
})
const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false})
server.on('upgrade',(req,socket,head)=>{
  let ok=false
  try{ok=new URL(req.headers.origin||'').host===req.headers.host}catch{}
  if(!ok){socket.destroy();return}
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req))
})
const peers=new Set<Peer>()
// Spreads the snapshots of a crowd over consecutive frames.
let slots=0
const host=randomUUID()
let other:Guest[]=[],pending:(Chat|Snow)[]=[]
const inbox=new Map<string,Chat>()
const reportedIdsLimit=200
let flushTimer:ReturnType<typeof setTimeout>|undefined
let loop:ReturnType<typeof setInterval>|undefined
let lastSync=0,busy=false,lastSuccess=Date.now()
const url=process.env.NY27_URL
const local=!url && !process.env.VERCEL
async function db(path:string,data?:unknown,method='POST',prefer=method==='PATCH'?'return=representation':''){
  if(!url)throw Error('Missing database')
  const r=await fetch(url+'/rest/v1/'+path,{
    method,headers:{'content-type':'application/json',apikey:process.env.NY27_PUBLISHABLE!,'x-village-key':process.env.NY27_SECRET!,...(prefer?{prefer}:{})},
    body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(3300)
  })
  if(!r.ok)throw Error('DB '+r.status)
  return r
}
function writable(ws:WebSocket){
  return ws.readyState===WebSocket.OPEN && ws.bufferedAmount<180000
}
function send(ws:WebSocket,obj:unknown){
  if(writable(ws))ws.send(JSON.stringify(obj))
}
// Check visibility when the message arrives. Gather a short burst into one
// text frame per recipient so 200 simultaneous senders never require 40k writes.
function flushChats(){
  flushTimer=undefined
  let previous:Outgoing[]=[]
  let packet:Buffer|undefined
  for(const p of peers){
    if(!p.outbox.length)continue
    if(!p.active){p.outbox=[];continue}
    if(!writable(p.ws))continue
    const events=p.blocked.size?p.outbox.filter(m=>!p.blocked.has(m.from)):p.outbox
    p.outbox=[]
    if(!events.length)continue
    // Safe reuse only for recipients with the exact same visibility list.
    if(!packet||events.length!==previous.length||!events.every((m,i)=>m===previous[i])){
      packet=Buffer.from('{"t":"chats","events":['+events.map(m=>m.encoded).join(',')+']}')
      previous=events
    }
    p.ws.send(packet,{binary:false})
    for(const event of events)p.delivered.add(event.id)
    while(p.delivered.size>reportedIdsLimit)p.delivered.delete(p.delivered.values().next().value!)
  }
}
// Rows from an instance that predates rooms carry no room. They are public.
const sameRoom=(a:{room?:string},b:{room?:string})=>(a.room??'')===(b.room??'')
const teamsOf=(g:Guest)=>g.teams??[g.team]
function deliver(m:Chat){
  if(inbox.has(m.id)||Date.now()-m.at>7000)return
  inbox.set(m.id,m)
  const {x,z,team,room,...event}=m
  // Only members receive a party message, and every member knows its code.
  let code:string|undefined
  if(m.party)for(const p of peers)if((code=p.codes.get(team)))break
  const item={id:m.id,from:m.from,encoded:JSON.stringify(code?{...event,code}:event)}
  for(const p of peers){
    if(!p.active || !sameRoom(p.who,m) || p.blocked.has(m.from))continue
    const dx=p.who.x-x,dz=p.who.z-z
    if(m.party ? !p.codes.has(team) : dx*dx+dz*dz>225)continue
    if(p.outbox.length<400)p.outbox.push(item)
  }
  flushTimer??=setTimeout(flushChats,38)
}
// Snowballs are short-lived events. The thrower draws the ball at once, the
// struck player's browser reports the hit, and each throw counts only once.
const throws=new Map<string,{from:string,room:string,at:number,used:boolean}>()
const seenSnow=new Map<string,number>()
let snowQueue:Snow[]=[],snowTimer:ReturnType<typeof setTimeout>|undefined
function flushSnow(){
  snowTimer=undefined
  const queue=snowQueue
  snowQueue=[]
  for(const p of peers){
    if(!p.active||!writable(p.ws))continue
    const near=queue.filter(e=>sameRoom(p.who,e)&&Math.hypot(e.body.x-p.who.x,e.body.z-p.who.z)<34&&!(e.snow==='throw'&&p.blocked.has(e.body.from)))
    if(near.length)send(p.ws,{t:'snow',throws:near.flatMap(e=>e.snow==='throw'?[e.body]:[]),hits:near.flatMap(e=>e.snow==='hit'?[e.body]:[])})
  }
}
function deliverSnow(e:Snow){
  const now=Date.now()
  if(seenSnow.has(e.id)||now-e.at>2500)return false
  if(seenSnow.size>400)for(const [id,at] of seenSnow)if(now-at>5000){seenSnow.delete(id);throws.delete(id)}
  seenSnow.set(e.id,now)
  if(e.snow==='throw')throws.set(e.id,{from:e.body.from,room:e.room,at:e.at,used:false})
  else{const ball=throws.get(e.body.id);if(ball)ball.used=true}
  snowQueue.push(e)
  snowTimer??=setTimeout(flushSnow,45)
  return true
}
function shareSnow(e:Snow){
  // Skip the database when every player is on this instance.
  if(deliverSnow(e)&&other.length&&pending.length<150)pending.push(e)
}
// The guest book. Each instance keeps a short-lived copy, so a crowd at the
// board costs one read every few seconds. Without a database it lives in memory.
type Row={id:string,name:string,body:string,color:number,flags:number,created_at:string}
let notes:Note[]=[],notesVersion='',notesAt=0,reading:Promise<void>|undefined
const localFlags=new Map<string,number>()
function setNotes(list:Note[]){
  notes=list;notesAt=Date.now()
  notesVersion=createHash('sha256').update(list.map(n=>n.id).join()).digest('hex').slice(0,16)
}
async function readNotes(){
  if(local||Date.now()-notesAt<3500)return
  await (reading??=db('ny27_notes?select=id,name,body,color,created_at&flags=lt.'+hideAfter+'&order=created_at.desc&limit='+notesShown,undefined,'GET')
    .then(async r=>setNotes((await r.json() as Row[]).map(n=>({id:n.id,name:n.name,text:n.body,color:n.color,at:Date.parse(n.created_at)}))))
    .finally(()=>{reading=undefined}))
}
async function sendNotes(p:Peer,v:unknown){
  try{await readNotes()}catch(err){
    console.error('village notes',err instanceof Error?err.message:'failed')
    if(!notesAt)return send(p.ws,{t:'notes',failed:true})
  }
  send(p.ws,v===notesVersion&&notesVersion?{t:'notes'}:{t:'notes',v:notesVersion,list:notes})
}
// Counted by address in this process's memory only. Nothing about it is stored.
const written=new Map<string,number[]>(),flagged=new Map<string,number>()
function mayWrite(ip:string,now:number){
  if(written.size>2000)for(const [k,v] of written)if(now-v.at(-1)!>600000)written.delete(k)
  const recent=(written.get(ip)??[]).filter(t=>now-t<600000)
  if(recent.length>=10)return false
  written.set(ip,[...recent,now]);return true
}
async function addNote(p:Peer,text:string,color:number){
  const note:Note={id:randomUUID(),name:p.who.name,text,color,at:Date.now()}
  try{
    if(!local)await db('ny27_notes',{id:note.id,name:note.name,body:text,color})
    setNotes([note,...notes].slice(0,notesShown))
    // Notes from other instances may be missing from this copy. Read again soon.
    if(!local)notesAt=1
    send(p.ws,{t:'noted',ok:true,text:'게시판에 메모를 붙였어요.'});send(p.ws,{t:'notes',v:notesVersion,list:notes})
  }catch(err){
    console.error('village note',err instanceof Error?err.message:'failed')
    p.noted=0
    send(p.ws,{t:'noted',ok:false,text:'메모를 붙이지 못했어요. 다시 시도해 주세요.'})
  }
}
// A note leaves the board once visitors at three addresses have reported it.
async function flagNote(p:Peer,note:Note){
  const key=note.id+p.ip
  if(flagged.has(key))return send(p.ws,{t:'notice',text:'이미 신고한 메모예요.'})
  if(flagged.size>5000)flagged.clear()
  flagged.set(key,1)
  try{
    let flags=0
    if(local)localFlags.set(note.id,flags=(localFlags.get(note.id)??0)+1)
    else{
      await db('ny27_reports',{id:randomUUID(),message:{note:note.id,at:note.at,name:note.name,text:note.text,by:p.who.id}})
      const at='ny27_notes?id=eq.'+note.id
      for(let i=0;i<4&&!flags;i++){
        const [row]=await (await db(at+'&select=flags',undefined,'GET')).json() as Row[]
        if(!row)break
        const [done]=await (await db(at+'&flags=eq.'+row.flags+'&select=flags',{flags:row.flags+1},'PATCH')).json() as Row[]
        if(done)flags=done.flags
      }
    }
    if(flags>=hideAfter)setNotes(notes.filter(n=>n.id!==note.id))
    send(p.ws,{t:'notice',text:'메모 신고를 접수했어요.'})
  }catch{
    flagged.delete(key)
    send(p.ws,{t:'notice',text:'신고 전송에 실패했어요. 다시 시도해 주세요.'})
  }
}
// The ranking keeps one line per visitor and game: their best score. Each
// instance holds a short-lived copy of the leaders, like the guest book.
type Line={player:string,name:string,score:number}
const leaders=Object.fromEntries(gameIds.map(id=>[id,[]])) as unknown as Record<GameId,Line[]>
let ranksAt=0,ranking:Promise<void>|undefined
async function readRanks(){
  if(local||Date.now()-ranksAt<6000)return
  await (ranking??=Promise.all(gameIds.map(async id=>{
    const r=await db('ny27_scores?select=player,name,score&hidden=is.false&game=eq.'+id+'&order=score.desc,scored_at.asc&limit='+ranksKept,undefined,'GET')
    return [id,await r.json() as Line[]] as const
  })).then(all=>{for(const [id,list] of all)leaders[id]=list;ranksAt=Date.now()}).finally(()=>{ranking=undefined}))
}
async function sendRanks(p:Peer,v:unknown){
  try{await readRanks()}catch(err){
    console.error('village ranks',err instanceof Error?err.message:'failed')
    if(!ranksAt)return send(p.ws,{t:'ranks',failed:true})
  }
  const games=Object.fromEntries(gameIds.map(id=>{
    const list=leaders[id],at=p.rankId?list.findIndex(l=>l.player===p.rankId):-1
    return [id,{top:list.slice(0,ranksShown).map(l=>[l.name,l.score]),me:at<0?null:[at+1,list[at].score]}]
  })) as Rankings
  const version=createHash('sha256').update(JSON.stringify(games)).digest('hex').slice(0,16)
  send(p.ws,v===version?{t:'ranks'}:{t:'ranks',v:version,games})
}
const scored=new Map<string,number[]>()
function mayScore(ip:string,now:number){
  if(scored.size>2000)for(const [k,v] of scored)if(now-v.at(-1)!>600000)scored.delete(k)
  const recent=(scored.get(ip)??[]).filter(t=>now-t<600000)
  if(recent.length>=300)return false
  scored.set(ip,[...recent,now]);return true
}
async function addScore(p:Peer,game:GameId,score:number){
  const line:Line={player:p.rankId,name:p.who.name,score}
  try{
    if(local){
      const old=leaders[game].find(l=>l.player===line.player)
      if(!old||old.score<score)leaders[game]=[...leaders[game].filter(l=>l!==old),line].sort((a,b)=>b.score-a.score)
    }else{
      // Add the visitor's line if it is missing, then raise it only for a better score.
      await db('ny27_scores?on_conflict=game,player',{game,...line},'POST','resolution=ignore-duplicates')
      await db('ny27_scores?game=eq.'+game+'&player=eq.'+line.player+'&score=lt.'+score,{name:line.name,score,scored_at:new Date().toISOString()},'PATCH')
      // Wait for a read that began before this score, then read again.
      await ranking?.catch(()=>{});ranksAt=Math.min(ranksAt,1)
    }
    send(p.ws,{t:'scored',game,score});await sendRanks(p,'')
  }catch(err){
    // The visitor's browser keeps the score and sends it again after a reconnect.
    console.error('village score',err instanceof Error?err.message:'failed')
  }
}
function seat(all:Peer[],list:Peer[]){
  let waiting=0
  const seated=new Set(list)
  for(const p of all){
    const ok=seated.has(p)
    if(ok!==p.active||!ok)send(p.ws,ok?{t:'join',id:p.who.id,now:Date.now(),...(p.multi?{codes:[...p.codes.values()]}:{})}:{t:'queue',index:++waiting})
    if(!ok)p.lastState=undefined
    p.active=ok
  }
}
async function sync(){
  if(busy)return
  busy=true
  lastSync=Date.now()
  const all=Array.from(peers)
  const batch=all.filter(p=>p.active).concat(all.filter(p=>!p.active)).slice(0,200)
  pending=pending.filter(m=>Date.now()-m.at<('snow' in m?1500:4500))
  try{
    const data:{seats:number,others:Host[]}=local?{seats:200,others:[]}:await (await db('rpc/ny27_exchange',{p_host:host,p_roster:batch.map(p=>p.who),p_events:pending})).json()
    other=data.others.flatMap(v=>v.players)
    seat(all,batch.slice(0,data.seats))
    for(const group of data.others)for(const msg of group.events)if('snow' in msg)deliverSnow(msg);else deliver(msg)
    lastSuccess=Date.now()
  }catch(err){
    if(!peers.size)return
    console.error('village sync',err instanceof Error?err.message:'failed')
    if(Date.now()-lastSuccess>7500){
      other=[]
      // Without the database this instance still lets its own visitors in.
      seat(all.filter(p=>peers.has(p)),batch)
      for(const p of peers)send(p.ws,{t:'slow'})
    }
  }finally{
    busy=false
    if(!peers.size&&all.length>0){pending=[];void sync()}
  }
}
const norm=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*100)/100:0
const group=(s:string)=>createHash('sha256').update(s).digest('hex').slice(0,24)
const hashed=(codes:string[])=>new Map(codes.map(c=>[group(c),c]))
const joined=(codes:Map<string,string>)=>{const teams=[...codes.keys()];return {team:teams[0],teams:teams.length>1?teams:undefined}}
function profile(p:Profile):Profile{
  return {body:p.body,face:p.face,coat:p.coat,hat:p.hat,name:p.name.trim()}
}
function pos(p:Position){
 const x=norm(p.x),z=norm(p.z)
 if(Math.max(Math.abs(x),Math.abs(z))>36)return {}
 const act=readAction(p)
 return {x,z,h:Math.min(2,Math.max(0,norm(p.h))),a:norm(p.a)%6.2832,wave:act===1,act}
}
const viewLimit=48
type Encoded={public:string,party:string}[]
// Everyone who shares one room, with their encoded forms made on demand.
type Scene={list:Guest[],members?:Map<string,number[]>,packed?:Encoded,legacy?:Encoded}
function membersOf(scene:Scene){
 if(scene.members)return scene.members
 const members=scene.members=new Map<string,number[]>()
 scene.list.forEach((g,i)=>{for(const t of teamsOf(g)){const m=members.get(t);if(m)m.push(i);else members.set(t,[i])}})
 return members
}
// Reuse bounded top-k scratch storage. Only squared distances are compared.
const ranks=new Float64Array(viewLimit)
const selected=new Uint16Array(viewLimit)
// A crowd multiplies what every visitor receives. Send fewer snapshots then, so
// a full village stays within the hosting plan's monthly transfer.
const pace=(crowd:number)=>crowd>100?3:crowd>50?2:1
let turn=0
function frame(){
 const now=Date.now()
 turn++
 if(now-lastSync>(other.length?205:900))void sync()
 const rooms=new Map<string,Scene>()
 for(const v of [...peers].filter(p=>p.active).map(p=>p.who).concat(other)){
   const scene=rooms.get(v.room??'')
   if(scene)scene.list.push(v);else rooms.set(v.room??'',{list:[v]})
 }
 for(const [id,m] of inbox){
   if(inbox.size<=800 && now-m.at<180000)break
   inbox.delete(id)
 }
 // The previous site can still reconnect from an open browser tab.
 const serialize=(list:Guest[],compact:boolean)=>list.map(({team,teams,room,follow,...avatar})=>{
   const stranger={...avatar,friend:false,follow:false},friend={...avatar,friend:true,follow}
   return {
     public:JSON.stringify(compact?packPlayer(stranger):stranger),
     party:JSON.stringify(compact?packPlayer(friend):friend)
   }
 })
 const slow=now-lastSuccess>7500
 const step=pace([...rooms.values()].reduce((n,scene)=>n+scene.list.length,0))
 const encoded:string[]=[]
 for(const p of peers){
   if(now-p.seen>22000){p.ws.terminate();continue}
   if(!p.active||!writable(p.ws))continue
   if(p.outbox.length&&!flushTimer)flushTimer=setTimeout(flushChats,38)
   if(p.lastState&&(turn+p.slot)%step)continue
   const me=p.who
   const scene=rooms.get(me.room)!,list=scene.list,total=list.length
   const visible=p.compact?(scene.packed??=serialize(list,true)):(scene.legacy??=serialize(list,false))
   const prefix='{"t":"state","count":'+total+',"slow":'+slow+',"players":['
   // Bit n marks the players who share this visitor's n-th party.
   const shared=new Uint8Array(total),members=membersOf(scene)
   teamsOf(me).forEach((t,bit)=>{for(const i of members.get(t)??[])shared[i]|=1<<bit})
   let n=0
   for(let i=0;i<total;i++){
     const v=list[i]
     if(v.id===me.id||(p.blocked.size&&p.blocked.has(v.id)))continue
     const dx=v.x-me.x,dz=v.z-me.z
     // The largest possible squared distance in the 72m square is 10,368.
     const rank=dx*dx+dz*dz-(shared[i]?11000:0)
     if(n===viewLimit && rank>=ranks[viewLimit-1])continue
     let j=n<viewLimit?n++:viewLimit-1
     while(j>0 && rank<ranks[j-1]){
       ranks[j]=ranks[j-1]
       selected[j]=selected[j-1]
       j--
     }
     ranks[j]=rank
     selected[j]=i
   }
   encoded.length=n
   for(let j=0;j<n;j++){
     const i=selected[j]
     encoded[j]=!shared[i] ? visible[i].public : p.multi&&p.compact ? visible[i].party.slice(0,-1)+','+shared[i]+']' : visible[i].party
   }
   // Keep spectators synchronized without resending a full stationary crowd
   // every 160 ms. The periodic refresh also keeps idle connections alive.
   const snapshot=prefix+encoded.join(',')+']}'
   if(p.lastState!==snapshot || now-(p.lastStateAt??0)>=1000){
     p.ws.send(snapshot)
     p.lastState=snapshot
     p.lastStateAt=now
   }
 }
}
wss.on('connection',(ws:WebSocket,req:http.IncomingMessage)=>{
 const ip=String(req.headers['x-forwarded-for']??req.socket.remoteAddress??'').split(',')[0].trim()
 const created=Date.now()
 let p:Peer|undefined
 const timer=setTimeout(()=>{if(!p)ws.close(1008,'join')},9000)
 ws.on('error',()=>ws.terminate())
 ws.on('message',raw=>{
  let m
  try{m=JSON.parse(raw.toString())}catch{return}
  if(!m||typeof m!=='object')return
  const now=Date.now()
  if(!p){
   if(m.t!=='hello'||!validProfile(m.profile)||!validCode(m.code)||(m.codes!==undefined&&!validParties(m.codes)))return ws.close(1008,'hello')
   const multi=m.codes!==undefined,codes=hashed(multi?m.codes:[m.code])
   const parties=joined(codes)
   const who={...profile(m.profile),...spawn,...(m.position?pos(m.position):{}),id:randomUUID().slice(0,12),...parties,room:!multi&&isRoom(m.code)?parties.team:'',follow:m.follow===true}
   p={ws,slot:slots++,ip,noted:0,asked:0,ranked:0,rankId:validKey(m.key)?createHash('sha256').update('rank:'+m.key).digest('hex').slice(0,32):'',who,compact:m.compact===true,multi,codes,active:false,seen:now,chat:0,toss:0,report:0,count:0,last:created,edited:0,blocked:new Set(),delivered:new Set(),outbox:[]}
   clearTimeout(timer);peers.add(p)
   if(!loop)loop=setInterval(frame,160)
   if(peers.size===1)lastSuccess=now
   lastSync=0
   return
  }
  if(now-p.last>=1000){p.last=now;p.count=0}
  if(++p.count>35)return ws.close(1008,'limit')
  p.seen=now
  if(m.t==='ping'){send(ws,{t:'clock',at:m.at,now});return}
  if(!p.active)return
  if(m.t==='move')Object.assign(p.who,pos(m))
  if(m.t==='edit'&&validProfile(m.profile)&&now-p.edited>=150){
    p.edited=now
    Object.assign(p.who,profile(m.profile),{follow:m.follow===true})
  }
  // The answer confirms the order that the numbers in later snapshots refer to.
  if(m.t==='parties'&&p.multi&&validParties(m.codes)){
    p.codes=hashed(m.codes);Object.assign(p.who,joined(p.codes))
    send(ws,{t:'parties',codes:m.codes});lastSync=0
  }
  if(m.t==='mute'&&typeof m.id==='string'&&m.id.length<=20){
    if(m.value&&p.blocked.size<200)p.blocked.add(m.id);else p.blocked.delete(m.id)
  }
  if(m.t==='say'&&typeof m.text==='string'){
    const text=cleanText(m.text)
    if(!text)return
    if(now-p.chat<1900)return send(ws,{t:'notice',text:'메시지는 2초에 한 번 보낼 수 있어요.'})
    if(hasLink(text))return send(ws,{t:'notice',text:'외부 링크는 보낼 수 없어요.'})
    p.chat=now
    const {id,name,x,z,room}=p.who,party=m.party===true
    // A visitor with several parties names one. It must be one of their own.
    const team=party&&typeof m.code==='string'?group(m.code):p.who.team
    if(party&&!p.codes.has(team))return
    const event={id:randomUUID(),from:id,name,x,z,team,room,at:now,text,party}
    pending.push(event);deliver(event)
    lastSync=0
  }
  if(m.t==='notes'&&now-p.asked>=400){p.asked=now;void sendNotes(p,m.v)}
  if(m.t==='ranks'&&now-p.ranked>=400){p.ranked=now;void sendRanks(p,m.v)}
  if(m.t==='score'&&p.rankId&&validGame(m.game)&&validScore(m.game,m.score)&&mayScore(ip,now))void addScore(p,m.game,m.score)
  if(m.t==='note'&&typeof m.text==='string'&&validPaper(m.color)){
    const text=cleanText(m.text),no=(text:string)=>send(ws,{t:'noted',ok:false,text})
    if(!text)return no('메모를 적어 주세요.')
    if(hasLink(text))return no('외부 링크는 붙일 수 없어요.')
    if(now-p.noted<15000)return no('메모는 15초에 한 장씩 붙일 수 있어요.')
    if(!mayWrite(ip,now))return no('메모를 많이 붙였어요. 10분 뒤에 다시 붙여 주세요.')
    p.noted=now;void addNote(p,text,m.color)
  }
  if(m.t==='flag'&&now-p.report>=2000){
    const note=notes.find(n=>n.id===m.id)
    if(note){p.report=now;void flagNote(p,note)}
  }
  if(m.t==='toss'&&Number.isSafeInteger(m.n)&&m.n>0&&now-p.toss>=850){
    p.toss=now
    const {id:from,x,z,room}=p.who,id=from+':'+m.n
    shareSnow({id,at:now,room,snow:'throw',body:{id,from,x,z,a:norm(m.a)%6.2832,at:now}})
  }
  if(m.t==='hit'&&typeof m.id==='string'){
    const ball=throws.get(m.id)
    if(ball&&!ball.used&&sameRoom(ball,p.who)&&ball.from!==p.who.id&&now-ball.at<2500){
      const {id:to,x,z,room}=p.who
      shareSnow({id:'hit:'+m.id,at:now,room,snow:'hit',body:{id:m.id,by:ball.from,to,x,z}})
    }
  }
  if(m.t==='report'&&p.delivered.has(m.id)&&now-p.report>=5000){
    const msg=inbox.get(m.id)
    if(!msg)return send(ws,{t:'notice',text:'신고할 수 있는 시간이 지났어요.'})
    p.report=now
    const {id,at,name,from,text}=msg
    void db('ny27_reports',{id:randomUUID(),message:{id,at,name,from,text,by:p.who.id}}).then(()=>send(ws,{t:'notice',text:'신고를 접수했어요.'})).catch(()=>send(ws,{t:'notice',text:'신고 전송에 실패했어요. 다시 시도해 주세요.'}))
  }
 })
 ws.on('close',()=>{
   clearTimeout(timer)
   if(p)peers.delete(p)
   lastSync=0
   if(!peers.size&&loop){
     clearInterval(loop);loop=undefined;pending=[];other=[];void sync()
   }
 })
})
export default server

