/**
 * Local load check: npx tsx scripts/load.ts [duration in seconds, default 20]
 *
 * Two processes: isolated in-memory room server vs. 200 real WebSocket clients.
 * All users stay in the same 15m chat radius. Two-person parties guarantee
 * the observer's presence even when the view is limited to nearby players.
 * The test uses no database, hosting, remote traffic, browser or GPU.
 */
import {fork} from 'node:child_process'
import {monitorEventLoopDelay,performance} from 'node:perf_hooks'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import WebSocket from 'ws'
import {unpackPlayer} from '../src/model.ts'

const host = '127.0.0.1'
const port = 4098
const count = 200
const local = process.argv[2] === '--server'
const seconds = local ? 0 : Number(process.argv[2] || 20)
const clock = () => performance.now()

if (local) {
  delete process.env.NY27_URL
  delete process.env.VERCEL
  globalThis.fetch = async () => { throw Error('Remote calls disabled in local load tests') }
  const {default:server}=await import('../api/ws.ts')
  const delay = monitorEventLoopDelay({resolution:10})
  delay.enable()
  const start = clock()
  const initialCpu=process.cpuUsage()
  server.listen(port,host,()=>process.send!('ready'))
  process.on('disconnect',()=>process.exit(0))
  process.on('message',()=>{
    const cpu=process.cpuUsage(initialCpu)
    process.send!({
      serverCpuOfOneCorePct: Math.round((cpu.user+cpu.system)/(clock()-start)/10),
      serverRssMiB: Math.round(process.memoryUsage().rss/1048576),
      serverLoopDelayP95Ms: Math.round(delay.percentile(95)/1e6),
      serverLoopDelayMaxMs: Math.round(delay.max/1e6)
    })
  })
} else {
  if(!Number.isInteger(seconds)||seconds<10||seconds>1800)throw Error('Choose 10 to 1800 seconds.')
  const room=fork(fileURLToPath(import.meta.url),['--server'],{
    execArgv:['--import','tsx'],env:{},stdio:['ignore','inherit','inherit','ipc']
  })
  const clients:WebSocket[]=[]
  const clientLoop = monitorEventLoopDelay({resolution:10})
  clientLoop.enable()
  let stopping=false
  const cleanup=()=>{
    stopping=true
    clients.forEach(ws=>ws.terminate())
    room.kill()
  }
  process.once('exit',cleanup)
  try{
    const result=await new Promise((resolve,reject)=>{
      room.once('message',resolve)
      room.once('error',reject)
      room.once('exit',code=>reject(Error('Local room stopped: '+code)))
    })
    if(result!=='ready')throw Error('Server not ready')

    const ids:string[]=[],joined:number[]=[], observed:number[]=[], delivered:number[]=[]
    const steadyMove:number[]=[],steadyChat:number[]=[],burstChat:number[]=[]
    const rounds=seconds*10
    const burstAt=rounds-20
    const markerSent:number[][]=Array.from({length:count},()=>[])
    const markerSeen:number[][]=Array.from({length:count},()=>[])
    const chatSent=new Map<string,number>()
    const chatSeen=Array.from({length:count},()=>new Set<string>())
    const roster=new Set<number>()
    let errors=0, closes=0, notices=0, states=0, moves=0, bytes=0, queued=0, slow=0
    let maxInputDelay=0
    const stats=(values:number[])=>{
      values.sort((a,b)=>a-b)
      const at=(q:number)=>Math.round(values[Math.ceil(q*values.length)-1]??0)
      return {samples:values.length,p50Ms:at(.5),p95Ms:at(.95),p99Ms:at(.99),maxMs:at(1)}
    }
    const start=clock()
    for(let i=0;i<count;i++){
      const opened=clock()
      const ws=new WebSocket('ws://'+host+':'+port+'/api/ws',{
        origin:'http://'+host+':'+port,perMessageDeflate:false
      })
      clients.push(ws)
      ws.on('open',()=>ws.send(JSON.stringify({
        t:'hello',compact:true,code:Math.floor(i/2).toString(36).toUpperCase().padStart(8,'0'),
        // Half of the visitors are in five parties, the most that anyone can join.
        ...(i%4<2?{codes:[Math.floor(i/2).toString(36).toUpperCase().padStart(8,'0'),...Array.from({length:4},(_,k)=>'GROUP'+k+String(Math.floor(i/20)).padStart(2,'0'))]}:{}),
        profile:{name:'눈송이'+i,body:i%18,hat:i%6,coat:i%6,face:i%6},
        position:{x:0,z:8,a:0,h:0,wave:false}
      })))
      ws.on('error',()=>errors++)
      ws.on('close',()=>{if(!stopping)closes++})
      ws.on('message',raw=>{
        const now=clock()
        const s=raw.toString()
        bytes+=Buffer.byteLength(s)
        const msg=JSON.parse(s)
        if(msg.t==='join'){
          if(!ids[i])joined.push(now-opened)
          ids[i]=msg.id
        }else if(msg.t==='state'){
          states++
          if(msg.count===count)roster.add(i)
          if(msg.slow)slow++
          const player=msg.players.map(unpackPlayer).find((p:{id:string})=>p.id===ids[i^1])
          if(!player||player.z===8)return
          // Z is a waypoint tag, held across five X updates. Exact matches
          // measure propagation, not every packet coalesced between snapshots.
          const index=Math.round((player.z-4)*100)
          const n=markerSent[i^1].length
          const slot=Math.floor((n-1-index)/400)*400+index
          const sent=markerSent[i^1][slot]
          if(sent!==undefined&&!markerSeen[i][slot]){
            markerSeen[i][slot]=now
            observed.push(now-sent)
            if(slot*5<burstAt)steadyMove.push(now-sent)
          }
        }else if(msg.t==='chats'){
          for(const item of msg.events){
            const label=item.text
            const sent=chatSent.get(label)
            if(sent!==undefined&&!chatSeen[i].has(label)){
              chatSeen[i].add(label)
              delivered.push(now-sent)
              if(label.startsWith('자정'))burstChat.push(now-sent)
              else steadyChat.push(now-sent)
            }
          }
        }else if(msg.t==='notice')notices++
        else if(msg.t==='queue')queued++
      })
      if((i+1)%20===0)await pause(25)
    }
    while((joined.length<count||roster.size<count)&&clock()-start<9000)await pause(30)
    if(joined.length!==count||roster.size!==count){
      throw Error(JSON.stringify({joined:joined.length,fullRoster:roster.size,errors,queued,closes}))
    }
    const ready=clock()
    const baselineBytes=bytes,baselineStates=states
    const send=(i:number,m:object)=>{
      if(clients[i].readyState===WebSocket.OPEN)clients[i].send(JSON.stringify(m))
    }
    const say=(i:number,kind:string)=>{
      const text=kind+' 새해 복 많이 받으세요 '+i
      chatSent.set(text,clock())
      send(i,{t:'say',text,party:false})
    }
    const firstHalf=Math.floor(rounds/2)
    for(let tick=0;tick<rounds;tick++){
      const due=ready+tick*100
      if(clock()<due)await pause(due-clock())
      maxInputDelay=Math.max(maxInputDelay,clock()-due)
      for(let i=0;i<count;i++){
        const marker=Math.floor(tick/5)
        if(tick%5===0)markerSent[i].push(clock())
        send(i,{t:'move',x:Math.sin(i+tick*.1)*3.75,z:4+(marker%400)/100,a:tick*.25,h:0,wave:false})
        moves++
        if(tick===Math.floor(i*firstHalf/count))say(i,'첫인사')
        if(tick===burstAt)say(i,'자정')
      }
    }
    await pause(850)
    const deadline=clock()+5000
    while(delivered.length<chatSent.size*count&&clock()<deadline)await pause(25)
    room.send('metrics')
    const [metrics]=await once(room,'message')
    const runtime=(clock()-ready)/1000
    const expectedMoves=markerSent.reduce((n,list)=>n+list.length,0)
    const expectedChat=chatSent.size*count
    console.log(JSON.stringify({
      scope:'loopback only; no Supabase, Vercel, rendering or WAN',
      users:count,seconds,joined:stats(joined),fullRoster:roster.size,errors,closes,notices,queued,slow,
      moveInputs:moves,peerWaypoints:{expected:expectedMoves,...stats(observed)},
      chatMessages:chatSent.size,chatDeliveries:{expected:expectedChat,...stats(delivered)},
      beforeBurst:{waypoints:{expected:burstAt/5*count,...stats(steadyMove)},chat:stats(steadyChat)},
      simultaneousChat:stats(burstChat),
      clientWorstInputDelayMs:Math.round(maxInputDelay),
      clientLoopDelayP95Ms:Math.round(clientLoop.percentile(95)/1e6),
      clientLoopDelayMaxMs:Math.round(clientLoop.max/1e6),
      snapshotsPerClientSec:+((states-baselineStates)/count/runtime).toFixed(2),
      rxKiBPerClientSec:+((bytes-baselineBytes)/1024/count/runtime).toFixed(2),
      ...metrics
    },null,2))
    if(errors||closes||notices||slow||queued||observed.length<expectedMoves*.99||delivered.length!==expectedChat)process.exitCode=1
  }finally{cleanup();process.removeListener('exit',cleanup)}
}
