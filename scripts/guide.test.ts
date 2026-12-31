import test from 'node:test'
import assert from 'node:assert/strict'
import {arms,guide} from '../src/games/guide.ts'
import {spots} from '../src/games/spots.ts'
import {rankBoards} from '../src/games/ranking.ts'
import {board,desk} from '../src/notes.ts'
import {distance} from '../src/model.ts'
test('the signpost has one arm for every game, turned the right way',()=>{
 assert.deepEqual(arms.map(a=>a.id).sort(),spots.map(s=>s.id).sort())
 for(const a of arms){
  const s=spots.find(s=>s.id===a.id)!
  // Back from the reader's view to the village.
  const x=a.dx*Math.cos(guide.a)+a.dz*Math.sin(guide.a),z=a.dz*Math.cos(guide.a)-a.dx*Math.sin(guide.a)
  const cos=(x*(s.x-guide.x)+z*(s.z-guide.z))/Math.hypot(x,z)/distance(s,guide)
  assert.ok(cos>.85,a.name)
 }
})
test('the signpost stands just left of the guest book and clear of the games',()=>{
 // Someone reading the guest book faces against its front, so left is the board's own -x.
 const left=-(guide.x-board.x)*Math.cos(board.a)+(guide.z-board.z)*Math.sin(board.a)
 assert.ok(left>board.width/2+1.5&&left<board.width/2+2,String(left))
 assert.ok(distance(guide,desk)>3)
 for(const p of [...rankBoards,...spots])assert.ok(distance(guide,p)>6)
})
