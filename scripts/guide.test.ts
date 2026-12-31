import test from 'node:test'
import assert from 'node:assert/strict'
import {arms,guide} from '../src/games/guide.ts'
import {spots} from '../src/games/spots.ts'
import {rankBoards} from '../src/games/ranking.ts'
import {board} from '../src/notes.ts'
import {distance,spawn} from '../src/model.ts'
test('the signpost has one arm for every game, turned the right way',()=>{
 assert.deepEqual(arms.map(a=>a.id).sort(),spots.map(s=>s.id).sort())
 for(const a of arms){
  const s=spots.find(s=>s.id===a.id)!
  const cos=(a.dx*(s.x-guide.x)+a.dz*(s.z-guide.z))/Math.hypot(a.dx,a.dz)/distance(s,guide)
  assert.ok(cos>.85,a.name)
 }
})
test('the signpost stands near arrivals and clear of the other boards',()=>{
 assert.ok(distance(guide,spawn)<6&&distance(guide,spawn)>2)
 for(const p of [board,...rankBoards,...spots])assert.ok(distance(guide,p)>4)
})
