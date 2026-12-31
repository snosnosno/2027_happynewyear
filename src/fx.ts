import { eachShell, random } from './festivalTiming'

// Sound is strictly opt-in. No device or system volume changes and no
// remote samples. All events share the visual show's clock, even on replay.
type Mixer = { ctx: AudioContext; output: GainNode; noise: AudioBuffer }
let mixer: Mixer | undefined
let previous: number | undefined

function openMixer(): Mixer {
  const ctx = new AudioContext()
  const output = ctx.createGain()
  output.gain.value = 0.50
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -8
  limiter.knee.value = 6
  limiter.ratio.value = 10
  limiter.attack.value = .003
  limiter.release.value = .19
  output.connect(limiter).connect(ctx.destination)
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2.2), ctx.sampleRate)
  const samples = noise.getChannelData(0)
  const rng = random(600)
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * rng() - 1
  return { ctx, output, noise }
}

export function enableSound(on: boolean) {
  if (!on) {
    const old = mixer
    mixer = undefined
    previous = undefined
    if (old) {
      old.output.gain.setTargetAtTime(0, old.ctx.currentTime, .007)
      setTimeout(() => {
        if (old.ctx.state !== 'closed') void old.ctx.close().catch(() => {})
      }, 60)
    }
    return
  }
  if (typeof AudioContext === 'undefined') return
  try {
    mixer ??= openMixer()
    if (mixer.ctx.state !== 'running') void mixer.ctx.resume().catch(() => {})
  } catch {
    // WebAudio can be unavailable in a restricted embedded browser.
  }
}

function envelope(m: Mixer, at: number, volume: number, duration: number) {
  const gain = m.ctx.createGain()
  gain.gain.setValueAtTime(.00001, at)
  gain.gain.linearRampToValueAtTime(volume, at + .006)
  gain.gain.exponentialRampToValueAtTime(.00001, at + duration)
  gain.connect(m.output)
  return gain
}

function peal(m: Mixer, midnight: boolean) {
  const t = m.ctx.currentTime + .005
  const rate = midnight ? 258 : 830
  const length = midnight ? 6.5 : 1.27
  // Inharmonic partials and unequal decay times model one struck bell.
  const partials = [
    [1, .18, 1], [2.03, .077, .74], [2.71, .034, .51],
    [4.18, .022, .32], [5.47, .016, .21],
  ]
  for (const [ratio, power, decay] of partials) {
    const osc = m.ctx.createOscillator()
    osc.frequency.value = rate * ratio
    osc.connect(envelope(m, t, power * (midnight ? 1.55 : .8), length * decay))
    osc.start(t)
    osc.stop(t + length * decay + .01)
  }
}

function hiss(m: Mixer, at: number, duration: number, volume: number, hz: number) {
  const source = m.ctx.createBufferSource()
  source.buffer = m.noise
  const filter = m.ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(hz, at)
  filter.frequency.exponentialRampToValueAtTime(hz * .18, at + duration)
  source.connect(filter).connect(envelope(m, at, volume, duration))
  source.start(at, .29 * (hz % 13) / 13, duration)
}

function burst(m: Mixer, id: number) {
  const rng = random(id + 77)
  const t = m.ctx.currentTime + .07 + rng() * .12
  const strength = .68 + rng() * .32
  const body = m.ctx.createOscillator()
  body.frequency.setValueAtTime(148 + 37 * rng(), t)
  body.frequency.exponentialRampToValueAtTime(45, t + .21)
  body.connect(envelope(m, t, .29 * strength, .63))
  body.start(t)
  body.stop(t + .65)
  hiss(m, t, .67, .32 * strength, 4200 + rng() * 1050)
  hiss(m, t + .06, 1.67, .28 * strength, 520)
  for (let i = 0; i < 6; i++) {
    const wait = .13 + rng() * .62
    hiss(m, t + wait, .054 + rng() * .11, .038 * (1 - wait), 4100 + rng() * 1020)
  }
}

// Short feedback for the minigames: a rising ding or a soft thud. A streak
// climbs a pentatonic scale, one step for each success in a row.
const ladder = [0, 2, 4, 7, 9, 12, 14, 16, 19]
export function chime(good: boolean, streak = 0) {
  const m = mixer
  if (!m || m.ctx.state !== 'running') return
  const t = m.ctx.currentTime + .005
  const lift = good ? 2 ** (ladder[Math.max(0, Math.min(ladder.length - 1, Math.floor(streak)))] / 12) : 1
  const osc = m.ctx.createOscillator()
  osc.frequency.setValueAtTime(good ? 784 * lift : 190, t)
  osc.frequency.exponentialRampToValueAtTime(good ? 1175 * lift : 95, t + .09)
  osc.connect(envelope(m, t, good ? .12 : .2, .22))
  osc.start(t)
  osc.stop(t + .24)
}

export function tickSound(secondsFromMidnight: number) {
  const m = mixer
  if (!m || !Number.isFinite(secondsFromMidnight)) return
  const t = secondsFromMidnight
  const prev = previous
  previous = t
  if (m.ctx.state !== 'running') return
  // On a background-tab wake-up skip stale events instead of playing a pile
  // of missed fireworks. A backwards clock jump starts a fresh rehearsal.
  const start = prev === undefined || t < prev || t - prev > .65 ? t - .04 : prev
  const tick = Math.floor(t)
  if (tick >= -10 && tick <= 0 && tick > start) peal(m, tick === 0)
  if (t >= 0) eachShell(t, shot => {
    if (shot.peak > start && shot.peak <= t) burst(m, shot.id)
  })
}
