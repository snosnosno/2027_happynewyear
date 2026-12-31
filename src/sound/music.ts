import {envelope,hold,pitch,rush,tone,type Mixer} from './mixer'
import type {Mood} from './mood'
/** [beat, midi note, length in beats] */
type Note=[number,number,number]
export type Bar={chord:number[];tune:Note[]}
const C=[48,60,64,67],Am=[45,57,60,64],F=[41,57,60,65],G=[43,59,62,67],Em=[40,59,64,67],Dm=[38,57,62,65]
const bar=(chord:number[],...tune:Note[]):Bar=>({chord,tune})
// The village waltz: an original tune in three. Every place plays it its own way.
const first=[
 bar(C,[0,76,1],[1,79,1],[2,84,1]),bar(Am,[0,83,1.5],[1.5,81,.5],[2,76,1]),
 bar(F,[0,77,1],[1,81,1],[2,84,1]),bar(G,[0,83,2],[2,79,1]),
 bar(C,[0,76,1],[1,79,1],[2,84,1]),bar(Em,[0,86,1.5],[1.5,83,.5],[2,79,1])
]
const half=[bar(F,[0,81,1],[1,84,.5],[1.5,81,.5],[2,77,1]),bar(G,[0,79,3])]
const close=[bar(Dm,[0,77,1],[1,74,.5],[1.5,77,.5],[2,71,1]),bar(C,[0,72,3])]
const middle=[
 bar(Am,[0,84,1.5],[1.5,83,.5],[2,81,1]),bar(Em,[0,83,1],[1,79,1],[2,76,1]),
 bar(F,[0,81,1.5],[1.5,79,.5],[2,77,1]),bar(C,[0,79,2],[2,76,1]),
 bar(Dm,[0,77,1],[1,81,1],[2,86,1]),bar(Am,[0,84,1],[1,81,1],[2,76,1]),
 bar(F,[0,77,1],[1,81,1],[2,84,1]),bar(G,[0,83,1],[1,86,1],[2,79,1])
]
export const waltz=[...first,...half,...first,...close,...middle,...first,...close]
// A bouncy tune in four for the minigames.
const run=[
 bar(C,[0,79,.5],[.5,76,.5],[1,79,.5],[1.5,84,1],[2.5,79,.5],[3,76,1]),
 bar(Am,[0,81,.5],[.5,76,.5],[1,81,.5],[1.5,84,1],[2.5,81,.5],[3,76,1]),
 bar(F,[0,81,.5],[.5,77,.5],[1,81,.5],[1.5,84,1],[2.5,86,.5],[3,84,1])
]
export const romp=[
 ...run,bar(G,[0,83,.5],[.5,79,.5],[1,83,.5],[1.5,86,1],[2.5,83,.5],[3,79,1]),
 ...run,bar(G,[0,83,.5],[.5,81,.5],[1,79,.5],[1.5,77,.5],[2,74,1],[3,79,1]),
 bar(Em,[0,83,1],[1,79,.5],[1.5,76,1],[2.5,79,.5],[3,83,1]),bar(Am,[0,84,1],[1,81,.5],[1.5,76,1],[2.5,81,.5],[3,84,1]),
 bar(Dm,[0,86,1],[1,81,.5],[1.5,77,1],[2.5,81,.5],[3,86,1]),bar(G,[0,83,.5],[.5,81,.5],[1,79,.5],[1.5,81,.5],[2,83,1],[3,86,1])
]
type Voice='box'|'glass'|'reed'|'flute'|'pluck'|'brass'
type Song={bars:Bar[];beats:number;tempo:number;lead:Voice;loud:number;up?:number
 pad?:number;bass?:number;chords?:Voice;chordLoud?:number;arp?:Voice;arpLoud?:number;second?:Voice;secondLoud?:number
 bells?:number;shaker?:number;wood?:number;kick?:number;snare?:number;clock?:boolean}
