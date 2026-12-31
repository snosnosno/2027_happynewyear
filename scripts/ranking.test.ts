// Each visitor has one line per game, it only goes up, and both instances agree.
import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {rankBoards} from '../src/games/ranking.ts'
import {spots} from '../src/games/spots.ts'
import {distance} from '../src/model.ts'
import {say,until,village} from './twoServers.ts'

test('every game has a board close by',()=>{
 for(const s of spots)assert.ok(rankBoards.some(b=>b.id===s.id&&distance(b,s)<6.5),s.name)
})
test('the ranking',{timeout:60000},()=>village([4197,4198],async add=>{
 const key=(c:string)=>c.repeat(32)
 const a=await add(4197,'하나','PARTYAA1',true,undefined,'10.0.0.1',key('a'))
 const b=await add(4198,'둘이','PARTYAA2',true,undefined,'10.0.0.2',key('b'))
 const old=await add(4197,'옛탭','PARTYAA3',true,undefined,'10.0.0.3')
 say(a,{t:'score',game:'clock',score:500})
 await until('confirmed',()=>a.scored.includes(500)&&!!a.ranks?.clock.me)
 assert.deepEqual(a.ranks!.clock,{top:[['하나',500]],me:[1,500]})
 say(a,{t:'score',game:'clock',score:300});await until('a lower score is accepted',()=>a.scored.includes(300))
 say(b,{t:'score',game:'clock',score:700});await until('b leads',()=>b.ranks?.clock.me?.[0]===1)
 assert.deepEqual(b.ranks!.clock.top,[['둘이',700],['하나',500]])
 // Impossible scores, unknown games and tabs without a key change nothing.
 for(const m of [{game:'clock',score:1201},{game:'clock',score:1.5},{game:'clock',score:-1},{game:'x',score:5},{game:'curling',score:'9'}])say(b,{t:'score',...m})
 say(old,{t:'score',game:'clock',score:900})
 await pause(6300);for(const p of [a,old])say(p,{t:'ranks'})
 await until('the other instance agrees',()=>a.ranks?.clock.me?.[0]===2&&old.ranks?.clock.top.length===2)
 assert.equal(old.ranks!.clock.me,null)
 assert.equal(old.ranks!.curling.top.length,0)
 assert.ok(!JSON.stringify(old.ranks).includes(key('a')))
}))
