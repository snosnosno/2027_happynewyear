// The parties this visitor belongs to. They are kept in this browser, so
// opening another invite link adds a party instead of replacing the last one.
import {maxParties,partyCode,partyLength} from './model'
export function inviteCode(){
 return Array.from(crypto.getRandomValues(new Uint8Array(partyLength)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
}
// `fresh` marks the party made for a visitor who has none yet. Until it is
// shared or a friend arrives, joining another party simply takes its place.
export type Party={code:string;tone:number;fresh?:boolean}
const key='village27.parties'
export const tones=['#ffd273','#8fe3c4','#ffb3c1','#a9d3ff','#d9c2ff']
const moods=['반짝','포근','두근','살랑','폴짝','도란','몽글','소복','말랑','사뿐','방긋','달콤']
const things=['눈꽃','루돌프','코코아','눈사람','붕어빵','목도리','별사탕','종소리','벙어리장갑','썰매','양털','트리','호빵','군고구마','귤','초승달']
// Everyone in a party sees the same name, because it comes from the code.
export function partyName(code:string){
 let n=7
 for(const c of code)n=(n*31+c.charCodeAt(0))>>>0
 return moods[n%moods.length]+' '+things[Math.floor(n/moods.length)%things.length]
}
// Two of my parties can share a name by chance. The code then tells them apart.
export const partyLabel=(code:string,list:Party[])=>list.some(p=>p.code!==code&&partyName(p.code)===partyName(code))?partyName(code)+' '+code.slice(0,3):partyName(code)
const freshParty=():Party=>({code:inviteCode(),tone:0,fresh:true})
export function addParty(list:Party[],code:string):{list:Party[],ok:boolean}{
 if(list.some(p=>p.code===code))return {list:keepParty(list,code),ok:true}
 const base=list.filter(p=>!p.fresh)
 if(base.length>=maxParties)return {list,ok:false}
 const tone=tones.findIndex((_,i)=>!base.some(p=>p.tone===i))
 return {list:[...base,{code,tone}],ok:true}
}
export const keepParty=(list:Party[],code:string)=>list.map(p=>p.code===code?{code,tone:p.tone}:p)
export function leaveParty(list:Party[],code:string){
 const rest=list.filter(p=>p.code!==code)
 return rest.length?rest:[freshParty()]
}
export function readParties(text:string|null):Party[]{
 try{
   const list=JSON.parse(text||'[]')
   if(!Array.isArray(list))return []
   const found:Party[]=[]
   for(const p of list){
     if(typeof p?.code!=='string'||partyCode(p.code)!==p.code||found.some(o=>o.code===p.code)||found.length>=maxParties)continue
     const tone=tones[p.tone]&&!found.some(o=>o.tone===p.tone)?p.tone as number:tones.findIndex((_,i)=>!found.some(o=>o.tone===i))
     found.push({code:p.code,tone,...(p.fresh===true?{fresh:true}:{})})
   }
   return found
 }catch{return []}
}
// Null means this browser keeps nothing, so the list in memory is the only one.
export function storedParties(){
 try{const text=localStorage.getItem(key);return text===null?null:readParties(text)}catch{return null}
}
export function storeParties(list:Party[]){try{localStorage.setItem(key,JSON.stringify(list))}catch{}}
export const firstParties=(list:Party[])=>list.length?list:[freshParty()]
