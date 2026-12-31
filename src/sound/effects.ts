import {envelope,hold,pitch,rush,tone,type Mixer} from './mixer'
// Each effect draws itself at time t with loudness v. Loudness 1 is right beside the listener.
type Draw=(m:Mixer,t:number,v:number)=>void
const vary=(n:number,by=.12)=>n*(1+(Math.random()*2-1)*by)
const ping=(m:Mixer,t:number,midi:number,v:number,long=.5)=>{
 tone(m,envelope(m,t,v,long,m.output,.003),t,long,pitch(midi));tone(m,envelope(m,t,v*.2,long*.3,m.output,.002),t,long*.3,pitch(midi)*4.02)
}
const thud=(m:Mixer,t:number,v:number,from:number,to:number,long:number)=>tone(m,envelope(m,t,v,long),t,long,from,to)
const puff=(m:Mixer,t:number,v:number,long:number,type:BiquadFilterType,from:number,to=from,q=.7,attack=.006)=>rush(m,envelope(m,t,v,long,m.output,attack),t,long,type,from,to,q)
const crunch=(m:Mixer,t:number,v:number)=>{
 puff(m,t,.36*v,.085,'bandpass',vary(1500),vary(820),.9)
 puff(m,t+.028,.2*v,.07,'bandpass',vary(3000),vary(1900),1.1)
}
const clap:Draw=(m,t,v)=>{for(const d of [0,.011])puff(m,t+d,.4*v,.085,'bandpass',vary(1450),1100,1.3,.001)}
const bleat=(m:Mixer,t:number,v:number,hz:number,long:number)=>{
 const mouth=m.ctx.createBiquadFilter(),shake=m.ctx.createOscillator(),depth=m.ctx.createGain()
 mouth.type='bandpass';mouth.Q.value=1.4;mouth.frequency.setValueAtTime(700,t);mouth.frequency.linearRampToValueAtTime(1350,t+.12);mouth.connect(m.output)
 const osc=tone(m,hold(m,t,.17*v,long,.05,.12,mouth),t,long+.1,hz,hz*.88,'sawtooth')
 shake.frequency.value=vary(8.5);depth.gain.value=hz*.05
 shake.connect(depth).connect(osc.frequency);shake.start(t);shake.stop(t+long+.1)
}
/** Shakes the pitch of a sounding tone by depth Hz. */
const wobble=(m:Mixer,osc:OscillatorNode,t:number,long:number,rate:number,depth:number)=>{
 const lfo=m.ctx.createOscillator(),amount=m.ctx.createGain()
 lfo.frequency.value=rate;amount.gain.value=depth;lfo.connect(amount).connect(osc.frequency);lfo.start(t);lfo.stop(t+long+.03)
}
// A startled "wah": the voice leaps up and tumbles down while the mouth opens and shuts.
const yelp=(m:Mixer,t:number,v:number,hz:number)=>{
 const mouth=m.ctx.createBiquadFilter()
 mouth.type='bandpass';mouth.Q.value=1.8;mouth.connect(m.output)
 mouth.frequency.setValueAtTime(600,t);mouth.frequency.linearRampToValueAtTime(1500,t+.09);mouth.frequency.linearRampToValueAtTime(520,t+.36)
 const osc=tone(m,hold(m,t,.26*v,.36,.02,.16,mouth),t,.4,hz,hz,'sawtooth')
 osc.frequency.linearRampToValueAtTime(hz*1.75,t+.08);osc.frequency.exponentialRampToValueAtTime(hz*.6,t+.37)
}
const table={
 step:(m,t,v)=>crunch(m,t,v),
 skate:(m,t,v)=>puff(m,t,.19*v,.19,'bandpass',vary(3600),vary(5200),2.2,.05),
 jump:(m,t,v)=>{tone(m,envelope(m,t,.085*v,.17),t,.17,vary(300,.05),620);crunch(m,t,v*.7)},
 land:(m,t,v)=>{thud(m,t,.17*v,130,62,.13);crunch(m,t,v*1.25)},
 wave:(m,t,v)=>{ping(m,t,79,.09*v,.35);ping(m,t+.11,84,.1*v,.55)},
 sit:(m,t,v)=>{puff(m,t,.13*v,.24,'lowpass',900,280);thud(m,t+.05,.11*v,150,85,.14)},
 lie:(m,t,v)=>{puff(m,t,.15*v,.5,'lowpass',1300,240,.7,.05);thud(m,t+.16,.11*v,120,64,.2)},
 dance:(m,t,v)=>[72,76,79,84,79,84].forEach((n,i)=>ping(m,t+i*.115,n,.075*v,.3)),
 pray:(m,t,v)=>{for(const [r,p,d] of [[1,.11,2.6],[2.02,.045,1.6],[2.98,.02,1]])tone(m,envelope(m,t,p*v,d),t,d,523*r)},
 clap:(m,t,v)=>{for(let i=0;i<9;i++)clap(m,t+.08+i*.32+Math.random()*.02,v*(i===8?.7:1))},
 // Snow squeaks as it is packed, then the arm whirls round faster and faster.
 scoop:(m,t,v)=>{
   crunch(m,t,v*1.2)
   for(const [d,hz] of [[.07,620],[.14,760],[.2,930]]){crunch(m,t+d,v*.6);tone(m,envelope(m,t+d,.075*v,.06),t+d,.06,vary(hz,.06),hz*1.5,'triangle')}
   for(const [d,p] of [[.25,.16],[.34,.22],[.42,.28]])puff(m,t+d,p*v,.1,'bandpass',500+d*1500,900+d*3400,1.6,.03)
 },
 // A pop out of the hand and a slide whistle that falls away with the ball.
 throw:(m,t,v)=>{
   puff(m,t,.42*v,.28,'bandpass',620,2800,1.3,.03)
   tone(m,envelope(m,t,.34*v,.09,m.output,.003),t,.09,vary(260),900)
   const hz=vary(1500,.1);wobble(m,tone(m,envelope(m,t+.05,.17*v,.62,m.output,.05),t+.05,.62,hz,hz*.36),t+.05,.62,11,hz*.03)
 },
 // A smack in the face, a yelp, a spring, then little birds round the head.
 bonk:(m,t,v)=>{
   thud(m,t,.42*v,260,58,.2);clap(m,t,v*.9);puff(m,t,.36*v,.24,'lowpass',4200,420);puff(m,t+.05,.1*v,.4,'highpass',3000)
   yelp(m,t+.05,v,vary(430,.22))
   const hz=vary(170,.12);wobble(m,tone(m,envelope(m,t+.12,.2*v,.62),t+.12,.62,hz,hz*2.1,'triangle'),t+.12,.62,17,hz*.34)
   for(let i=0;i<6;i++){const at=t+.55+i*.13+(i>2?.1:0),up=vary(2350,.1);tone(m,envelope(m,at,.05*v,.08),at,.08,up,up*1.4)}
 },
 splat:(m,t,v)=>{thud(m,t,.2*v,210,78,.11);puff(m,t,.23*v,.17,'lowpass',3600,520);puff(m,t+.05,.07*v,.28,'highpass',3300)},
 warp:(m,t,v)=>{puff(m,t,.1*v,.6,'bandpass',480,3800,1.2,.2);[72,79,84,91].forEach((n,i)=>ping(m,t+.1+i*.07,n,.05*v,.5))},
 tap:(m,t,v)=>{tone(m,envelope(m,t,.13*v,.07,m.output,.002),t,.07,920,690,'triangle')},
 send:(m,t,v)=>tone(m,envelope(m,t,.085*v,.12),t,.12,520,980),
 receive:(m,t,v)=>{ping(m,t,81,.075*v,.22);ping(m,t+.075,88,.065*v,.3)},
 notice:(m,t,v)=>ping(m,t,76,.075*v,.35),
 arrive:(m,t,v)=>[67,72,76,79].forEach((n,i)=>ping(m,t+i*.085,n,.07*v,.8)),
 shutter:(m,t,v)=>{for(const d of [0,.085]){puff(m,t+d,.17*v,.035,'highpass',2600,2600,.7,.001);thud(m,t+d,.08*v,420,210,.03)}},
 begin:(m,t,v)=>{ping(m,t,72,.09*v,.2);ping(m,t+.13,72,.09*v,.2);ping(m,t+.26,84,.12*v,.6)},
 tick:(m,t,v)=>{tone(m,envelope(m,t,.13*v,.04,m.output,.001),t,.04,1850,1450,'triangle')},
 sizzle:(m,t,v)=>{puff(m,t,.055*v,.65,'highpass',4600,6800,.7,.03);for(let i=0;i<4;i++)puff(m,t+.05+Math.random()*.45,.055*v,.02,'bandpass',vary(3200),undefined,3,.001)},
 brush:(m,t,v)=>puff(m,t,.34*v,.15,'bandpass',vary(2300),vary(4000),1.1,.03),
 glide:(m,t,v)=>{puff(m,t,.1*v,1.3,'bandpass',420,250,1.4,.08);thud(m,t,.1*v,170,105,.12)},
 knock:(m,t,v)=>{for(const [hz,p] of [[610,.15],[1390,.06],[245,.15]])tone(m,envelope(m,t,p*v,.12,m.output,.001),t,.12,vary(hz,.05))},
 swish:(m,t,v)=>puff(m,t,.15*v,.32,'bandpass',vary(1500),vary(2600),.9,.1),
 lift:(m,t,v)=>{puff(m,t,.12*v,.55,'bandpass',500,3300,1.1,.14);tone(m,envelope(m,t,.07*v,.42),t,.42,390,1050)},
 hop:(m,t,v)=>tone(m,envelope(m,t,.1*v,.13),t,.13,vary(380,.04),760),
 crash:(m,t,v)=>{thud(m,t,.32*v,150,42,.36);puff(m,t,.25*v,.4,'lowpass',2600,300);puff(m,t+.03,.09*v,.5,'highpass',3000)},
 smash:(m,t,v)=>{thud(m,t,.2*v,190,70,.14);for(let i=0;i<4;i++)puff(m,t+i*.03,.12*v,.07,'bandpass',vary(1100,.4),undefined,2.5,.001)},
 cheer:(m,t,v)=>{[72,76,79].forEach((n,i)=>ping(m,t+i*.1,n,.09*v,.3));for(const n of [72,76,79,84])ping(m,t+.32,n,.08*v,1.3)},
 almost:(m,t,v)=>{ping(m,t,72,.09*v,.3);ping(m,t+.17,69,.09*v,.3);ping(m,t+.34,67,.09*v,.7)},
 bleat:(m,t,v)=>bleat(m,t,v,vary(330,.15),vary(.55,.2)),
 lamb:(m,t,v)=>bleat(m,t,v,vary(520,.08),.38),
 snore:(m,t,v)=>puff(m,t,.1*v,1.2,'lowpass',240,420,2,.6),
 crackle:(m,t,v)=>{for(let i=0;i<3;i++)puff(m,t+Math.random()*.4,.2*v,.022,'bandpass',vary(2300,.4),undefined,4,.001)},
 chimes:(m,t,v)=>[84,91,88,96].forEach(n=>ping(m,t+Math.random()*.9,n,.024*v,1.8)),
 creak:(m,t,v)=>tone(m,envelope(m,t,.03*v,.7,m.output,.2),t,.7,vary(210),vary(150))
} satisfies Record<string,Draw>
export type Effect=keyof typeof table
export const effects=table as Record<Effect,Draw>
/** A soft winter wind that rises and falls for as long as the visitor is in the village. */
export function startWind(m:Mixer){
 const source=m.ctx.createBufferSource(),low=m.ctx.createBiquadFilter(),gain=m.ctx.createGain(),level=m.ctx.createGain()
 source.buffer=m.noise;source.loop=true
 low.type='lowpass';low.frequency.value=430;low.Q.value=1.6;gain.gain.value=.05;level.gain.value=0
 for(const [rate,to,depth] of [[.07,gain.gain,.022],[.11,low.frequency,170]] as [number,AudioParam,number][]){
   const slow=m.ctx.createOscillator(),amount=m.ctx.createGain()
   slow.frequency.value=rate;amount.gain.value=depth;slow.connect(amount).connect(to);slow.start()
 }
 source.connect(low).connect(gain).connect(level).connect(m.output);source.start()
 return (to:number)=>level.gain.setTargetAtTime(to,m.ctx.currentTime,.8)
}
