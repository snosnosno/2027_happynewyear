// Two server processes that share a stand-in for ny27_exchange, so tests cover
// both the same-instance path and the database path.
import assert from 'node:assert/strict'
import http from 'node:http'
import {spawn,type ChildProcess} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import {WebSocket} from 'ws'
import type {Note} from '../src/notes.ts'
import type {Rankings} from '../src/games/ranking.ts'
import {unpackPlayer,type Player} from '../src/model.ts'

export type Client={name:string,ws:WebSocket,id:string,count:number,players:Player[],heard:string[],balls:string[],hits:string[],raw:string,said:{text:string,code?:string}[],notes:Note[],answers:string[],ranks?:Rankings,scored:number[]}
export const say=(c:Client,m:object)=>c.ws.send(JSON.stringify(m))
export async function until(what:string,ok:()=>boolean){
 for(const end=Date.now()+8000;Date.now()<end;await pause(40))if(ok())return
 assert.fail('timed out: '+what)
}
export async function join(port:number,name:string,code:string,compact=true,codes?:string[],ip='10.0.0.1',key?:string){
 const origin='http://127.0.0.1:'+port
 const ws=new WebSocket(origin.replace('http','ws')+'/api/ws',{origin,headers:{'x-forwarded-for':ip}})
 const c:Client={name,ws,id:'',count:0,players:[],heard:[],balls:[],hits:[],raw:'',said:[],notes:[],answers:[],scored:[]}
 ws.on('message',data=>{
  const m=JSON.parse(data.toString())
  if(m.t==='join')c.id=m.id
  if(m.t==='state'){c.raw=data.toString();c.count=m.count;c.players=m.players.map(unpackPlayer)}
  if(m.t==='chats')c.said.push(...m.events)
  if(m.t==='chats')c.heard.push(...m.events.map((e:{text:string})=>e.text))
  if(m.t==='notes'&&m.list)c.notes=m.list
  if(m.t==='ranks'&&m.games)c.ranks=m.games
  if(m.t==='scored')c.scored.push(m.score)
  if(m.t==='noted'||m.t==='notice')c.answers.push(m.text)
  if(m.t==='snow'){c.balls.push(...m.throws.map((b:{id:string})=>b.id));c.hits.push(...m.hits.map((b:{id:string})=>b.id))}
 })
 await once(ws,'open')
 say(c,{t:'hello',key,compact,code,codes,profile:{name,body:1,hat:1,coat:1,face:1},position:{x:0,z:8,a:0,h:0,wave:false},follow:true})
 await until(name+' joins',()=>!!c.id)
 return c
}
export async function village(ports:number[],run:(add:typeof join,clients:Client[],sent:string[])=>Promise<void>){
 const sent:string[]=[]
 const rows=new Map<string,{players:unknown[],events:unknown[]}>()
 // Just enough of the REST interface for the guest book.
 const notes:Record<string,unknown>[]=[]
 const scores:{game:string,player:string,name:string,score:number}[]=[]
 const db=http.createServer(async(req,res)=>{
  let body='';for await(const part of req)body+=part
  if(!req.url!.includes('rpc/')){
   const q=new URL(req.url!,'http://db').searchParams,data=body&&JSON.parse(body)
   if(req.url!.includes('ny27_reports')){sent.push(body);return void res.writeHead(201).end()}
   if(req.url!.includes('ny27_scores')){
    const same=(r:{game:string,player:string})=>r.game===(data?.game??q.get('game')?.slice(3))&&(!q.get('player')||q.get('player')==='eq.'+r.player)
    if(req.method==='POST'){if(!scores.some(r=>r.game===data.game&&r.player===data.player))scores.push(data);return void res.writeHead(201).end()}
    const rows=scores.filter(r=>same(r)&&(!q.get('score')||r.score<Number(q.get('score')!.slice(3))))
    if(req.method==='PATCH')rows.forEach(r=>Object.assign(r,data))
    return void res.end(JSON.stringify(rows.sort((a,b)=>b.score-a.score)))
   }
   if(req.method==='POST'){notes.unshift({flags:0,created_at:new Date().toISOString(),...data});return void res.writeHead(201).end()}
   const [op,n]=(q.get('flags')??'').split('.')
   const rows=notes.filter(r=>(!q.get('id')||q.get('id')==='eq.'+r.id)&&(!op||(op==='lt'?Number(r.flags)<Number(n):r.flags===Number(n))))
   if(req.method==='PATCH')rows.forEach(r=>Object.assign(r,data))
   return void res.end(JSON.stringify(rows))
  }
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
