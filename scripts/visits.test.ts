// Invite codes open parties and private rooms, so they must never reach the visit counts.
import test from 'node:test'
import assert from 'node:assert/strict'
import {withoutCode} from '../src/visits.ts'

const home='https://village.example/'
test('invite codes are dropped from counted addresses',()=>{
 for(const a of ['?join=ABCD2345','?join=ABCDE23456','?JOIN=ABCD2345','?join=ABCD2345&join=ABCDE23456','#join=ABCD2345'])
   assert.equal(withoutCode(home+a),home)
})
test('utm tags survive without the code',()=>{
 assert.equal(withoutCode(home+'?utm_source=insta&join=ABCDE23456'),home+'?utm_source=insta')
})
