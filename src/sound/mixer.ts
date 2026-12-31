import {random} from '../festivalTiming'
// Everything is synthesised here. No samples are downloaded.
/** `output` carries the effects, `music` the songs, and `echo` adds a small room to the songs. */
export type Mixer={ctx:BaseAudioContext;master:GainNode;output:GainNode;music:GainNode;echo:AudioNode;noise:AudioBuffer}
export function buildMixer(ctx:BaseAudioContext):Mixer{
 const master=ctx.createGain(),output=ctx.createGain(),music=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 master.gain.value=.5
 limiter.threshold.value=-8;limiter.knee.value=6;limiter.ratio.value=10
 limiter.attack.value=.003;limiter.release.value=.19
 output.connect(master);music.connect(master);master.connect(limiter).connect(ctx.destination)
 const rng=random(600)
 const fill=(b:AudioBuffer,shape:(i:number)=>number)=>{
   for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(2*rng()-1)*shape(i/d.length)}
   return b
 }
 const noise=fill(ctx.createBuffer(1,Math.floor(ctx.sampleRate*2.2),ctx.sampleRate),()=>1)
 const echo=ctx.createConvolver(),wet=ctx.createGain()
 echo.buffer=fill(ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.2),ctx.sampleRate),q=>(1-q)**3.2)
 wet.gain.value=.3;echo.connect(wet).connect(music)
 return {ctx,master,output,music,echo,noise}
}
const quiet=.00001
/** A struck sound: a fast rise, then a fade to nothing. */
export function envelope(m:Mixer,at:number,volume:number,duration:number,to:AudioNode=m.output,attack=.006){
 const gain=m.ctx.createGain()
 // A gain starts at 1. Without this, the sample before `at` can slip through as a click.
 gain.gain.value=quiet
 gain.gain.setValueAtTime(quiet,at)
 gain.gain.linearRampToValueAtTime(Math.max(quiet,volume),at+attack)
 gain.gain.exponentialRampToValueAtTime(quiet,at+Math.max(duration,attack+.01))
 gain.connect(to)
 return gain
}
/** A held sound: it rises, stays, and lets go. */
export function hold(m:Mixer,at:number,volume:number,duration:number,attack:number,release:number,to:AudioNode=m.output){
 const gain=m.ctx.createGain()
 gain.gain.value=quiet
 gain.gain.setValueAtTime(quiet,at)
 gain.gain.linearRampToValueAtTime(volume,at+attack)
 gain.gain.setValueAtTime(volume,at+Math.max(attack,duration-release))
 gain.gain.linearRampToValueAtTime(quiet,at+Math.max(attack,duration-release)+release)
 gain.connect(to)
 return gain
}
/** One oscillator that slides from one pitch to another. */
export function tone(m:Mixer,to:AudioNode,at:number,duration:number,from:number,end=from,type:OscillatorType='sine',detune=0){
 const osc=m.ctx.createOscillator()
 osc.type=type;osc.detune.value=detune
 osc.frequency.setValueAtTime(from,at)
 if(end!==from)osc.frequency.exponentialRampToValueAtTime(end,at+duration*.9)
 osc.connect(to);osc.start(at);osc.stop(at+duration+.03)
 return osc
}
/** Filtered noise: snow, air, cloth and drums. */
export function rush(m:Mixer,to:AudioNode,at:number,duration:number,type:BiquadFilterType,from:number,end=from,q=.7){
 const source=m.ctx.createBufferSource(),filter=m.ctx.createBiquadFilter()
 source.buffer=m.noise;source.loop=true
 filter.type=type;filter.Q.value=q
 filter.frequency.setValueAtTime(from,at)
 if(end!==from)filter.frequency.exponentialRampToValueAtTime(end,at+duration)
 source.connect(filter).connect(to)
 source.start(at,Math.random()*1.9);source.stop(at+duration+.03)
}
export const pitch=(midi:number)=>440*2**((midi-69)/12)