const three={bars:waltz,beats:3},four={bars:romp,beats:4}
export const songs:Record<Exclude<Mood,'hush'>,Song>={
 title:{...three,tempo:88,lead:'box',loud:.2,pad:.034},
 plaza:{...three,tempo:112,lead:'box',loud:.17,pad:.022,bass:.2,chords:'pluck',chordLoud:.045,bells:.02},
 rink:{...three,tempo:92,lead:'glass',loud:.16,pad:.03,arp:'box',arpLoud:.05},
 market:{...three,tempo:138,lead:'reed',loud:.07,up:-12,bass:.24,chords:'pluck',chordLoud:.07,shaker:.045,second:'box',secondLoud:.06},
 hill:{...three,tempo:76,lead:'flute',loud:.1,up:-12,pad:.036,arp:'pluck',arpLoud:.045},
 meadow:{...three,tempo:120,lead:'pluck',loud:.23,bass:.21,chords:'pluck',chordLoud:.045,wood:.05,second:'flute',secondLoud:.035},
 game:{...four,tempo:144,lead:'pluck',loud:.15,second:'box',secondLoud:.06,bass:.22,chords:'pluck',chordLoud:.045,shaker:.035,kick:.26,snare:.05},
 eve:{...three,tempo:120,lead:'box',loud:.12,pad:.04,bass:.18,clock:true,arp:'pluck',arpLoud:.05},
 feast:{...three,tempo:152,lead:'brass',loud:.055,up:-12,second:'box',secondLoud:.13,pad:.022,bass:.26,chords:'pluck',chordLoud:.06,bells:.035,kick:.28,snare:.045}
}
function voice(m:Mixer,kind:Voice,at:number,midi:number,length:number,loud:number){
 const hz=pitch(midi),to=m.ctx.createGain()
 to.connect(m.music);to.connect(m.echo)
 if(kind==='box'){
   tone(m,envelope(m,at,loud,1.7,to,.003),at,1.7,hz)
   tone(m,envelope(m,at,loud*.24,.5,to,.002),at,.5,hz*4.02)
   tone(m,envelope(m,at,loud*.1,.12,to,.001),at,.12,hz*9.1)
 }else if(kind==='glass'){
   tone(m,envelope(m,at,loud,2.4,to,.02),at,2.4,hz)
   tone(m,envelope(m,at,loud*.2,1.1,to,.008),at,1.1,hz*2.76)
 }else if(kind==='pluck'){
   const low=m.ctx.createBiquadFilter()
   low.type='lowpass';low.frequency.setValueAtTime(Math.min(9000,hz*7),at);low.frequency.exponentialRampToValueAtTime(hz*1.2,at+.3);low.connect(to)
   tone(m,envelope(m,at,loud,.55,low,.003),at,.55,hz,hz,'triangle')
   tone(m,envelope(m,at,loud*.25,.3,low,.002),at,.3,hz,hz,'sawtooth')
 }else if(kind==='flute'){
   const body=hold(m,at,loud,length,.07,.12,to),osc=tone(m,body,at,length+.15,hz)
   tone(m,hold(m,at,loud*.14,length,.09,.1,to),at,length+.15,hz*2)
   const sway=m.ctx.createOscillator(),depth=m.ctx.createGain()
   sway.frequency.value=5.1;depth.gain.setValueAtTime(0,at);depth.gain.linearRampToValueAtTime(hz*.007,at+.45)
   sway.connect(depth).connect(osc.frequency);sway.start(at);sway.stop(at+length+.2)
   rush(m,hold(m,at,loud*.09,length,.03,.1,to),at,length+.15,'bandpass',hz*2,hz*2,2)
 }else{
   // An accordion or a small brass band: two saws slightly out of tune.
   const low=m.ctx.createBiquadFilter(),body=hold(m,at,loud,length*.94,kind==='reed'?.03:.045,.06,low)
   low.type='lowpass';low.connect(to)
   low.frequency.setValueAtTime(kind==='reed'?2300:900,at);if(kind==='brass')low.frequency.linearRampToValueAtTime(2700,at+.09)
   for(const cents of [-7,7])tone(m,body,at,length+.1,hz,hz,'sawtooth',cents)
   if(kind==='brass')tone(m,body,at,length+.1,hz*2,hz*2,'sawtooth',3)
 }
}
function playBar(m:Mixer,song:Song,index:number,at:number,up:number){
 const beat=60/song.tempo,{chord,tune}=song.bars[index%song.bars.length],lift=(song.up??0)+up
 const strum=(b:number,loud:number)=>{for(const [i,n] of chord.slice(1).entries())voice(m,song.chords!,at+b*beat+i*.009,n+up,beat*.5,loud)}
 for(const [b,n,l] of tune){
   // A few milliseconds of looseness keep it from sounding like a machine.
   const t=at+b*beat+Math.random()*.008,loud=b===0?1:.86
   voice(m,song.lead,t,n+lift,l*beat,song.loud*loud)
   if(song.second)voice(m,song.second,t,n+up+(song.second==='box'?12:0),l*beat,song.secondLoud!*loud)
 }
 if(song.pad){
   const low=m.ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=950;low.connect(m.music);low.connect(m.echo)
   const long=song.beats*beat
   for(const n of chord.slice(1))for(const cents of [-5,6])tone(m,hold(m,at,song.pad,long+.35,.3,.45,low),at,long+.5,pitch(n+up),undefined,'triangle',cents)
 }
 if(song.bass){
   const low=(b:number,n:number)=>{const t=at+b*beat;tone(m,envelope(m,t,song.bass!,beat*1.1,m.music,.008),t,beat*1.1,pitch(n+up),undefined,'triangle')}
   low(0,chord[0]);if(song.beats===4)low(2,chord[0]+7)
 }
 if(song.chords)for(const b of song.beats===3?[1,2]:[.5,1.5,2.5,3.5])strum(b,song.chordLoud!)
 if(song.arp){const up3=[chord[1],chord[2],chord[3],chord[1]+12,chord[3],chord[2]];up3.forEach((n,i)=>voice(m,song.arp!,at+i*beat/2,n+up,beat*.5,song.arpLoud!))}
 for(let b=0;b<song.beats;b++){
   const t=at+b*beat,strong=b===0||(song.beats===4&&b===2)
   if(song.bells){rush(m,envelope(m,t,song.bells*(strong?1.4:.8),.13,m.music,.002),t,.13,'bandpass',7600,7600,3);tone(m,envelope(m,t,song.bells*.3,.1,m.music,.001),t,.1,5250)}
   if(song.shaker)for(const s of [0,.5])rush(m,envelope(m,t+s*beat,song.shaker*(s?.6:1),.06,m.music,.004),t+s*beat,.06,'highpass',6200)
   if(song.wood&&b)tone(m,envelope(m,t,song.wood,.07,m.music,.001),t,.07,b===1?920:760,b===1?860:710)
   if(song.kick&&strong)tone(m,envelope(m,t,song.kick,.19,m.music,.002),t,.19,125,48)
   if(song.snare&&!strong)rush(m,envelope(m,t,song.snare,.11,m.music,.002),t,.11,'bandpass',2300,1700,.8)
   if(song.clock)for(const s of [0,.5])tone(m,envelope(m,t+s*beat,.05,.04,m.music,.001),t+s*beat,.04,s?1500:1900)
 }
}
/** Plays whole bars ahead of time. A new mood starts at the next bar, so songs never collide. */
export function createMusic(m:Mixer){
 let mood:Mood='hush',index=0,next=0,up=0
 return {
   set(to:Mood,key:number){
     const t=m.ctx.currentTime
     if(to!==mood){
       // Waltz to waltz keeps its place in the tune. Everything else starts from the top.
       const same=mood!=='hush'&&to!=='hush'&&songs[mood].bars===songs[to].bars
       if(!same)index=0
       m.music.gain.cancelScheduledValues(t);m.music.gain.setTargetAtTime(to==='hush'?0:1,t,to==='hush'?.35:.05)
       if(mood==='hush')next=0
       mood=to
     }
     up=key
   },
   fill(until:number){
     if(mood==='hush')return
     if(next<m.ctx.currentTime)next=m.ctx.currentTime+.06
     while(next<until){
       const song=songs[mood]
       playBar(m,song,index++,next,up);next+=song.beats*60/song.tempo
     }
   }
 }
}
