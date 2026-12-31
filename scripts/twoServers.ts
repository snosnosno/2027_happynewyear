// Two server processes that share a stand-in for ny27_exchange, so tests cover
// both the same-instance path and the database path.
import assert from 'node:assert/strict'
import http from 'node:http'
import {spawn,type ChildProcess} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {unpackPlayer,type Player} from '../src/model.ts'

export type Client={name:string,ws:WebSocket,id:string,count:number,players:Player[],heard:string[],balls:string[],hits:string[],raw:string,said:{text:string,code?:string}[]}
export const say=(c:Client,m:object)=>c.ws.send(JSON.stringify(m))
export async function until(what:string,ok:()=>boolean){
 for(const end=Date.now()+8000;Date.now()<end;await pause(40))if(ok())return
 assert.fail('timed out: '+what)
}
export async function join(port:number,name:string,code:string,compact=true,codes?:string[]){
 const origin='http://127.0.0.1:'+port
 const ws=new WebSocket(origin.replace('http','ws')+'/api/ws',{origin})
 const c:Client={name,ws,id:'',count:0,players:[],heard:[],balls:[],hits:[],raw:'',said:[]}
 ws.on('message',data=>{
  const m=JSON.parse(data.toString())
  if(m.t==='join')c.id=m.id
  if(m.t==='state'){c.raw=data.toString();c.count=m.count;c.players=m.players.map(unpackPlayer)}
  if(m.t==='chats')c.said.push(...m.events)
  if(m.t==='chats')c.heard.push(...m.events.map((e:{text:string})=>e.text))
  if(m.t==='snow'){c.balls.push(...m.throws.map((b:{id:string})=>b.id));c.hits.push(...m.hits.map((b:{id:string})=>b.id))}
 })
 await once(ws,'open')
 say(c,{t:'hello',compact,code,codes,profile:{name,body:1,hat:1,coat:1,face:1},position:{x:0,z:8,a:0,h:0,wave:false},follow:true})
 await until(name+' joins',()=>!!c.id)
 return c
}
export async function village(ports:number[],run:(add:typeof join,clients:Client[],sent:string[])=>Promise<void>){
 const sent:string[]=[]
 const rows=new Map<string,{players:unknown[],events:unknown[]}>()
 const db=http.createServer(async(req,res)=>{
  let body='';for await(const part of req)body+=part
  sent.push(body)
  const {p_host,p_roster,p_events}=JSON.parse(body)
  const others=[...rows].filter(([h])=>h!==p_host).map(([,v])=>v)
  if(p_roster.length||p_events.length)rows.set(p_host,{players:p_roster,events:p_events});else rows.delete(p_host)
  res.end(JSON.stringify({seats:200-others.reduce((n,v)=>n+v.players.length,0),others}))
 })
 await once(db.listen(0,'127.0.0.1'),'listening')
 const url='http://127.0.0.1:'+(db.address() as {port:number}).port
 const servers:ChildProcess[]=[],clients:Client[]=[]
 try{
  for(const port of ports){
   const s=spawn(process.execPath,['--import','tsx','server/dev.ts'],{env:{PATH:process.env.PATH,PORT:String(port),NY27_URL:url,NY27_PUBLISHABLE:'x',NY27_SECRET:'x'},stdio:['ignore','pipe','inherit']})
   servers.push(s);await once(s.stdout!,'data')
  }
  await run(async(...a)=>{const c=await join(...a);clients.push(c);return c},clients,sent)
 }finally{
  clients.forEach(c=>c.ws.terminate());servers.forEach(s=>s.kill());db.close()
 }
}
