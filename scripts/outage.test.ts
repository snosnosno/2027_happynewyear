// The database is unreachable. Visitors must still get in, see each other and talk.
import test from 'node:test'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {join,say,until} from './twoServers.ts'

test('the village opens without its database',{timeout:40000},async()=>{
  const port=4197
  const s=spawn(process.execPath,['--import','tsx','server/dev.ts'],{env:{PATH:process.env.PATH,PORT:String(port),NY27_URL:'http://127.0.0.1:9',NY27_PUBLISHABLE:'x',NY27_SECRET:'x'},stdio:['ignore','pipe','ignore']})
  try{
    await once(s.stdout!,'data')
    // The wait for the database is a little under the 8 seconds that join allows.
    const [a,b]=await Promise.all([join(port,'정전하나','PARTY222'),join(port,'정전둘','PARTY222')])
    await until('both see each other',()=>a.players.length===1&&b.players.length===1)
    say(a,{t:'say',text:'들려요?',party:false})
    await until('chat arrives',()=>b.heard.includes('들려요?'))
    a.ws.terminate();b.ws.terminate()
  }finally{s.kill()}
})
