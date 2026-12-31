// The show is a function of the shared clock. A late joiner gets exactly the
// same active shells as a player who has been here from the start.
export const fuse = 0.94
export const life = 2.36
export type Kind = 'bloom' | 'willow' | 'peony' | 'ring' | 'heart' | 'palm' | 'glitter' | 'sheep' | 'crown' | 'fan'
/** Placement: x from the centre in screen widths, y from the top and radius in screen heights, palette index. */
export type Spot = [x: number, y: number, r: number, color: number]
/** `slot` is a lane that no other shell uses at the same time. `last` is when the final ember goes out. */
export type Shell = { id: number; peak: number; last: number; kind: Kind; slot: number; spot?: Spot }

export function random(seed: number) {
  let n = seed | 0
  return () => {
    n = (n + 0x6d2b79f5) | 0
    let x = Math.imul(n ^ (n >>> 15), 1 | n)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

/** Embers of these kinds burn longer. The factor stretches the whole life of a shell. */
export const stretch = (kind: Kind) => kind === 'crown' ? 1.75 : kind === 'willow' || kind === 'sheep' ? 1.3 : 1
/** HAPPY NEW YEAR falls at about 16.5 seconds. The year takes its place. */
export const numerals = { enter: 16.1, leave: 21.6 }

type Cue = [peak: number, kind: Kind, spot?: Spot]
const rng = random(2027)
const cues: Cue[] = [
  // Midnight: a row of fountains, then the opening salvo beside the lettering.
  [.02, 'fan', [-.36, .58, .52, 4]], [.02, 'fan', [.36, .58, .52, 4]], [.1, 'fan', [0, .60, .56, 0]],
  [0, 'peony', [-.318, .155, .208, 0]], [.17, 'ring', [.318, .166, .201, 1]],
  [.55, 'glitter', [-.073, .23, .142, 2]], [.9, 'bloom', [.18, .30, .161, 4]],
  [1.16, 'heart', [-.37, .32, .126, 1]], [1.6, 'palm', [.41, .30, .13, 4]],
  [2, 'ring', [-.34, .13, .158, 3]], [2.22, 'peony', [.322, .14, .176, 1]],
  [2.58, 'glitter', [-.405, .324, .112, 2]],
]
const mix: Kind[] = ['bloom', 'ring', 'palm', 'glitter', 'peony', 'willow', 'heart', 'bloom', 'glitter', 'ring']
let turn = 0
function fill(from: number, to: number, gap: number, spread: number) {
  for (let t = from; t < to; t += gap + rng() * spread) cues.push([t, mix[turn++ % mix.length]])
}
fill(3, 15.4, .25, .13)
for (const t of [5.2, 9.2, 13.2]) cues.push([t, 'fan', [-.42, .58, .42, 4]], [t + .12, 'fan', [.42, .58, .42, 4]])
// The letters fall while fountains sweep across, then 2027 with this year's red sheep.
for (let i = 0; i < 5; i++) cues.push([15.9 + i * .14, 'fan', [-.4 + i * .2, .60, .46, i % 2 ? 1 : 4]])
cues.push(
  [17.5, 'sheep', [-.335, .235, .155, 1]], [17.9, 'heart', [.335, .20, .14, 1]],
  [19.7, 'sheep', [.335, .235, .155, 1]], [20.1, 'heart', [-.335, .20, .14, 5]],
)
fill(17.3, 21.4, .5, .2)
// The finale: a wall of gold behind every colour, and one crown over the whole village.
for (const t of [22.1, 23.2, 24.3]) for (const x of [-.34, 0, .34]) cues.push([t + Math.abs(x) * .4, 'fan', [x, .60, .52, x ? 4 : 1]])
cues.push(
  [22.3, 'crown', [-.29, .20, .25, 4]], [22.5, 'crown', [.29, .20, .25, 4]],
  [23.7, 'crown', [-.17, .17, .24, 4]], [23.9, 'crown', [.17, .17, .24, 4]],
  [25.5, 'crown', [0, .24, .40, 4]], [25.55, 'ring', [0, .24, .26, 1]],
)
fill(22.2, 25.1, .19, .06)
fill(27.3, 55, .37, .34)
fill(55.3, 59.4, .24, .05)
cues.push([57, 'crown', [-.27, .18, .24, 4]], [57.2, 'crown', [.27, .18, .24, 4]], [60, 'crown', [0, .22, .36, 4]])

const free: number[] = []
export const score: Shell[] = cues.sort((a, b) => a[0] - b[0]).map(([peak, kind, spot], id) => {
  const from = peak - fuse, last = peak + life * stretch(kind)
  let slot = free.findIndex(until => until < from)
  if (slot < 0) slot = free.length
  free[slot] = last
  return { id, peak, last, kind, slot, spot }
})
export const lanes = free.length

// The last five seconds: fountains that grow wider and taller with every number.
// They borrow lanes the opening salvo leaves empty, so the show itself stays as it was.
const swell: Spot[][] = [
  [[-.16, .60, .30, 4], [.16, .60, .30, 4]],
  [[-.27, .60, .35, 1], [.27, .60, .35, 1]],
  [[-.38, .59, .40, 4], [.38, .59, .40, 4]],
  [[-.40, .59, .45, 1], [0, .61, .42, 4], [.40, .59, .45, 1]],
  [[-.42, .58, .52, 4], [-.14, .61, .46, 1], [.14, .61, .46, 1], [.42, .58, .52, 4]],
]
const runUp: Shell[] = []
swell.forEach((spots, step) => {
  for (const spot of spots) {
    const peak = step - 5, last = peak + life
    const taken = new Set([...score.filter(s => s.peak - fuse <= last), ...runUp.filter(s => s.last >= peak)].map(s => s.slot))
    let slot = 0
    while (taken.has(slot)) slot++
    // Ids far from the score keep every shell of the show exactly as it was drawn before.
    if (slot < lanes) runUp.push({ id: 1e6 + runUp.length, peak, last, kind: 'fan', slot, spot })
  }
})
const encores: Kind[] = ['sheep', 'glitter', 'heart', 'crown', 'ring', 'palm']

export function eachShell(t: number, visit: (shell: Shell) => void) {
  if (t < -5 || !Number.isFinite(t)) return
  if (t < life) for (const shot of runUp) if (shot.peak <= t && shot.last >= t) visit(shot)
  if (t < 0) return
  for (const shot of t < 65 ? score : []) {
    if (shot.peak > t + fuse) break
    if (shot.last >= t) visit(shot)
  }
  if (t < 65) return
  const index = Math.floor((t - 65) / 8)
  const peak = 66 + index * 8, kind = encores[index % encores.length], last = peak + life * stretch(kind)
  if (t >= peak - fuse && t <= last) visit({ id: score.length + index, peak, last, kind, slot: 0 })
}
