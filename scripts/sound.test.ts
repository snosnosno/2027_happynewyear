import test from 'node:test'
import assert from 'node:assert/strict'
import {party,romp} from '../src/sound/music.ts'
import {moodAt} from '../src/sound/mood.ts'
import {createEars} from '../src/sound/ears.ts'
import {spawn} from '../src/model.ts'
test('every bar fits its beats, with no notes on top of each other',()=>{
 for(const song of [party,romp]){
   assert.equal(song.length%8,0)
   for(const {tune} of song)tune.reduce((end,[at,,length])=>{assert.ok(at>=end&&at+length<=4);return at+length},0)
 }
})
test('the countdown is left to the bell, then the feast begins',()=>{
 assert.equal(moodAt(-3600000,2,false,'plaza'),'market')
 assert.equal(moodAt(-3600000,-1,false,'market'),'market')
 assert.equal(moodAt(-3600000,2,true,'market'),'game')
 assert.equal(moodAt(-30000,2,false,'market'),'eve')
 assert.equal(moodAt(-10000,2,true,'game'),'hush')
 // The drums take over 30 seconds before midnight, unless effects are off.
 assert.equal(moodAt(-31000,2,false,'eve',true),'eve')
 assert.equal(moodAt(-30000,2,false,'eve',true),'hush')
 assert.equal(moodAt(0,0,false,'hush'),'hush')
 assert.equal(moodAt(8000,0,false,'hush'),'feast')
 assert.equal(moodAt(70000,-1,false,'feast'),'plaza')
})
test('footsteps, jumps and actions are heard once, and distant ones are not',()=>{
 const heard:string[]=[],me={...spawn},near={...spawn,id:'a',x:2},far={...spawn,id:'b',x:15}
 const listen=createEars(me,e=>heard.push(e)),all=[near,far]
 listen(all);assert.deepEqual(heard,[])
 for(let i=0;i<20;i++){me.z+=.1;listen(all)}
 assert.deepEqual(heard.splice(0),['step'])
 me.h=.4;listen(all);me.h=.2;listen(all);me.h=0;listen(all)
 assert.deepEqual(heard.splice(0),['jump','land'])
 near.act=far.act=6;listen(all);listen(all)
 assert.deepEqual(heard.splice(0),['clap'])
 me.x=20;me.z=-18;listen(all)
 assert.deepEqual(heard,['warp'])
})
