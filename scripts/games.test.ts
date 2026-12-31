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
