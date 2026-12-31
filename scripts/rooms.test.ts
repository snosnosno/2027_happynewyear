// Private rooms: two server processes share a stand-in for ny27_exchange, so
// both the same-instance path and the database path are checked for leaks.
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {spawn,type ChildProcess} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {unpackPlayer,type Player} from '../src/model.ts'

type Client={name:string,ws:WebSocket,id:string,count:number,players:Player[],heard:string[],balls:string[],hits:string[],raw:string}
const say=(c:Client,m:object)=>c.ws.send(JSON.stringify(m))
async function until(what:string,ok:()=>boolean){
 for(const end=Date.now()+8000;Date.now()<end;await pause(40))if(ok())return
 assert.fail('timed out: '+what)
}
async function join(port:number,name:string,code:string,compact=true){
 const origin='http://127.0.0.1:'+port
 const ws=new WebSocket(origin.replace('http','ws')+'/api/ws',{origin})
 const c:Client={name,ws,id:'',count:0,players:[],heard:[],balls:[],hits:[],raw:''}
 ws.on('message',data=>{
  const m=JSON.parse(data.toString())
  if(m.t==='join')c.id=m.id
  if(m.t==='state'){c.raw=data.toString();c.count=m.count;c.players=m.players.map(unpackPlayer)}
  if(m.t==='chats')c.heard.push(...m.events.map((e:{text:string})=>e.text))
  if(m.t==='snow'){c.balls.push(...m.throws.map((b:{id:string})=>b.id));c.hits.push(...m.hits.map((b:{id:string})=>b.id))}
 })
 await once(ws,'open')
 say(c,{t:'hello',compact,code,profile:{name,body:1,hat:1,coat:1,face:1},position:{x:0,z:8,a:0,h:0,wave:false},follow:true})
 await until(name+' joins',()=>!!c.id)
 return c
}
test('rooms and the public village never see each other',{timeout:60000},async()=>{
 const rows=new Map<string,{players:unknown[],events:unknown[]}>()
 const db=http.createServer(async(req,res)=>{
  let body='';for await(const part of req)body+=part
  const {p_host,p_roster,p_events}=JSON.parse(body)
  const others=[...rows].filter(([h])=>h!==p_host).map(([,v])=>v)
  if(p_roster.length||p_events.length)rows.set(p_host,{players:p_roster,events:p_events});else rows.delete(p_host)
  res.end(JSON.stringify({seats:200-others.reduce((n,v)=>n+v.players.length,0),others}))
 })
 await once(db.listen(0,'127.0.0.1'),'listening')
 const url='http://127.0.0.1:'+(db.address() as {port:number}).port
 const ports=[4191,4192],servers:ChildProcess[]=[],clients:Client[]=[]
 try{
  for(const port of ports){
   const s=spawn(process.execPath,['--import','tsx','server/dev.ts'],{env:{PATH:process.env.PATH,PORT:String(port),NY27_URL:url,NY27_PUBLISHABLE:'x',NY27_SECRET:'x'},stdio:['ignore','pipe','inherit']})
   servers.push(s);await once(s.stdout!,'data')
  }
  const [one,two]=ports
  const add=async(...a:Parameters<typeof join>)=>{const c=await join(...a);clients.push(c);return c}
  const groups=[
   [await add(one,'공개하나','PARTY222'),await add(one,'공개둘','OTHER222'),await add(two,'공개셋','PARTY222',false)],
   [await add(one,'방가하나','AAAAAAAA22'),await add(one,'방가둘','AAAAAAAA22',false),await add(two,'방가셋','AAAAAAAA22')],
   // Shares its first 8 characters with nothing special, only the room differs.
   [await add(one,'방나하나','AAAAAAAA23'),await add(two,'방나둘','AAAAAAAA23')],
   // The first 8 characters of a room code are an ordinary public party.
   [await add(two,'잘린코드','AAAAAAAA')]
  ]
  groups[0].push(...groups.pop()!)
  const names=(c:Client)=>c.players.map(p=>p.name).sort().join()
  for(const g of groups)for(const c of g){
   const expected=g.filter(o=>o!==c).map(o=>o.name).sort().join()
   await until(c.name+' sees '+expected,()=>names(c)===expected&&c.count===g.length)
  }
  assert.ok(groups[1].every(c=>c.players.every(p=>p.friend)))
  assert.ok(clients.every(c=>!/"(room|team)"/.test(c.raw)),'room keys stay on the server')

  for(const party of [false,true])for(const g of groups)say(g[0],{t:'say',text:g[0].name+party,party}),await pause(2000)
  for(const g of groups)for(const c of g)await until(c.name+' hears nearby chat',()=>c.heard.includes(g[0].name+'false'))
  for(const g of groups.slice(1))for(const c of g)await until(c.name+' hears room chat',()=>c.heard.includes(g[0].name+'true'))
  for(const g of groups){say(g[0],{t:'toss',n:1,a:0});for(const c of g)await until(c.name+' sees the ball',()=>c.balls.includes(g[0].id+':1'))}
  // A forged hit from outside the room is refused. A real one is shared.
  const ball=groups[2][0].id+':1'
  say(groups[0][0],{t:'hit',id:ball});say(groups[1][2],{t:'hit',id:ball});await pause(500)
  assert.ok(clients.every(c=>!c.hits.length))
  say(groups[2][1],{t:'hit',id:ball})
  for(const c of groups[2])await until(c.name+' sees the hit',()=>c.hits.includes(ball))
  await pause(700)
  for(const g of groups)for(const c of g){
   const own=g.map(o=>o.name)
   assert.ok(c.heard.every(t=>own.some(n=>t.startsWith(n))),c.name+' heard '+c.heard)
   assert.ok(c.balls.every(id=>g.some(o=>id.startsWith(o.id))),c.name+' saw a foreign ball')
   assert.ok(names(c)===g.filter(o=>o!==c).map(o=>o.name).sort().join())
   if(g!==groups[2])assert.equal(c.hits.length,0)
  }
 }finally{
  clients.forEach(c=>c.ws.terminate());servers.forEach(s=>s.kill());db.close()
 }
})
