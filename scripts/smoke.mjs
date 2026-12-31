import {WebSocket} from 'ws'
import assert from 'node:assert/strict'
import {unpackPlayer} from '../src/model.ts'
const base=process.argv[2]||'http://127.0.0.1:5173'
const code=crypto.randomUUID().slice(0,8).toUpperCase()
const sessions=[],rooms=[],saw=new Set(),start=Date.now()
let sent=0,acts=-1
function test(i){
 const socket=new WebSocket(base.replace(/^http/,'ws')+'/api/ws',{origin:base})
 sessions.push(socket)
 socket.on('error',e=>{console.error(e.message);process.exitCode=1})
 socket.on('open',()=>socket.send(JSON.stringify({t:'hello',code,compact:i===0,profile:{name:i?'검증❄️':'겨울 🌲',body:i?12:6,hat:1,coat:3,face:2},position:{x:i,z:7,a:0,h:0,wave:false},follow:true})))
 socket.on('message',raw=>{
   const m=JSON.parse(raw.toString())
   if(m.t==='state' && m.players.length){
      assert.equal(Array.isArray(m.players[0]),i===0,'expected negotiated state format')
      m.players=m.players.map(unpackPlayer)
   }
   if(m.t==='join'){rooms[i]=m.id;console.log(i,'joined',Date.now()-start)}
   if(m.t==='state'&&rooms[1-i]&&m.players.some(g=>g.id===rooms[1-i]&&g.friend)){
     const other=m.players.find(g=>g.id===rooms[1-i])
     assert.equal(other.body,i?6:12)
     assert.equal(other.name,i?'겨울 🌲':'검증❄️')
     saw.add(i)
     if(i===1&&saw.size===2&&!sent){
        sent=Date.now()
        socket.send(JSON.stringify({t:'move',x:3.46,z:5,a:0,h:0,wave:true}))
        socket.send(JSON.stringify({t:'say',text:'새해 복 많이 받으세요! 🎇',party:true}))
     }
     if(i===0&&acts>1&&m.players.some(g=>g.id===rooms[1]&&!g.wave&&g.act===(acts>6?0:acts))){
        if(acts++>6)saw.add('acts')
        else sessions[1].send(JSON.stringify({t:'move',x:3.46,z:5,a:0,h:0,act:acts}))
     }
     if(i===0&&m.players.some(g=>g.id===rooms[1]&&g.x===3.46&&g.wave&&g.act===1)){
        if(!saw.has('move'))console.log('movement + wave verified',Date.now()-sent)
        saw.add('move')
        // The first move used the old wave flag. Now send every action, then an invalid one.
        if(acts<0){acts=2;sessions[1].send(JSON.stringify({t:'move',x:3.46,z:5,a:0,h:0,act:2}))}
     }
   }
   if(m.t==='chats'&&m.events.some(v=>v.from===rooms[1]&&v.text==='새해 복 많이 받으세요! 🎇'&&v.party)){console.log('chat',i,Date.now()-sent);saw.add('chat'+i)}
   if(saw.size===6){
     clearTimeout(timer)
     for(const s of sessions)s.close()
     console.log('OK',base)
   }
   if(m.t==='slow'||m.t==='notice')console.log('server',m.t,m.text)
 })
}
const timer=setTimeout(()=>{for(const s of sessions)s.close();console.log('saw',saw);assert.equal(saw.size,6)},17000)
test(0);test(1)

