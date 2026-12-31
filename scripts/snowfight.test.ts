import test from 'node:test'
import assert from 'node:assert/strict'
import {hurtStyles,pose} from '../src/poses.ts'
import {actions,struck,throwing} from '../src/model.ts'
const numbers=(p:object)=>Object.entries(p).flatMap(([k,v])=>k==='closed'?[]:[v].flat(2) as number[])
test('throwing and every way to be struck end at rest and never sink into the ground',()=>{
 for(const [act,styles] of [[throwing,1],[struck,hurtStyles]])for(let style=0;style<styles;style++){
   const end=actions[act].length!/1000
   for(let u=0;u<=end;u+=.01){
     const p=pose(act,0,u,style)!
     assert.ok(numbers(p).every(Number.isFinite))
     assert.ok(p.at![1]>-.2)
   }
   assert.ok(numbers(pose(act,0,end,style)!).every(n=>Math.abs(n)<.02),act+':'+style)
 }
})
