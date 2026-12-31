import {test} from 'node:test'
import assert from 'node:assert/strict'
import {eachShell,fuse,lanes,numerals,score,type Shell} from '../src/festivalTiming.ts'
const at=(t:number)=>{const out:Shell[]=[];eachShell(t,s=>out.push({...s}));return out}
test('nothing burns before the last five seconds, and only fountains until midnight',()=>{
 for(const t of [-30,-10,-5.01,NaN])assert.equal(at(t).length,0)
 for(let n=5;n;n--){
  const now=at(-n+.1),fresh=now.filter(s=>s.peak===-n)
  assert.ok(fresh.length>=2,'number '+n);assert.ok(now.every(s=>s.kind==='fan'))
 }
 assert.equal(at(-.9).filter(s=>s.peak===-1).length,4)
 assert.equal(at(2.5).filter(s=>s.id>=1e6).length,0)
})
test('two shells never share a lane at the same moment',()=>{
 let most=0
 for(let t=-6;t<120;t+=.05){
  const now=at(t)
  most=Math.max(most,now.length)
  assert.equal(new Set(now.map(s=>s.slot)).size,now.length,'at '+t)
  for(const s of now)assert.ok(s.slot<lanes)
 }
 console.log('lanes',lanes,'most at once',most,'shells',score.length)
 assert.ok(lanes<=30,'a phone has to draw '+lanes+' shells at once')
})
test('a late joiner sees the same shells',()=>{
 const early=at(12.3);at(40);assert.deepEqual(at(12.3),early)
})
test('the score is ordered and every rocket is visible before it opens',()=>{
 score.forEach((s,i)=>{if(i)assert.ok(s.peak>=score[i-1].peak);assert.ok(s.last>s.peak)})
 const s=score.find(v=>v.peak>5&&v.kind!=='fan')!
 assert.ok(at(s.peak-fuse/2).some(v=>v.id===s.id))
})
test('every kind appears while the camera is on the sky',()=>{
 const seen=new Set(score.filter(s=>s.peak<27).map(s=>s.kind))
 for(const k of ['bloom','willow','peony','ring','heart','palm','glitter','sheep','crown','fan'])assert.ok(seen.has(k as Shell['kind']),k)
})
test('the lettering changes to the year without overlap',()=>assert.ok(numerals.enter+1.25>16.75&&numerals.leave<26))
test('the encore goes on',()=>{let n=0;for(let t=63;t<200;t+=.5)n+=at(t).length;assert.ok(n>20)})
