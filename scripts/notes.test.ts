// A note reaches everyone, whichever instance they are on, and leaves after three reports.
import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {say,until,village} from './twoServers.ts'

test('the guest book',{timeout:60000},()=>village([4195,4196],async(add,_clients,sent)=>{
 const people=await Promise.all([1,2,3,4].map(i=>add(i%2?4195:4196,'손님'+i,'PARTYAA'+i,true,undefined,'10.0.0.'+i)))
 const [a,b,c,d]=people
 const answer=async(who:typeof a,text:string)=>until(text,()=>who.answers.at(-1)===text)
 say(a,{t:'note',text:' 새해 복 많이 받으세요!\n❄️ ',color:2})
 await answer(a,'게시판에 메모를 붙였어요.')
 assert.equal(a.notes[0].text,'새해 복 많이 받으세요! ❄️')
 say(b,{t:'notes'})
 await until('the other instance shows it',()=>b.notes.length===1)
 assert.deepEqual([b.notes[0].name,b.notes[0].color,b.notes[0].id],['손님1',2,a.notes[0].id])
 say(a,{t:'note',text:'또',color:0});await answer(a,'메모는 15초에 한 장씩 붙일 수 있어요.')
 say(b,{t:'note',text:'www.example.com',color:0});await answer(b,'외부 링크는 붙일 수 없어요.')
 say(b,{t:'note',text:'  ',color:0});await answer(b,'메모를 적어 주세요.')
 say(b,{t:'note',text:'색 없음',color:9})

 for(const p of [c,d])say(p,{t:'notes'})
 await until('all have it',()=>people.every(p=>p.notes.length===1))
 const id=a.notes[0].id
 say(b,{t:'flag',id});await answer(b,'메모 신고를 접수했어요.')
 await pause(2100);say(b,{t:'flag',id});await answer(b,'이미 신고한 메모예요.')
 say(c,{t:'flag',id});await answer(c,'메모 신고를 접수했어요.')
 await pause(3600);say(a,{t:'notes'});await pause(500)
 assert.equal(a.notes.length,1,'two reports do not hide a note')
 say(d,{t:'flag',id});await answer(d,'메모 신고를 접수했어요.')
 await pause(3600);for(const p of people)say(p,{t:'notes'})
 await until('the note is gone everywhere',()=>people.every(p=>p.notes.length===0))
 assert.equal(sent.filter(s=>s.includes(id)).length,3,'the operator sees each report')
}))
