import type {Throw,Hit} from './games/rules'
import {partyLength,spawn,unpackPlayer,type Message,type Player,type Position,type Profile} from './model'
export type Connection='joining'|'live'|'offline'|'waiting'|'slow'
export type Callbacks={
 status:(s:Connection,count:number)=>void
 chat:(m:Message)=>void
 notice:(m:string)=>void
}
export function inviteCode(length=partyLength){
 return Array.from(crypto.getRandomValues(new Uint8Array(length)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
}
export class VillageLink{
 players:Player[]=[]
 position:Position={...spawn,x:Math.random()*2.1-1.05,z:7.4+Math.random()*2.0}
 id=''
 code:string
 profile:Profile
 follow=true
 state:Connection='joining'
 count=0
 blocked=new Set<string>()
 bubbles=new Map<string,{msg:string,end:number,party:boolean}>()
 syncAge=0
 onSnow?:(throws:Throw[],hits:Hit[])=>void
 private offset=Date.now()-performance.now()
 private best=Infinity
 private active=true
 private joined=false
 private retry=400
 private reconnect=0
 private heartbeat=0
 private lastPacket=0
 private socket?:WebSocket
 private notify:Callbacks
 constructor(profile:Profile,code:string,notify:Callbacks){
   this.profile=profile;this.code=code;this.notify=notify
   this.open()
   document.addEventListener('visibilitychange',this.wake)
   window.addEventListener('online',this.wake)
   window.addEventListener('pagehide',this.leavePage)
   window.addEventListener('pageshow',this.returnPage)
   this.heartbeat=window.setInterval(()=>{
     if(!this.active)return
     for(const [id,bubble] of this.bubbles)if(bubble.end<performance.now())this.bubbles.delete(id)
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
   this.socket=ws;this.lastPacket=performance.now()
   ws.onopen=()=>{
     this.send({t:'hello',compact:true,code:this.code,profile:this.profile,position:this.position,follow:this.follow})
     this.ping()
   }
   ws.onmessage=e=>{
     if(ws!==this.socket)return
     this.lastPacket=performance.now()
     const m=JSON.parse(e.data)
     if(m.t==='join'){
       this.retry=400;this.id=m.id;this.joined=true
       if(!this.syncAge)this.offset=m.now-performance.now()
       this.status('live',1);this.ping()
       this.edit(this.profile)
     }
     if(m.t==='queue'){this.joined=false;this.status('waiting',m.index)}
     if(m.t==='chats'||m.t==='chat')for(const msg of (m.events||[m.event]) as Message[]){
       if(this.blocked.has(msg.from))continue
       this.notify.chat(msg)
       this.bubbles.set(msg.from,{msg:msg.text,end:performance.now()+(msg.party?8000:5500),party:msg.party})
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
       this.status(m.slow?'slow':'live',m.count)
     }
     if(m.t==='snow')this.onSnow?.(m.throws,m.hits)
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
 talk(text:string,party:boolean){return this.joined&&this.send({t:'say',text,party})}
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
