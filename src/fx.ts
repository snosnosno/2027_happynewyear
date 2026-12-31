import { eachShell, fuse, random, type Shell } from './festivalTiming'
import { buildMixer, envelope, pitch, rush, tone, type Mixer } from './sound/mixer'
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
  ctx.onstatechange = report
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

function dropMixer() {
  const old = mixer
  mixer = undefined
  previous = undefined
  if (!old) return
  clearInterval(old.timer)
  old.master.gain.setTargetAtTime(0, old.ctx.currentTime, .007)
  setTimeout(() => {
    if (old.ctx.state !== 'closed') void old.ctx.close().catch(() => {})
  }, 60)
  report()
}

// An iPhone with its silent switch on mutes web sound unless the page says it plays media.
function session(type: 'auto' | 'playback') {
  const audio = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  try { if (audio && audio.type !== type) audio.type = type } catch {}
}

/** Music and effects can be on separately. Call this from a tap or a key press to be allowed to start. */
export function setSound(next: Choice) {
  choice = next
  if (!next.music && !next.effects) {
    dropMixer()
    session('auto')
    return
  }
  if (typeof AudioContext === 'undefined') return
  try {
    session('playback')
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

const watchers = new Set<() => void>()
/** Whether sound is really coming out, not only wanted. */
export const sounding = () => mixer?.ctx.state === 'running'
export function onSounding(tell: () => void) {
  watchers.add(tell)
  return () => { watchers.delete(tell) }
}
const report = () => { for (const tell of watchers) tell() }

let silentPress = true
/** True when the press being handled began in silence, so it should start sound rather than stop it. */
export const beganSilent = () => silentPress

/** Starts sound on the first tap, and again after a call or a switch of tabs. */
export function keepSound(read: () => Choice) {
  let tries = 0, clock = -1, checked = 0
  const wake = () => {
    const want = read()
    if (!(want.music || want.effects) || document.hidden) return
    const now = performance.now()
    if (sounding() && now - checked > 1000) {
      // After a phone call Safari can say "running" while its clock stands still.
      const time = mixer!.ctx.currentTime
      if (time === clock) dropMixer()
      clock = time
      checked = now
    }
    if (sounding()) { tries = 0; return }
    // A context that ignores several taps will not come back. Build a new one.
    if (mixer && ++tries > 6) { dropMixer(); tries = 0 }
    setSound(want)
  }
  const press = () => { silentPress = !sounding() }
  const key = () => { press(); wake() }
  const visible = () => {
    // Nobody wants a village singing from a pocket.
    if (document.hidden) void mixer?.ctx.suspend().catch(() => {})
    else if (mixer) wake()
  }
  // iPhones may refuse to start sound on pointerup alone, so touchend and click ask as well.
  const events = ['pointerup', 'touchend', 'click'] as const
  for (const e of events) window.addEventListener(e, wake, true)
  window.addEventListener('pointerdown', press, true)
  window.addEventListener('keydown', key, true)
  document.addEventListener('visibilitychange', visible)
  return () => {
    for (const e of events) window.removeEventListener(e, wake, true)
    window.removeEventListener('pointerdown', press, true)
    window.removeEventListener('keydown', key, true)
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

// The last 30 seconds, one call for each number. Everything is short, so a visitor
// who joins late or mutes halfway never hears a leftover.
function countSound(m: Mixer, left: number) {
  const t = m.ctx.currentTime + .005
  const drum = (at: number, volume: number, from: number, to: number, long: number) =>
    tone(m, envelope(m, at, volume, long), at, long, from, to)
  if (left > 10) {
    // A clock and a heartbeat that come closer.
    const near = (30 - left) / 19
    tone(m, envelope(m, t, .26 + .12 * near, .075, m.output, .002), t, .075, left % 2 ? 1500 : 1900, undefined, 'triangle')
    drum(t, .42 + .16 * near, 165, 62, .26)
    drum(t + .22, .26 + .12 * near, 140, 58, .22)
    if (left <= 20) tone(m, envelope(m, t + .5, .14 + .08 * near, .05, m.output, .002), t + .5, .05, 2300, undefined, 'triangle')
    if (left % 10 === 0) peal(m, false)
    return
  }
  peal(m, false)
  if (left > 5) {
    drum(t, .62, 180, 52, .42)
    drum(t + .5, .34, 150, 52, .26)
    return
  }
  // Five to one: a big drum, a brass chord one step higher each time, and a rush into the next number.
  const step = 5 - left
  drum(t, .62 + .04 * step, 150, 36, .85)
  rush(m, envelope(m, t, .3 + .03 * step, .5), t, .5, 'lowpass', 5200, 500)
  const root = 48 + [0, 2, 4, 5, 7][step]
  for (const [i, n] of [0, 7, 12, 16].entries())
    tone(m, envelope(m, t, .075, .62, m.output, .012), t, .6, pitch(root + n), undefined, 'sawtooth', i * 6 - 9)
  rush(m, envelope(m, t + .12, .08 + .035 * step, .87, m.output, .8), t + .12, .86, 'bandpass', 420, 2600 + 700 * step, 1.1)
  const hits = 2 + step * 2
  for (let i = 0; i < hits; i++) {
    const at = t + .5 + i * .48 / hits
    rush(m, envelope(m, at, .1 + .13 * i / hits, .07, m.output, .002), at, .07, 'highpass', 1500)
  }
}

// Midnight lands with one deep hit and a long cymbal under the great bell.
function strikeMidnight(m: Mixer) {
  const t = m.ctx.currentTime + .005
  tone(m, envelope(m, t, .8, 1.7), t, 1.7, 160, 30)
  rush(m, envelope(m, t, .3, 2.6), t, 2.6, 'highpass', 3000, 5200)
  peal(m, true)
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

// A fountain leaves the ground with a rush of air instead of a boom.
function lift(m: Mixer, id: number) {
  const t = m.ctx.currentTime + .01
  tone(m, envelope(m, t, .16, .2), t, .2, 120, 52)
  hiss(m, t, .9, .13, 2600 + id % 5 * 190)
}

// A thin whistle on the way up, for a few rockets only.
function whistle(m: Mixer, id: number) {
  const t = m.ctx.currentTime + .01
  tone(m, envelope(m, t, .022, fuse * .95, m.output, .25), t, fuse * .9, 900 + id % 7 * 60, 2300 + id % 5 * 130)
}

function burst(m: Mixer, { id, kind }: Shell) {
  const grand = kind === 'crown'
  const rng = random(id + 77)
  const t = m.ctx.currentTime + .07 + rng() * .12
  const strength = (.68 + rng() * .32) * (grand ? 1.3 : 1)
  const body = m.ctx.createOscillator()
  body.frequency.setValueAtTime((148 + 37 * rng()) * (grand ? .72 : 1), t)
  body.frequency.exponentialRampToValueAtTime(grand ? 33 : 45, t + (grand ? .34 : .21))
  body.connect(envelope(m, t, .29 * strength, grand ? 1.1 : .63))
  body.start(t)
  body.stop(t + (grand ? 1.12 : .65))
  hiss(m, t, .67, .32 * strength, 4200 + rng() * 1050)
  hiss(m, t + .06, 1.67, .28 * strength, 520)
  // Crackling embers. Glitter and crowns pop for longer, along with the picture.
  const crackle = kind === 'glitter' || grand
  for (let i = 0; i < (crackle ? 15 : 6); i++) {
    const wait = crackle ? .4 + rng() * (grand ? 2 : 1.2) : .13 + rng() * .62
    hiss(m, t + wait, .03 + rng() * (crackle ? .05 : .11), crackle ? .055 * (1 - wait / 3) : .038 * (1 - wait), (crackle ? 5200 : 4100) + rng() * 1020)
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

let struck = 1, struckAt = 0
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
  // A small clock correction can cross the same second twice. Strike it once.
  const again = tick === struck && performance.now() - struckAt < 600
  if (tick >= -30 && tick <= 0 && tick > start && !again) {
    struck = tick
    struckAt = performance.now()
    if (tick) countSound(m, -tick)
    else strikeMidnight(m)
  }
  // Shells that open together share their sound, so a volley stays clear on a small speaker.
  let booms = 0, lifts = 0
  if (t >= 0) eachShell(t, shot => {
    const rise = shot.peak - fuse
    if (shot.kind !== 'fan' && shot.id % 6 === 1 && rise > start && rise <= t) whistle(m, shot.id)
    if (shot.peak <= start || shot.peak > t) return
    if (shot.kind === 'fan') { if (!lifts++) lift(m, shot.id) }
    else if (booms++ < 2) burst(m, shot)
  })
}
