// One visitor can be in several parties. Nothing said in one may reach another,
// and tabs from before this change (one code, no list) keep working.
import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {say,until,village,type Client} from './twoServers.ts'
import {addParty,keepParty,leaveParty,partyLabel,partyName,readParties} from '../src/parties.ts'

const A='PARTYAAA',B='PARTYBBB',C='PARTYCCC'
test('party messages stay in the party they were sent to',{timeout:60000},()=>village([4193,4194],async(add,clients,sent)=>{
 const oldA=await add(4193,'예전가',A),both=await add(4193,'둘다',A,true,[A,B])
 const newB=await add(4194,'새나',B,true,[B]),oldB=await add(4194,'예전나',B,false),other=await add(4194,'남남',C,true,[C])
 const sees=(c:Client,o:Client)=>c.players.find(p=>p.name===o.name)
 await until('everyone is visible',()=>clients.every(c=>c.players.length===4&&c.count===5))
 // Bit n is the n-th party of the viewer, and only of the viewer.
 assert.deepEqual([oldA,newB,oldB,other].map(o=>[sees(both,o)!.friend,sees(both,o)!.shared]),[[true,1],[true,2],[true,2],[false,undefined]])
 assert.equal(sees(newB,both)!.shared,1)
 assert.deepEqual([both,newB,oldB,other].map(o=>sees(oldA,o)!.friend),[true,false,false,false])
 assert.ok(!sees(oldA,both)!.shared,'old tabs get the format they know')
 assert.ok(other.players.every(p=>!p.friend))
 assert.ok(clients.every(c=>!/PARTY|"(teams?|codes?)"/.test(c.raw)),'nobody learns about other parties')

 const heard=(text:string)=>clients.filter(c=>c.heard.includes(text)).map(c=>c.name).sort()
 const reaches=async(from:Client,text:string,to:Client[],m:object)=>{
  say(from,{t:'say',text,party:true,...m})
  const names=to.map(c=>c.name).sort()
  await until(text+' reaches '+names,()=>names.every(n=>heard(text).includes(n)))
  await pause(600);assert.deepEqual(heard(text),names,text)
 }
 await reaches(both,'나에게',[both,newB,oldB],{code:B})
 await reaches(oldA,'예전 화면에서',[oldA,both],{})
 await pause(900)
 await reaches(both,'가에게',[both,oldA],{code:A})
 assert.deepEqual(both.said.map(m=>m.code),[B,A,A])
 // A code that the sender has not joined goes nowhere, not to another party.
 await reaches(other,'몰래',[],{code:A})
 await reaches(oldB,'예전 나',[both,newB,oldB],{})

 // Leaving and joining take effect without a new connection.
 say(both,{t:'parties',codes:[B]});say(newB,{t:'parties',codes:[B,A]})
 await until('new friends',()=>!!sees(newB,oldA)?.friend&&!sees(both,oldA)?.friend&&!!sees(oldA,newB)?.friend&&!sees(oldA,both)?.friend)
 assert.equal(sees(newB,oldA)!.shared,2)
 await reaches(oldA,'바뀐 뒤',[oldA,newB],{})
 await reaches(both,'나간 모임에',[],{code:A})
 // Broken lists are ignored.
 for(const codes of [[],[A,A],['SHORT'],['TENLETTERS'],[1],'PARTYAAA',Array.from({length:6},(_,i)=>'PARTYAA'+i)])say(both,{t:'parties',codes})
 await pause(500);assert.equal(sees(both,oldA)!.friend,false);assert.equal(sees(both,newB)!.friend,true)
 assert.ok(!sent.some(s=>s.includes('PARTY')),'codes never reach the database')
}))
test('the list of parties',()=>{
 let list=[{code:'FRESHAAA',tone:0,fresh:true}]as ReturnType<typeof readParties>
 list=addParty(list,A).list
 assert.deepEqual(list,[{code:A,tone:0}],'an empty new party makes room')
 for(const c of [B,C,'PARTYDDD','PARTYEEE'])list=addParty(list,c).list
 assert.equal(new Set(list.map(p=>p.tone)).size,5)
 assert.deepEqual(addParty(list,'PARTYFFF'),{list,ok:false})
 assert.ok(addParty(list,B).ok,'a party I am in is always fine')
 const less=leaveParty(list,B);assert.equal(addParty(less,'PARTYFFF').list.at(-1)!.tone,1)
 const last=leaveParty([{code:A,tone:3}],A);assert.equal(last.length,1);assert.ok(last[0].fresh&&last[0].code!==A)
 assert.equal(addParty(keepParty(last,last[0].code),A).list.length,2,'a shared party is kept')
 assert.deepEqual(readParties(JSON.stringify(list)),list)
 for(const bad of [null,'','{','{}','[1,null,{"code":"x"}]'])assert.deepEqual(readParties(bad),[])
 assert.equal(readParties(JSON.stringify([{code:A,tone:9},{code:A,tone:1},{code:B,tone:0}])).length,2)
 const seen=new Map<string,string>()
 for(let i=0;;i++){const c='AAAA'+String(i).padStart(4,'0'),o=seen.get(partyName(c));if(o){const l=[{code:o,tone:0},{code:c,tone:1}];assert.ok(partyLabel(c,l).startsWith(partyName(c)+' '));break}seen.set(partyName(c),c)}
})
