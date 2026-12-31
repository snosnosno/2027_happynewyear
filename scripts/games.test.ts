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
import {clockRounds,clockScore,feverTime,handAt,offHour,sheet,shot,slide,stonePoints,swept,bunFactor,type Stone} from '../src/games/rules.ts'
import {field,flockTime,hopFlock,laneWidth,newFlock,newSled,sledSpeed,slope,stepFlock,stepSled,treeRow,type Thing} from '../src/games/runs.ts'
const seeded=(seed:number)=>()=>(seed=seed*16807%2147483647)/2147483647
test('the called hour is exact on both sides and the opposite hour scores nothing',()=>{
 assert.equal(clockScore(offHour(3.005,12)),100)
 assert.equal(clockScore(offHour(-2.005,12)),100)
 assert.equal(clockScore(offHour(1.25,3)),100)
 assert.equal(clockScore(offHour(-.25,9)),100)
 assert.equal(clockScore(offHour(.5,12)),0)
})
test('every clock round passes the called hour, forwards or backwards',()=>{
 for(const r of clockRounds(seeded(5))){
  let best=360
  for(let t=0;t<6;t+=.002)best=Math.min(best,offHour(handAt(r,.1,t),r.hour))
  assert.ok(best<=3,r.call)
 }
})
test('bun streaks multiply up to four, and fever buns are ready almost at once',()=>{
 assert.deepEqual([1,5,10,15,99].map(bunFactor),[1,2,3,4,4])
 const b=pour(10,()=>.99,true)
 assert.ok(b.start+b.raw-10<.6&&b.gold<feverTime)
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
test('sweeping carries a stone further',()=>{
 const go=(f?:number)=>{let s={stones:[{x:150,y:350,vx:0,vy:-250}] as Stone[],knocks:0,moving:true};while(s.moving)s=slide(s.stones,1/240,f);return s.stones[0].y}
 assert.ok(go(swept)<go()-20)
})
test('the sled can always reach the open lane',()=>{
 let lane=150
 const rng=seeded(1),time=(slope.gap-40)/sledSpeed(1e6),room=laneWidth(1e6)
 for(let i=0;i<5000;i++){
  const row=treeRow(lane,rng,room)
  assert.ok(row.trees.every(x=>Math.abs(x-row.lane)>room))
  assert.ok(Math.abs(row.lane-lane)-2*(room-20)<=slope.steer*time)
  lane=row.lane
 }
})
test('cocoa saves the sled once',()=>{
 const s=newSled();s.shield=true;s.rows=[{y:slope.sled,trees:[s.x],extra:null,passed:false}]
 assert.equal(stepSled(s,.001,0,seeded(2))[0].kind,'hurt')
 s.safe=0;s.rows=[{y:slope.sled,trees:[s.x],extra:null,passed:false}]
 assert.equal(stepSled(s,.001,0,seeded(2))[0].kind,'over')
})
const meet=(kind:Thing['kind'],jumps:number[],red=0)=>{
 const s=newFlock();s.next=1e6;s.red=red;s.things=[{kind,x:field.sheep+160,y:0,done:false}]
 const seen:string[]=[]
 for(let i=0;i<120;i++){if(jumps.includes(i))hopFlock(s);seen.push(...stepFlock(s,1/120,Math.random).map(e=>e.kind))}
 return seen
}
test('fences need one jump, tall fences two, and owls none',()=>{
 assert.ok(meet('fence',[52]).includes('clear')&&meet('fence',[]).includes('hurt'))
 assert.ok(meet('tall',[45,66]).includes('clear')&&meet('tall',[52]).includes('hurt'))
 assert.ok(meet('owl',[]).includes('clear')&&meet('owl',[52]).includes('hurt'))
 assert.ok(meet('tall',[],3).includes('smash'))
})
test('the flock is lost one by one, and a safe run ends on time with a bonus',()=>{
 const s=newFlock();s.next=1e6
 const hits=()=>{s.safe=0;s.things=[{kind:'fence',x:field.sheep,y:0,done:false}];return stepFlock(s,.001,Math.random)[0].kind}
 assert.deepEqual([hits(),hits(),hits()],['hurt','hurt','over'])
 const t=newFlock();t.next=1e9
 while(!t.over)stepFlock(t,1/60,Math.random)
 assert.ok(t.home&&t.score===40&&t.t<flockTime+.1)
})
