// Tabs opened while private rooms existed stay apart from the village until refreshed.
import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {say,until,village,type Client} from './twoServers.ts'

test('rooms and the public village never see each other',{timeout:60000},()=>village([4191,4192],async(add,clients)=>{
  const groups=[
   [await add(4191,'공개하나','PARTY222'),await add(4191,'공개둘','OTHER222'),await add(4192,'공개셋','PARTY222',false)],
   [await add(4191,'방가하나','AAAAAAAA22'),await add(4191,'방가둘','AAAAAAAA22',false),await add(4192,'방가셋','AAAAAAAA22')],
   // Shares its first 8 characters with nothing special, only the room differs.
   [await add(4191,'방나하나','AAAAAAAA23'),await add(4192,'방나둘','AAAAAAAA23')],
   // The first 8 characters of a room code are an ordinary public party.
   [await add(4192,'잘린코드','AAAAAAAA')]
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
}))
