import type {Throw,Hit} from './games/rules'
import type {Note} from './notes'
import type {GameId} from './games/spots'
import {validKey,type Rankings} from './games/ranking'
import {midnight,spawn,unpackPlayer,type Message,type Player,type Position,type Profile} from './model'
export type Connection='joining'|'live'|'offline'|'waiting'|'slow'
import {partyLabel,tones,type Party} from './parties'
export type Callbacks={
 status:(s:Connection,count:number)=>void
 chat:(m:Message)=>void
 notice:(m:string)=>void
}
// Keeps one visitor on one line of the ranking. It is never shown to anyone.
let spare=''
function rankKey(){
 const make=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
 try{
   const old=localStorage.getItem('village27.rank')
   if(validKey(old))return old
   const key=spare||=make()
   localStorage.setItem('village27.rank',key);return key
 }catch{return spare||=make()}
}
export class VillageLink{
 players:Player[]=[]
 position:Position={...spawn,x:Math.random()*2.1-1.05,z:7.4+Math.random()*2.0}
 id=''
 parties:Party[]
 // The parties that the server has confirmed, in its order.
 private slots:string[]=[]
 profile:Profile
 follow=true
 state:Connection='joining'
 count=0
 blocked=new Set<string>()
 bubbles=new Map<string,{msg:string,end:number,party:boolean,tag:string,tone:string}>()
 syncAge=0
 // Null until the server first answers. A new array each time the notes change.
 notes:Note[]|null=null
 notesFailed=false
 onNotes?:()=>void
 onNoted?:(ok:boolean,text:string)=>void
 private notesVersion=''
 // The village ranking, null until the server first answers.
 ranks:Rankings|null=null
 ranksFailed=false
 onRanks?:()=>void
 private ranksVersion=''
 // Scores that the server has not confirmed yet. They survive a reconnect.
 private scores=new Map<GameId,number>()
 onSnow?:(throws:Throw[],hits:Hit[])=>void
 private offset=Date.now()-performance.now()
 private best=Infinity
 private active=true
 private joined=false
 private retry=400
 private reconnect=0
 private heartbeat=0
 private lastPacket=0
 private opened=0
 // The host ends every connection after five minutes. Renew it once, 40 to 100
 // seconds before midnight, so that the countdown and the show are not cut.
 private renewAt=40000+Math.random()*60000
 private socket?:WebSocket
 private notify:Callbacks
 constructor(profile:Profile,parties:Party[],notify:Callbacks){
   this.profile=profile;this.parties=parties;this.notify=notify
   this.open()
   document.addEventListener('visibilitychange',this.wake)
   window.addEventListener('online',this.wake)
   window.addEventListener('pagehide',this.leavePage)
   window.addEventListener('pageshow',this.returnPage)
   this.heartbeat=window.setInterval(()=>{
     if(!this.active)return
     for(const [id,bubble] of this.bubbles)if(bubble.end<performance.now())this.bubbles.delete(id)
     const left=midnight-this.now()
     if(left<this.renewAt&&left>30000&&this.joined){
       this.renewAt=0
       if(performance.now()-this.opened>60000)return this.socket?.close()
     }
     if(performance.now()-this.lastPacket>14000)this.socket?.close()
     else this.ping()
   },4000)
 }
 private ping=()=>{this.send({t:'ping',at:performance.now()})}
 private leavePage=()=>{
   this.active=false;this.joined=false
   clearTimeout(this.reconnect)
   this.socket?.close()
   this.socket=undefined
 }
 private returnPage=()=>{
   if(this.active)return
   this.active=true;this.players=[];this.best=Infinity
   this.status('joining',0)
   this.open()
 }
 private wake=()=>{
   if(document.hidden)return
   this.best=Infinity
   if(!this.socket||this.socket.readyState>=2)this.open()
   else this.ping()
 }
 private status(s:Connection,n=this.count){
   if(this.state!==s||n!==this.count){this.state=s;this.count=n;this.notify.status(s,n)}
 }
 private open(){
   clearTimeout(this.reconnect)
   if(!this.active)return
   const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/ws')
   this.socket=ws;this.opened=this.lastPacket=performance.now()
   ws.onopen=()=>{
     this.send({t:'hello',compact:true,code:this.parties[0].code,codes:this.parties.map(p=>p.code),profile:this.profile,key:rankKey(),position:this.position,follow:this.follow})
     this.ping()
   }
   ws.onmessage=e=>{
     if(ws!==this.socket)return
     this.lastPacket=performance.now()
     const m=JSON.parse(e.data)
     if(m.t==='join'){
       this.retry=400;this.id=m.id;this.joined=true
       // A server from before several parties knows only the first one.
       this.slots=m.codes??[this.parties[0].code]
       if(m.codes)this.sendParties()
       if(!this.syncAge)this.offset=m.now-performance.now()
       this.status('live',1);this.ping()
       this.edit(this.profile)
       for(const [game,score] of this.scores)this.send({t:'score',game,score})
     }
     if(m.t==='parties')this.slots=m.codes
     if(m.t==='queue'){this.joined=false;this.status('waiting',m.index)}
     if(m.t==='chats'||m.t==='chat')for(const msg of (m.events||[m.event]) as Message[]){
       if(this.blocked.has(msg.from))continue
       if(msg.party)msg.code??=this.slots[0]
       const party=this.parties.find(p=>p.code===msg.code)
       if(msg.party&&!party)continue
       this.notify.chat(msg)
       this.bubbles.set(msg.from,{msg:msg.text,end:performance.now()+(msg.party?8000:5500),party:msg.party,tag:party&&this.parties.length>1?partyLabel(party.code,this.parties):'모임',tone:tones[party?.tone??0]})
     }
     if(m.t==='clock'){
       const now=performance.now(),rtt=now-m.at
       if(rtt>=0&&rtt<2000&&(rtt<this.best||now-this.syncAge>30000)){
         this.offset=m.now+(rtt/2)-now
         this.best=rtt;this.syncAge=now
       }
     }
     if(m.t==='state'){
       this.players=m.players.map(unpackPlayer).filter((p:Player)=>!this.blocked.has(p.id))
       for(const p of this.players)p.parties=this.slots.filter((_,i)=>(p.shared??(p.friend?1:0))>>i&1)
       this.status(m.slow?'slow':'live',m.count)
     }
     if(m.t==='snow')this.onSnow?.(m.throws,m.hits)
     if(m.t==='notes'){
       this.notesFailed=!!m.failed
       if(m.list){this.notes=m.list;this.notesVersion=m.v}
       this.onNotes?.()
     }
     if(m.t==='ranks'){
       this.ranksFailed=!!m.failed
       if(m.games){this.ranks=m.games;this.ranksVersion=m.v}
       this.onRanks?.()
     }
     if(m.t==='scored'&&this.scores.get(m.game)===m.score)this.scores.delete(m.game)
     if(m.t==='noted')this.onNoted?.(m.ok,m.text)
     if(m.t==='slow')this.status('slow')
     if(m.t==='notice')this.notify.notice(m.text)
   }
   ws.onclose=()=>{
     if(!this.active||this.socket!==ws)return
     this.joined=false;this.status('offline',0)
     this.players=[];this.best=Infinity
     this.reconnect=window.setTimeout(()=>this.open(),this.retry+Math.random()*350)
     this.retry=Math.min(7500,this.retry*1.55)
   }
 }
 now=()=>performance.now()+this.offset
 send(m:unknown){
   if(this.socket?.readyState!==1)return false
   this.socket.send(JSON.stringify(m));return true
 }
 // An empty code speaks to the neighbours. A party must be confirmed first, so
 // a message can never fall through to another one.
 talk(text:string,code:string){return this.joined&&(!code||this.slots.includes(code))&&this.send({t:'say',text,party:!!code,...(code?{code}:{})})}
 setParties(parties:Party[]){
   this.parties=parties
   if(this.joined)this.sendParties()
 }
 private sendParties(){
   const codes=this.parties.map(p=>p.code)
   if(codes.join()!==this.slots.join())this.send({t:'parties',codes})
 }
 askNotes(){return this.joined&&this.send({t:'notes',v:this.notesVersion})}
 leaveNote(text:string,color:number){return this.joined&&this.send({t:'note',text,color})}
 askRanks(){return this.joined&&this.send({t:'ranks',v:this.ranksVersion})}
 leaveScore(game:GameId,score:number){
   if(score<=0)return
   this.scores.set(game,score)
   if(this.joined)this.send({t:'score',game,score})
 }
 toss(n:number,a:number){return this.joined&&this.send({t:'toss',n,a})}
 hit(id:string){return this.joined&&this.send({t:'hit',id})}
 edit(profile:Profile){
   this.profile=profile
   this.send({t:'edit',profile,follow:this.follow})
 }
 mute(id:string,value:boolean){
   if(value)this.blocked.add(id);else this.blocked.delete(id)
   this.send({t:'mute',id,value})
   this.bubbles.delete(id)
 }
 move(){if(this.joined)this.send({t:'move',...this.position})}
 close(){
   this.leavePage()
   clearInterval(this.heartbeat)
   window.removeEventListener('online',this.wake)
   window.removeEventListener('pagehide',this.leavePage)
   window.removeEventListener('pageshow',this.returnPage)
   document.removeEventListener('visibilitychange',this.wake)
 }
}
