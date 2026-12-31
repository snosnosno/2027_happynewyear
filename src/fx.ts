import { eachShell, random } from './festivalTiming'
import { buildMixer, envelope, type Mixer } from './sound/mixer'
import { createMusic } from './sound/music'
import { effects, startWind, type Effect } from './sound/effects'
import { placeMoods, type Mood } from './sound/mood'

// Browsers stay silent until the visitor first touches the page. No device or
// system volume changes. All events share the visual show's clock, even on replay.
export type Choice = { music: boolean; effects: boolean }
type Desk = Mixer & { ctx: AudioContext; song: ReturnType<typeof createMusic>; wind: (to: number) => void; timer: number }
let mixer: Desk | undefined
let previous: number | undefined
let choice: Choice = { music: false, effects: false }
let mood: Mood = 'title'
let newYear = false
const recent = new Map<Effect, number>()

function openMixer(): Desk {
  const ctx = new AudioContext()
  const m = buildMixer(ctx)
  const desk = { ...m, ctx, song: createMusic(m), wind: startWind(m), timer: 0 }
  // One bar is scheduled ahead, so a busy frame never leaves a gap.
  desk.timer = window.setInterval(() => {
    if (ctx.state !== 'running') return
    if (choice.music) desk.song.fill(ctx.currentTime + .45)
    if (choice.effects) wildlife()
  }, 120)
  return desk
}

const outdoors = () => placeMoods.includes(mood)
function tune(m: Desk) {
  // After midnight every song moves up a tone.
  m.song.set(choice.music ? mood : 'hush', newYear ? 2 : 0)
  m.output.gain.setTargetAtTime(choice.effects ? 1 : 0, m.ctx.currentTime, .02)
  m.wind(outdoors() ? 1 : mood === 'eve' ? .6 : 0)
}

// Small sounds of each place, a few times a minute and never on a beat.
function wildlife() {
  if (!outdoors()) return
  const chance = (perMinute: number) => Math.random() < perMinute * .12 / 60
  if (mood === 'market') { if (chance(26)) play('crackle', .8); if (chance(5)) play('sizzle', .4) }
  if (mood === 'hill' && chance(7)) play('chimes')
  if (mood === 'rink' && chance(5)) play('creak')
  if (mood === 'meadow') { if (newYear) { if (chance(14)) play('bleat', .5) } else if (chance(8)) play('snore') }
  if (mood === 'plaza' && newYear && chance(5)) play('bleat', .3)
}

/** Music and effects can be on separately. Call this from a tap or a key press to be allowed to start. */
export function setSound(next: Choice) {
  choice = next
  if (!next.music && !next.effects) {
    const old = mixer
    mixer = undefined
    previous = undefined
    if (old) {
      clearInterval(old.timer)
      old.master.gain.setTargetAtTime(0, old.ctx.currentTime, .007)
      setTimeout(() => {
        if (old.ctx.state !== 'closed') void old.ctx.close().catch(() => {})
      }, 60)
    }
    return
  }
  if (typeof AudioContext === 'undefined') return
  try {
    mixer ??= openMixer()
    tune(mixer)
    if (mixer.ctx.state !== 'running') void mixer.ctx.resume().catch(() => {})
  } catch {
    // WebAudio can be unavailable in a restricted embedded browser.
  }
}

export function setMood(next: Mood, after = false) {
  mood = next
  newYear = after
  if (mixer) tune(mixer)
}

/** Starts sound on the first tap, and again after a call or a switch of tabs. */
export function keepSound(read: () => Choice) {
  const wake = () => {
    const want = read()
    if ((want.music || want.effects) && !document.hidden && mixer?.ctx.state !== 'running') setSound(want)
  }
  const visible = () => {
    // Nobody wants a village singing from a pocket.
    if (document.hidden) void mixer?.ctx.suspend().catch(() => {})
    else if (mixer) wake()
  }
  const events = ['pointerup', 'keydown'] as const
  for (const e of events) window.addEventListener(e, wake, true)
  document.addEventListener('visibilitychange', visible)
  return () => {
    for (const e of events) window.removeEventListener(e, wake, true)
    document.removeEventListener('visibilitychange', visible)
  }
}

export function play(name: Effect, volume = 1) {
  const m = mixer
  if (!m || !choice.effects || volume < .02 || m.ctx.state !== 'running') return
  const stamp = performance.now()
  // A crowd doing the same thing at once stays one sound, not a roar.
  if (stamp - (recent.get(name) ?? -99) < 35) return
  recent.set(name, stamp)
  effects[name](m, m.ctx.currentTime + .005, Math.min(1.2, volume))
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
  if (!m || !choice.effects || m.ctx.state !== 'running') return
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
  if (m.ctx.state !== 'running' || !choice.effects) return
  // On a background-tab wake-up skip stale events instead of playing a pile
  // of missed fireworks. A backwards clock jump starts a fresh rehearsal.
  const start = prev === undefined || t < prev || t - prev > .65 ? t - .04 : prev
  const tick = Math.floor(t)
  if (tick >= -10 && tick <= 0 && tick > start) peal(m, tick === 0)
  if (t >= 0) eachShell(t, shot => {
    if (shot.peak > start && shot.peak <= t) burst(m, shot.id)
  })
}
