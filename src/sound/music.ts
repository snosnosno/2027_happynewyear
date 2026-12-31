import {envelope,hold,pitch,rush,tone,type Mixer} from './mixer'
import type {Mood} from './mood'
/** [beat, midi note, length in beats] */
type Note=[number,number,number]
export type Bar={chord:number[];tune:Note[]}
const C=[48,60,64,67],Am=[45,57,60,64],F=[41,57,60,65],G=[43,59,62,67],Em=[40,59,64,67],Dm=[38,57,62,65]
const bar=(chord:number[],...tune:Note[]):Bar=>({chord,tune})
const line=(chord:number[],...notes:[number,number][])=>{
 let at=0
 return bar(chord,...notes.map(([n,l]):Note=>{const note:Note=[at,n,l];at+=l;return note}))
}
// The village song: an original dance tune. Every place plays it its own way.
const verse=(end:Bar[])=>[
 line(C,[79,.75],[76,.75],[79,.5],[84,1],[83,.5],[81,.5]),line(G,[83,.75],[79,.75],[74,.5],[79,1.5],[79,.5]),
 line(Am,[81,.75],[76,.75],[81,.5],[84,1],[83,.5],[81,.5]),line(F,[81,.75],[84,.75],[81,.5],[79,1],[77,.5],[76,.5]),
 line(C,[79,.75],[76,.75],[79,.5],[84,1],[83,.5],[84,.5]),line(G,[86,.75],[83,.75],[79,.5],[83,1.5],[83,.5]),...end
]
const chorus=(end:Bar[])=>[
 line(Am,[88,1.5],[86,.5],[84,1],[81,1]),line(F,[84,1.5],[81,.5],[84,1],[86,1]),
 line(C,[88,1.5],[86,.5],[84,.5],[79,.5],[84,1]),line(G,[86,2.5],[83,.5],[86,1]),
 line(Am,[88,1.5],[91,.5],[88,1],[86,1]),line(F,[84,1.5],[86,.5],[88,1],[84,1]),...end
]
export const party=[
 ...verse([line(Am,[84,.75],[81,.75],[84,.5],[88,1],[86,.5],[84,.5]),line(F,[84,.75],[81,.75],[77,.5],[81,1],[79,1])]),
 ...verse([line(F,[84,.75],[81,.75],[84,.5],[88,1],[86,.5],[84,.5]),line(G,[86,.75],[83,.75],[86,.5],[86,.5],[86,.5],[88,1])]),
 ...chorus([line(G,[86,.75],[83,.75],[86,.5],[88,.75],[86,.75],[83,.5]),line(C,[84,1.5],[79,.5],[84,1],[86,1])]),
 ...chorus([line(G,[86,.75],[83,.75],[86,.5],[88,.75],[86,.75],[83,.5]),line(C,[84,3])])
]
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
 bar(Dm,[0,86,1],[1,81,.5],[1.5,77,1],[2.5,81,.5],[3,86,1]),bar(G,[0,83,.5],[.5,81,.5],[1,79,.5],[1.5,81,.5],[2,83,1],[3,86,1]),
 ...run,bar(G,[0,83,.5],[.5,86,.5],[1,83,.5],[1.5,79,.5],[2,83,.5],[2.5,86,.5],[3,88,1])
]
type Voice='box'|'glass'|'reed'|'flute'|'pluck'|'brass'|'synth'
type Song={bars:Bar[];tempo:number;lead:Voice;loud:number;up?:number;second?:Voice;secondLoud?:number
 arp?:Voice;arpLoud?:number;stab:number;bass:number;kick:number;clap:number;hat:number;bells?:number;clock?:boolean;roll?:boolean}
