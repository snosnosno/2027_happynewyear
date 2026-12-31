import test from 'node:test'
import assert from 'node:assert/strict'
import {aimAt,ballAt,bakeTime,flight,pour,stageOf,touches} from '../src/games/rules.ts'
test('a bun goes raw, golden, burnt, then the mold empties',()=>{
 const b=pour(0,()=>.5),t=b.start
 assert.equal(stageOf(b,t-.01),'empty')
 assert.equal(stageOf(b,t+b.raw-.01),'raw')
 assert.equal(stageOf(b,t+b.raw+.01),'gold')
 assert.equal(stageOf(b,t+b.raw+b.gold+.01),'burnt')
 assert.equal(stageOf(b,t+b.raw+b.gold+b.burnt+.01),'gone')
})
test('buns cook faster near the end but stay catchable',()=>{
 const early=pour(0,()=>.5),late=pour(bakeTime,()=>.5)
 assert.ok(late.raw<early.raw&&late.gold<early.gold&&late.gold>=.7)
})
test('a snowball reaches a neighbour, misses beside them and lands',()=>{
 const b={x:0,z:0,a:0}
 assert.ok(touches(ballAt(b,0),ballAt(b,.5),{x:0,z:5}))
 assert.ok(!touches(ballAt(b,0),ballAt(b,.5),{x:1.5,z:5}))
 assert.ok(!touches(ballAt(b,0),ballAt(b,.2),{x:0,z:5}))
 assert.ok(ballAt(b,flight).y<0)
})
test('aim helps only toward targets in view',()=>{
 const me={x:0,z:0}
 assert.ok(Math.abs(aimAt(me,0,[{x:1,z:5}])-Math.atan2(1,5))<1e-9)
 assert.equal(aimAt(me,0,[{x:0,z:-5}]),0)
 assert.equal(aimAt(me,0,[{x:0,z:20}]),0)
})
import {clockScore,fenceGap,field,hopHeight,hopSpeed,hopTime,offTwelve,sheet,shot,sledSpeed,slide,slope,stonePoints,treeRow,type Stone} from '../src/games/rules.ts'
test('twelve is exact on both sides and six scores nothing',()=>{
 assert.equal(clockScore(offTwelve(3.005)),100)
 assert.equal(clockScore(offTwelve(2.995)),100)
 assert.ok(clockScore(offTwelve(.05))<100&&clockScore(offTwelve(.05))>0)
 assert.equal(clockScore(offTwelve(.5)),0)
})
const run=(stones:Stone[])=>{let s={stones,knocks:0,moving:true},hits=0;for(let i=0;i<4000&&s.moving;i++){s=slide(s.stones,1/240);hits+=s.knocks}return {...s,hits}}
test('some pull reaches the middle, a full pull overshoots, and stones knock each other',()=>{
 const send=(p:number)=>run([{x:sheet.x,y:sheet.y,vx:0,vy:0,...shot(0,p)}]).stones
 const scores=Array.from({length:103},(_,i)=>send(8+i)).map(s=>s.length?stonePoints(s[0]):0)
 assert.ok(scores.filter(n=>n===10).length>=5)
 assert.ok(scores.at(-1)!<10)
 const best=8+scores.indexOf(10),first=send(best)[0]
 assert.ok(run([first,{x:sheet.x,y:sheet.y,vx:0,vy:0,...shot(0,110)}]).hits>0)
 assert.equal(shot(1,1),undefined)
})
test('the sled can always reach the open lane',()=>{
 let lane=150,seed=1
 const rng=()=>(seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<5000;i++){
  const row=treeRow(lane,rng),time=(slope.gap-40)/sledSpeed(1e6)
  assert.ok(row.trees.every(x=>Math.abs(x-row.lane)>48))
  // 27 is the room left beside the lane's centre before a tree touches the sled.
  assert.ok(Math.abs(row.lane-lane)-2*27<=slope.steer*time)
  lane=row.lane
 }
})
test('every fence can be cleared, with time to land before the next',()=>{
 for(const n of [0,10,100]){
  const speed=hopSpeed(n);let high=0
  for(let t=0;t<hopTime;t+=.001)if(hopHeight(t)>=field.fence-7)high+=.001
  assert.ok(high*speed>42+20,'room at speed '+speed)
  assert.ok(fenceGap(speed,()=>0)/speed>hopTime+.3)
 }
})
