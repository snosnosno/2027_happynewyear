export type Profile = { name:string; body:number; hat:number; coat:number; face:number }
export type Position = { x:number; z:number; a:number; h:number; wave:boolean; act:number }
export type Player = Profile & Position & { id:string; friend:boolean; follow?:boolean; shared?:number; parties?:string[] }
// Index 0 means no action. The id is sent to other visitors, so only append.
// Actions without a length hold until the visitor moves or picks them again.
export const actions:{name:string;emoji:string;length?:number;hidden?:boolean}[]=[
 {name:'',emoji:''},
 {name:'인사',emoji:'👋',length:2300},
 {name:'앉기',emoji:'🪑'},
 {name:'눕기',emoji:'💤'},
 {name:'춤추기',emoji:'🎵'},
 {name:'기도하기',emoji:'🙏'},
 {name:'박수치기',emoji:'👏',length:3200},
 {name:'눈 던지기',emoji:'❄️',length:950,hidden:true},
 {name:'눈 맞기',emoji:'💥',length:1500,hidden:true}
]
export const validAction=(n:unknown):n is number=>Number.isInteger(n)&&(n as number)>0&&(n as number)<actions.length
export const throwing=7,struck=8
// Full snapshots stay independent so dropped frames and reconnects need no history.
// The last number is sent only to visitors who can join several parties. Bit n
// says that this player is also in the n-th party of the visitor's own list.
type CompactPlayer = [string,string,number,number,number,number,number,number,number,number,number,number?]
export const readAction=(p:{act?:unknown;wave?:unknown})=>validAction(p.act)?p.act:p.wave===true?1:0
export function packPlayer(p:Player):CompactPlayer{
 // Bit 0 keeps waves visible to tabs opened before the other actions existed.
 const act=readAction(p)
 const flags=(act===1?1:0)|(p.friend?2:0)|(p.friend&&p.follow?4:0)|(act<<3)
 return [p.id,p.name,p.body,p.hat,p.coat,p.face,p.x,p.z,p.h,p.a,flags]
}
export function unpackPlayer(data:CompactPlayer|Player):Player{
 if(!Array.isArray(data))return {...data,act:readAction(data)}
 const [id,name,body,hat,coat,face,x,z,h,a,flags,shared]=data
 return {shared,id,name,body,hat,coat,face,x,z,h,a,wave:!!(flags&1),act:readAction({act:flags>>3,wave:!!(flags&1)}),friend:!!(flags&2),follow:!!(flags&4)}
}
// A party code has 8 characters. Codes with 10 opened private rooms, which are
// gone: their links now lead to the party named by the first 8 characters. The
// server still keeps tabs opened before that apart until they are refreshed.
export const partyLength=8,roomLength=10,maxParties=5
export const validCode=(s:unknown):s is string=>typeof s==='string'&&/^(?:[A-Z0-9]{8}|[A-Z0-9]{10})$/.test(s)
export const validParties=(v:unknown):v is string[]=>Array.isArray(v)&&v.length>0&&v.length<=maxParties&&new Set(v).size===v.length&&v.every(s=>validCode(s)&&s.length===partyLength)
export const partyCode=(s:unknown)=>validCode(s)?s.slice(0,partyLength):''
export const isRoom=(code:string)=>code.length===roomLength
export type Message = {id:string;from:string; name:string; text:string; party:boolean; at:number; code?:string}
export const midnight=Date.UTC(2026,11,31,15,0,0)
export const catalogs:string[][]=[
 ['루이','테오','도윤','겨울','소라','로지'],
 ['눈토끼','치즈 고양이','여우','북극곰','펭귄','순록'],
 ['코코아 잔','선물 상자','트리','금방울','진저브레드','양말'],
 ['빨간 비니','산타 모자','초록 베레모','군밤 모자','별 실크햇','눈꽃 버킷햇'],
 ['노란 떡볶이 코트','숲빛 코트','산타 코트','눈꽃 니트','라일락 패딩','별밤 턱시도'],
 ['미소','활짝','윙크','까르르','깜짝','하트 눈']
]
const letters=new Intl.Segmenter('ko',{granularity:'grapheme'})
export const nameLength=(s:string)=>Array.from(letters.segment(s.trim())).length
export const validName=(s:string)=>s.length<512&&nameLength(s)>=2&&nameLength(s)<=10&&!/[\p{Cc}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u.test(s)&&/[^\p{Cf}\s]/u.test(s)
export const validProfile=(p:Profile)=> p && typeof p.name==='string' && validName(p.name) && [p.body,p.hat,p.coat,p.face].every((x,i)=>Number.isInteger(x)&&x>=0&&x<(i?6:18))
export const lookKey=(p:Profile)=>[p.body,p.hat,p.coat,p.face].join(':')
export const initial:Profile={name:'눈송이',body:6,hat:0,coat:0,face:1}
export const spawn:Position={x:0,z:8,a:Math.PI,h:0,wave:false,act:0}
export const places=[
 {name:'시계탑 광장', x:0,z:8},
 {name:'별빛 빙판',x:-20,z:-19},
 {name:'겨울 장터',x:-20,z:14},
 {name:'소원 언덕',x:20,z:-18},
 {name:'양떼 들판',x:20,z:14}
]
export function distance(a:Pick<Position,'x'|'z'>,b:Pick<Position,'x'|'z'>) {return Math.hypot(a.x-b.x,a.z-b.z)}
export const timeText=(ms:number)=>{
 if(ms<=0)return '2027'
 const s=Math.ceil(ms/1000)
 return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(t=>String(t).padStart(2,'0')).join(':')
}