const beats=4
const beat={bars:party,stab:.03,bass:.2,kick:.4,clap:.11,hat:.045}
export const songs:Record<Exclude<Mood,'hush'>,Song>={
 title:{...beat,tempo:118,lead:'box',loud:.19,kick:.3,clap:.06,hat:.03,bells:.02},
 plaza:{...beat,tempo:126,lead:'synth',loud:.055,second:'box',secondLoud:.09,bells:.02},
 rink:{...beat,tempo:122,lead:'glass',loud:.15,second:'synth',secondLoud:.022,arp:'box',arpLoud:.05},
 market:{...beat,tempo:134,lead:'reed',loud:.075,up:-12,second:'box',secondLoud:.08},
 hill:{...beat,tempo:120,lead:'flute',loud:.12,arp:'pluck',arpLoud:.06},
 meadow:{...beat,tempo:130,lead:'pluck',loud:.22,second:'flute',secondLoud:.035,clap:.14},
 game:{...beat,bars:romp,tempo:152,lead:'synth',loud:.055,second:'box',secondLoud:.07},
 eve:{...beat,tempo:136,lead:'synth',loud:.05,arp:'pluck',arpLoud:.05,clock:true,roll:true},
 feast:{...beat,tempo:140,lead:'brass',loud:.06,second:'synth',secondLoud:.045,arp:'box',arpLoud:.045,kick:.46,clap:.15,bells:.035}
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
 }else if(kind==='synth'){
   // A bright festival lead: two saws and a filter that snaps open and shut.
   const low=m.ctx.createBiquadFilter(),body=hold(m,at,loud,length*.92,.006,.07,low)
   low.type='lowpass';low.Q.value=2;low.connect(to)
   low.frequency.setValueAtTime(6200,at);low.frequency.exponentialRampToValueAtTime(2300,at+.22)
   for(const cents of [-8,8])tone(m,body,at,length+.08,hz,hz,'sawtooth',cents)
 }else{
   // An accordion or a small brass band: two saws slightly out of tune.
   const low=m.ctx.createBiquadFilter(),body=hold(m,at,loud,length*.94,kind==='reed'?.03:.045,.06,low)
   low.type='lowpass';low.connect(to)
   low.frequency.setValueAtTime(kind==='reed'?2300:900,at);if(kind==='brass')low.frequency.linearRampToValueAtTime(2700,at+.09)
   for(const cents of [-7,7])tone(m,body,at,length+.1,hz,hz,'sawtooth',cents)
   if(kind==='brass')tone(m,body,at,length+.1,hz*2,hz*2,'sawtooth',3)
 }
}
type Drum='kick'|'clap'|'hat'|'open'|'crash'
// Drums are drawn into short buffers once, so a hit costs a phone almost nothing.
function drumKit(m:Mixer):Record<Drum,AudioBuffer>{
 const rate=m.ctx.sampleRate,noise=m.noise.getChannelData(0)
 const make=(long:number,draw:(t:number,i:number)=>number)=>{
   const b=m.ctx.createBuffer(1,Math.floor(long*rate),rate),d=b.getChannelData(0)
   for(let i=0;i<d.length;i++)d[i]=draw(i/rate,i)*Math.min(1,(d.length-i)/200)
   return b
 }
 // The difference between neighbours keeps only the bright part of the noise.
 const air=(i:number)=>(noise[i+2]-2*noise[i+1]+noise[i])*.4
 let low=0,band=0
 return {
   kick:make(.26,t=>Math.sin(Math.PI*2*(46*t+119*(1-Math.exp(-t*24))/24))*Math.exp(-t*15)*Math.min(1,t*600)),
   clap:make(.2,(t,i)=>{
     low+=.2*band;band+=.2*(noise[i]-low-.8*band)
     return band*1.5*(t<.024?Math.exp(-(t%.012)*230):Math.exp(-(t-.024)*30))
   }),
   hat:make(.05,(t,i)=>air(i)*Math.exp(-t*110)),
   open:make(.14,(t,i)=>air(i)*Math.exp(-t*34)),
   crash:make(1.4,(t,i)=>air(i)*Math.exp(-t*3.6))
 }
}
function playBar(m:Mixer,kit:Record<Drum,AudioBuffer>,song:Song,index:number,at:number,up:number){
 const beat=60/song.tempo,{chord,tune}=song.bars[index%song.bars.length],lift=(song.up??0)+up
 const on=(b:number)=>at+b*beat
 const strike=(drum:Drum,t:number,loud:number)=>{
   const source=m.ctx.createBufferSource(),gain=m.ctx.createGain()
   source.buffer=kit[drum];gain.gain.value=loud
   source.connect(gain).connect(m.music);source.start(t)
 }
 // Every eighth bar ends in a drum fill, and the next one opens with a crash.
 const fill=index%8===7,opening=index%8===0
 for(const [b,n,l] of tune){
   voice(m,song.lead,on(b),n+lift,l*beat,song.loud)
   if(song.second)voice(m,song.second,on(b),n+up,l*beat,song.secondLoud!)
 }
 // Chords answer the kick on every off-beat.
 for(const b of [.5,1.5,2.5,3.5]){
   const t=on(b),low=m.ctx.createBiquadFilter(),body=envelope(m,t,song.stab*1.35,beat*.6,low,.004)
   low.type='lowpass';low.frequency.setValueAtTime(3400,t);low.frequency.exponentialRampToValueAtTime(700,t+beat*.5);low.connect(m.music);low.connect(m.echo)
   chord.slice(1).forEach((n,i)=>tone(m,body,t,beat*.6,pitch(n+up),undefined,'sawtooth',i*9-9))
 }
 // A bass that jumps an octave on the off-beats.
 for(let i=0;i<beats*2;i++){
   const t=on(i/2),low=m.ctx.createBiquadFilter(),hz=pitch(chord[0]+up+(i%2?12:0))
   low.type='lowpass';low.frequency.setValueAtTime(hz*9,t);low.frequency.exponentialRampToValueAtTime(hz*2,t+.16);low.connect(m.music)
   tone(m,envelope(m,t,song.bass*(i%2?.8:.62),beat*.46,low,.005),t,beat*.46,hz,undefined,'sawtooth')
 }
 if(song.arp)for(let i=0;i<8;i++)voice(m,song.arp,on(i/2+.25),chord[1+i%3]+12+up,beat*.25,song.arpLoud!)
 for(let b=0;b<beats;b++){
   const t=on(b)
   strike('kick',t,song.kick)
   if(b%2)strike('clap',t,song.clap*2)
   strike('hat',on(b+.25),song.hat);strike('open',on(b+.5),song.hat*1.6);strike('hat',on(b+.75),song.hat)
   if(song.bells)for(const s of [0,.5])tone(m,envelope(m,t+s*beat,song.bells,.09,m.music,.001),t+s*beat,.09,5250)
   if(song.clock)tone(m,envelope(m,t,.06,.04,m.music,.001),t,.04,b%2?1500:1900)
 }
 if(opening)strike('crash',at,song.clap)
 if(fill||song.roll){
   const from=fill?2:3
   for(let b=from;b<beats;b+=.25)strike('clap',on(b),song.clap*(.6+1.1*(b-from)/(beats-from)))
 }
}
// Loud enough to follow on a phone speaker, with effects still on top.
const loudness=1.25
/** Plays whole bars ahead of time. A new mood starts at the next bar, so songs never collide. */
export function createMusic(m:Mixer){
 const kit=drumKit(m)
 let mood:Mood='hush',index=0,next=0,up=0
 return {
   set(to:Mood,key:number){
     const t=m.ctx.currentTime
     if(to!==mood){
       // The village song keeps its place in the tune between places. Everything else starts from the top.
       const same=mood!=='hush'&&to!=='hush'&&songs[mood].bars===songs[to].bars
       if(!same)index=0
       m.music.gain.cancelScheduledValues(t);m.music.gain.setTargetAtTime(to==='hush'?0:loudness,t,to==='hush'?.35:.05)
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
       playBar(m,kit,song,index++,next,up);next+=beats*60/song.tempo
     }
   }
 }
}
