import * as THREE from 'three'
import { eachShell, fuse, lanes, numerals, random, stretch, type Kind, type Shell, type Spot } from './festivalTiming'

// A single program shared by all shells. The velocity, drag, residual heat
// and particle age are evaluated on the GPU, including the trailing embers.
const burstVertex = /* glsl */ `
  attribute vec4 detail;
  uniform vec3 tint;
  uniform vec3 accent;
  uniform vec3 anchor;
  uniform vec2 aim;
  uniform float age;
  uniform float radius;
  uniform float variation;
  uniform float style;
  uniform float pixels;
  uniform float aspect;
  varying vec4 light;
  varying float flare;

  void main(){
    float tail = detail.x;
    float phase = detail.y + variation;
    float spice = detail.z;
    float type = detail.w;
    float t = age;
    float scale = 2.0 * anchor.z / projectionMatrix[1][1];
    vec3 base = vec3(anchor.x * aspect, 0.5 - anchor.y, 0.) * scale;
    base.z -= anchor.z;
    vec3 p = base;
    // Accent sparks carry a second colour: a ring, a core or the face of a sheep.
    float second = step(.1, type) * step(type, .4);
    vec3 own = mix(tint, accent, second);
    vec3 col = own;
    float intensity = 1.0;
    float size = 1.0;
    flare = 0.;

    if (type < 0.5) {
      // Sample the motion at successively earlier times for long curved tails.
      // Styles: 0 bloom, 1 willow, 2 peony, 3 glitter, 4 drawn shape, 5 palm, 6 fountain, 7 crown.
      bool willow = style > .5 && style < 1.5, peony = style > 1.5 && style < 2.5, glitter = style > 2.5 && style < 3.5;
      bool shape = style > 3.5 && style < 4.5, palm = style > 4.5 && style < 5.5, fan = style > 5.5 && style < 6.5, crown = style > 6.5;
      float reach = shape ? .12 : palm || crown ? .62 + .3 * spice : .41 + .36 * spice;
      float trail = tail * min(t * .90, reach);
      float a = max(t - trail, 0.);
      vec3 v = position;
      if (peony) {
        // A peony with dense filaments and a contrasting outer corona.
        v.xy *= .82 + .18 * step(.43, spice);
      } else if (willow || palm || crown) {
        // A sweeping willow.
        v.y = .66 * v.y + .28;
        v.x *= 1.06;
      }
      float expansion = 1.0 - exp(-2.35 * a);
      vec3 shift = v * expansion;
      float weight = shape ? .035 : fan ? .30 : palm ? .24 : crown ? .22 : willow ? .28 : .155;
      shift.xy += vec2(shape ? 0. : .029, -weight) * a * a;
      shift.xy += (shape ? .012 : .055) * tail * tail * vec2(sin(31. * phase + tail * 99.), cos(phase * 44. - tail * 33.));
      p += shift * radius * scale;
      float pulse = .52 + .48 * sin(phase * 317. + a * 18. + tail * 62.);
      float twinkle = mix(.42, 1.1, pulse);
      float heat = 1. - smoothstep(.58 + spice * .40, 1.4 + spice * .96, t);
      float core = 1. - step(.0001, tail);
      intensity = heat * mix(.58, 1.26, core) * twinkle * pow(1.0 - tail, 1.4);
      if (style < .5) own = mix(own, mix(accent, tint, second), smoothstep(.55, .85, t));
      col = mix(own, vec3(1.,.40,.07), shape ? 0. : smoothstep(.6, 1.8, t) * .72);
      col = mix(col, vec3(1.,.94,.75), core * (shape ? .08 : .16) + .5 * exp(-9. * t));
      if (peony && spice < .30) col = vec3(1.,.62,.13);
      size = (6.2 + 7. * core + 3.5 * spice) * (1. - .55 * tail) * (.8 + .4 * pulse);
      intensity *= (crown ? 2.3 : 1.9) * smoothstep(.015, .10, t);
      if (glitter || crown) {
        // Embers that pop white, each at its own moment, as the colour dies away.
        float pop = step(.80, fract(sin(floor(t * 15. + phase * 9.) * 12.99 + phase * 78.2 + tail * 37.7) * 437.5));
        float late = smoothstep(.45, .8, t) * (1. - smoothstep(1.5 + .4 * spice, 2.3, t));
        intensity = mix(intensity, intensity * .55 + pop * 1.5, late * (glitter ? 1. : .4) * (1. - tail));
        col = mix(col, vec3(1.,.97,.86), pop * late);
        size *= 1. + .5 * pop * late;
      }
      if (shape) { intensity = 1.5 * heat * (1. - tail) * (.75 + .25 * pulse) * smoothstep(.015, .1, t); size = 15. * (1. - .5 * tail); }
      if (palm) size *= 1.5;
      if (fan) { intensity *= 1.3 * smoothstep(-.02, .12, a); }
    } else if (type < 1.5) {
      // The initial flash and a softer halo of lingering coloured smoke.
      size = (190. + 330. * min(1., max(0., t))) * min(1.3, radius / .19) * (style > 5.5 && style < 6.5 ? .45 : 1.);
      intensity = .52 * exp(-max(t,0.) * 13.) + .21 * (1. - smoothstep(.1,1.7,t));
      flare = 1.;
    } else {
      // Rocket and its tapered tail. Let the heat die off after ignition.
      float a = t - .35 * tail;
      float r = clamp(1.0 + a / ${fuse}, 0.0, 1.0);
      float curve = r * (1.6 - .6 * r);
      p.xy += vec2(aim.x * aspect, anchor.y - aim.y) * (1. - curve) * scale;
      p.x += .0015 * sin(phase * 92. + r * 41.) * tail * scale;
      col = mix(tint, vec3(1.,.86,.41),.8);
      intensity = (1. - tail) * (.21 + .49 * spice) * smoothstep(0.,.27,r) * (1.-smoothstep(-.02,.055,a));
      size = tail < .002 ? 18.0 : 5.6;
    }
    gl_Position = projectionMatrix * vec4(p, 1.);
    gl_PointSize = clamp(size * pixels / 880., 1.4, 510.);
    light = vec4(col, intensity);
  }
`

const glowFragment = /* glsl */ `
  varying vec4 light;
  varying float flare;
  void main() {
    vec2 uv = gl_PointCoord * 2. - 1.;
    float d = dot(uv,uv);
    if(d>1.) discard;
    float v = exp(-d*4.6) * .38 + exp(-d*19.);
    if (flare > .5) v = exp(-d * 5.) * .41 + exp(-d*175.) * 1.6;
    gl_FragColor = vec4(light.rgb, min(1., light.a * v));
    #include <colorspace_fragment>
  }
`

type Ray = { v: [number, number, number]; second?: boolean }

/** One buffer: the flash first, then every spark with its tail. A shorter draw range keeps the first rays. */
function sparks(rays: Ray[], tail: number, seed: number) {
  const rng = random(seed)
  const vectors = [0, 0, 0], details = [0, 0, 0, 1]
  for (const { v, second } of rays) {
    const phase = rng(), spice = rng()
    for (let j = 0; j < tail; j++) {
      vectors.push(...v)
      details.push((j / tail) ** 1.52, phase, spice, second ? .25 : 0)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(vectors, 3))
  g.setAttribute('detail', new THREE.Float32BufferAttribute(details, 4))
  return { g, rays: rays.length, tail }
}

function shellGeometry() {
  const rng = random(705)
  const list = (n: number, make: (i: number) => Ray) => Array.from({ length: n }, (_, i) => make(i))
  // Unit sphere, evenly distributed into a golden angle spiral. The outer
  // ring uses fewer deep sparks to balance the projected centre density.
  const ball = (i: number, size = 1): Ray => {
    const az = 2.39996323 * i + rng() * .096
    const z = rng() * 2 - 1
    const r = Math.sqrt(1 - z * z) * (.81 + rng() * .25) * size
    return { v: [r * Math.sin(az), r * Math.cos(az), z * .65 * size] }
  }
  // A small ball inside a tilted hoop.
  const saturn = list(104, i => {
    if (i % 2) return { ...ball(i, .62), second: true }
    const a = i / 104 * Math.PI * 2, x = 1.22 * Math.cos(a), y = .40 * Math.sin(a)
    return { v: [x * .94 - y * .34, x * .34 + y * .94, Math.sin(a) * .5] }
  })
  const heart = list(84, i => {
    const inner = i % 3 === 2
    const a = i / 84 * Math.PI * 2, s = inner ? .034 : .062
    return { v: [16 * Math.sin(a) ** 3 * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2) * s, 0], second: inner }
  })
  // The red sheep of 2027: curly wool in the tint, face and horns in the accent.
  const sheep: Ray[] = []
  const arc = (n: number, x: number, y: number, rx: number, ry: number, second: boolean, from = 0, to = 1) => {
    for (let i = 0; i < n; i++) {
      const a = (from + (to - from) * i / n) * Math.PI * 2
      sheep.push({ v: [x + rx * Math.cos(a), y + ry * Math.sin(a), 0], second })
    }
  }
  // Curls of wool all round, except at the chin.
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (.5 + (i - 3.5) * .2)
    arc(9, .98 * Math.cos(a), .86 * Math.sin(a), .30, .28, false, a / Math.PI / 2 - .29, a / Math.PI / 2 + .29)
  }
  // A long face that narrows to the muzzle, two eyes and a nose.
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, y = Math.sin(a)
    sheep.push({ v: [(.36 + .08 * y) * Math.cos(a), -.22 + .52 * y, 0], second: true })
  }
  for (const side of [-1, 1]) {
    arc(5, .17 * side, -.08, .05, .07, true)
    sheep.push({ v: [.07 * side, -.46, 0], second: true })
    // Horns curl out and round.
    for (let i = 0; i < 20; i++) {
      const u = i / 20, a = Math.PI * (.75 - 2.5 * u), q = .30 * (1 - .68 * u)
      sheep.push({ v: [side * (.66 + q * Math.cos(a)), .06 + q * Math.sin(a), 0], second: true })
    }
  }

  const shapes = {
    ball: sparks(list(126, i => ball(i)), 20, 1),
    glitter: sparks(list(132, i => ball(i)), 11, 2),
    ring: sparks(saturn, 13, 3),
    heart: sparks(heart, 6, 4),
    sheep: sparks(sheep, 5, 5),
    // Few, heavy arms, each a bundle of three.
    palm: sparks(list(48, i => {
      const a = (i % 16) / 16 * Math.PI * 2 + rng() * .05, r = .82 + .26 * ((i % 16) * .618 % 1)
      return { v: [r * Math.sin(a) + rng() * .05, r * Math.cos(a) + rng() * .05, (rng() - .5) * .5] }
    }), 26, 6),
    crown: sparks(list(170, i => ball(i)), 24, 7),
    fan: sparks(list(60, i => {
      const a = (i * .618 % 1 - .5) * 1.15, r = .75 + .5 * rng()
      return { v: [r * Math.sin(a), r * Math.cos(a), (rng() - .5) * .3], second: i % 4 === 0 }
    }), 24, 8),
  }
  // The pre-ignition spark train of a rocket.
  const train: number[] = []
  for (let i = 0; i < 85; i++) train.push(i / 85, rng(), rng(), 2)
  const flying = new THREE.BufferGeometry()
  flying.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(85 * 3), 3))
  flying.setAttribute('detail', new THREE.Float32BufferAttribute(train, 4))
  return { shapes, flying }
}
type Shape = keyof ReturnType<typeof shellGeometry>['shapes']
const looks: Record<Kind, { shape: Shape; style: number; size: number }> = {
  bloom: { shape: 'ball', style: 0, size: 1 },
  willow: { shape: 'ball', style: 1, size: 1.1 },
  peony: { shape: 'ball', style: 2, size: 1.05 },
  glitter: { shape: 'glitter', style: 3, size: 1.05 },
  ring: { shape: 'ring', style: 0, size: .95 },
  heart: { shape: 'heart', style: 4, size: .8 },
  sheep: { shape: 'sheep', style: 4, size: .85 },
  palm: { shape: 'palm', style: 5, size: 1.15 },
  fan: { shape: 'fan', style: 6, size: 1 },
  crown: { shape: 'crown', style: 7, size: 1.15 },
}

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
} as const

function shellMaterial() {
  return new THREE.ShaderMaterial({
    ...additive,
    vertexShader: burstVertex, fragmentShader: glowFragment,
    uniforms: {
      age: { value: 0 }, radius: { value: 0 }, variation: { value: 0 },
      aspect: { value: 1 }, pixels: { value: 1 }, style: { value: 0 },
      tint: { value: new THREE.Color() }, accent: { value: new THREE.Color() },
      anchor: { value: new THREE.Vector3() },
      aim: { value: new THREE.Vector2() },
    }
  })
}

// Vector strokes keep the lettering independent of font downloads and the
// operating system. Dimensions are in units of cap height, y measured up.
type Glyph = [number, ...number[][]]
const glyphs: Record<string, Glyph> = {
  H: [.72, [0,0, 0,1], [.72,0, .72,1], [0,.51, .72,.51]],
  A: [.81, [0,0, .38,1, .43,1, .81,0], [.14,.36, .67,.36]],
  P: [.7, [0,0, 0,1, .42,1, .58,.965, .67,.88, .7,.73, .67,.60, .58,.515, .42,.48, 0,.48]],
  Y: [.81, [0,1, .405,.5, .81,1], [.405,.5, .405,0]],
  N: [.73, [0,0, 0,1, .73,0, .73,1]],
  E: [.64, [.64,1, 0,1, 0,0, .64,0], [0,.5, .57,.5]],
  W: [1.12, [0,1, .26,0, .30,0, .56,.83, .82,0, .86,0, 1.12,1]],
  R: [.72, [0,0, 0,1, .42,1, .58,.965, .67,.88, .7,.73, .67,.60, .58,.515, .42,.48, 0,.48], [.36,.48, .72,0]],
  ' ': [.16],
  2: [.68, [0,.76, .05,.90, .17,.98, .34,1, .51,.98, .63,.89, .67,.75, .63,.61, .5,.46, 0,0, .68,0]],
  0: [.74, [.37,1, .56,.95, .69,.79, .74,.5, .69,.21, .56,.05, .37,0, .18,.05, .05,.21, 0,.5, .05,.79, .18,.95, .37,1]],
  7: [.68, [0,1, .68,1, .26,0]],
}

function letterGeometry(lines: [words: string, y: number][]) {
  const rng = random(2711)
  const positions: number[] = []
  const details: number[] = []
  const tracking = .255
  function line(words: string, y: number) {
    const letters = [...words].map(l => glyphs[l])
    const width = letters.reduce((sum, [w]) => sum + w + tracking, -tracking)
    let left = -width / 2
    for (const [w, ...strokes] of letters) {
      for (const path of strokes) {
        for (let j = 0; j < path.length - 2; j += 2) {
          const dx = path[j + 2] - path[j], dy = path[j + 3] - path[j + 1]
          const steps = Math.ceil(Math.hypot(dx,dy) * 65)
          for (let k = 0; k < steps; k++) {
            for (let dust = 0; dust < 3; dust++) {
              const spread = [.025, .082, .20][dust]
              const x1 = left + path[j] + dx * (k / steps) + spread * (rng() - .5)
              const y1 = y + path[j+1] + dy * (k / steps) + spread * (rng() - .5)
              positions.push(x1, y1, .9 * (rng() - .5))
              details.push(rng(), dust, rng(), rng())
            }
          }
        }
      }
      left += w + tracking
    }
  }
  for (const [words, y] of lines) line(words, y)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('detail', new THREE.Float32BufferAttribute(details, 4))
  return geo
}


const letterVertex = /* glsl */ `
  attribute vec4 detail;
  uniform float age;
  uniform float motion;
  uniform float leave;
  uniform vec2 cell;
  uniform vec3 hot;
  uniform vec3 cool;
  uniform float pixels;
  varying vec4 light;
  varying float star;
  void main(){
    float key = detail.x;
    float dust = detail.y;
    float flicker = detail.z;
    float speed = detail.w;
    float a = age;
    float progress = smoothstep(1.22 + .28 * key, 2.02 + .12 * flicker, a);
    float fall = max(0., a - leave - .78 * flicker);
    float heat = mix(.76, .68 + .32 * sin(a * (4. + 4. * speed) + key * 211.), motion);
    float w = cell.x, cap = cell.y;
    vec3 p = position;
    p.xy += .007 * motion * dust * vec2(sin(a * 1.8 + 67. * flicker), cos(a * 1.54 + 57. * key));
    p.xy *= vec2(w,cap);
    p.y += .293;
    p.z *= cap;
    vec3 source = vec3(.15 * sign(position.x), -.03, .15 + .05 * key);
    p = mix(source,p,mix(1.,progress,motion));
    p.y += (1. - progress) * progress * (.24 + speed * .55) * motion;
    p.y -= fall * fall * .16 * motion;
    p.x += fall * (flicker-.5) * .075 * motion;
    float z = 16.;
    float scale = 2. * z / projectionMatrix[1][1];
    // Construct targets in perspective space, including a small depth spread.
    p.xy *= 1. - p.z * scale / z;
    gl_Position = projectionMatrix * vec4(p * scale - vec3(0., 0., z), 1.);
    float alpha = .8;
    float grain = .108;
    vec3 col = cool;
    if (dust > 1.5) {
      grain = .086;
      alpha = .44 * heat;
    } else if (dust > .5) {
      grain = .132;
      alpha = .66 * heat;
    } else {
      col = hot;
    }
    float sparkle = max(0.,sin(a * 4. + key * 83.));
    star = step(.96,flicker) * motion;
    if (star > .5) {
      col = vec3(1.,.89,.56);
      grain = .21 + .30 * sparkle;
      alpha = .36 + .64 * sparkle;
    }
    alpha *= smoothstep(1.25, 2.04, a) * (1. - smoothstep(.0,1.3,fall));
    // Small phones retain open counters inside the letters.
    float diameter = cap * pixels;
    alpha *= clamp(diameter / 62., .58, 1.);
    gl_PointSize = max(2., diameter * grain);
    light = vec4(col,alpha);
  }
`
const letterFragment = /* glsl */ `
  varying vec4 light;
  varying float star;
  void main(){
    vec2 u = abs(gl_PointCoord - .5) * 2.;
    float d = dot(u,u);
    if(d>1.) discard;
    float k = exp(-d*21.) + .25 * exp(-d*4.);
    if(star>.5) {
      float ray = pow(max(0.,1.-min(u.x,u.y)),38.) * (1. - sqrt(d));
      k = exp(-d*97.) + 1.45 * ray;
    }
    gl_FragColor = vec4(light.rgb,light.a * k);
    #include <colorspace_fragment>
  }
`

function snowField() {
  const count = 2400
  const rng = random(1227)
  const pos = new Float32Array(count * 3)
  for (let n = 0; n < pos.length; n++) pos[n] = rng()
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const material = new THREE.ShaderMaterial({
    uniforms: { now: { value: 0 }, pixels: { value: 1 } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      uniform float now;
      uniform float pixels;
      varying float opacity;
      void main() {
        float t = now;
        float seed = position.x * 193.;
        // A toroidal volume, stationary with respect to the village. Fade at
        // the boundary so camera movement never reveals the wrapping seam.
        vec3 point = position * vec3(32.,19.,32.);
        point.y -= t * (.52 + .56 * position.z);
        point.x += t * .19 + sin(.71 * t + seed) * .62;
        point.z += .41 * cos(t * .57 + seed);
        point.xz = mod(point.xz - cameraPosition.xz + 16.,32.) - 16.;
        opacity = 1. - smoothstep(11.,15.9,length(point.xz));
        point.xz += cameraPosition.xz;
        point.y = mod(point.y,19.);
        opacity *= smoothstep(0.,.5,point.y) * (1. - smoothstep(16.,19.,point.y));
        vec4 eye = viewMatrix * vec4(point,1.);
        float distanceZ = -eye.z;
        opacity *= smoothstep(.62,2.0,distanceZ) * (.42 + .48 * position.y);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp((.018 + position.x * .037) * pixels / max(.5,distanceZ),1.5,16.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float opacity;
      void main() {
        float q = 2. * length(gl_PointCoord - .5);
        if(q>1.) discard;
        gl_FragColor = vec4(.95,.985,1.,(1.-smoothstep(.1,1.,q)) * opacity);
        #include <colorspace_fragment>
      }
    `,
  })
  return new THREE.Points(geometry, material)
}

const white = new THREE.Color(0xffffff)
const palette = [0xff982c, 0xff2153, 0x48ffdf, 0xce57ff, 0xffcc42, 0xff5fa8, 0x53afff, 0x6dff6a]
// The second colour of each, chosen to stay apart from it.
const partner = [6, 4, 3, 2, 1, 4, 0, 5]
function layout(shot: Shell, aspect: number, material: THREE.ShaderMaterial) {
  const { id, peak, kind } = shot
  const look = looks[kind]
  const next = random(id * 137 + 408)
  const sign = id % 2 ? 1 : -1
  // Keep the middle clear for the lettering, and later for the year.
  const title = peak < numerals.leave + .4
  const xLimit = Math.min(.47, .345 / aspect)
  let x = (next() - .5) * .79
  let y = .104 + next() * .296
  let r = .115 + next() * .115
  let color = Math.floor(next() * palette.length)
  if (shot.spot) {
    ;[x,y,r,color] = shot.spot satisfies Spot
    if (kind !== 'fan') x = Math.sign(x) * Math.min(.435, Math.abs(x) * Math.min(1.4, Math.max(1., 1.6/aspect)))
  } else if (title) {
    x = sign * (.29 + .118 * next())
    y = .095 + .19 * next()
    r *= 1.13
    if (xLimit > .30) {
      x = sign * (.24 + next() * .16)
      y = id % 3 === 0 ? .075 : .417
    }
  }
  // Around the year, loose shells stay below the sheep and the hearts.
  if (title && peak > numerals.enter && !shot.spot) [y, r] = [.40, r * .7]
  if (kind === 'heart' && !shot.spot) color = id % 2 ? 1 : 5
  if (kind === 'crown' && !shot.spot || kind === 'palm') color = 4
  if (title && peak > 1.8 && aspect < 1.28 && kind !== 'fan') {
    // A narrow screen has open sky below the letters and only a strip above.
    if (kind === 'sheep') [x, y, r] = [0, .385, .15]
    else if (id % 3 === 0) [y, r] = [.06, r * .5]
    else [x, y, r] = [Math.sign(x) * (peak > numerals.enter ? .4 : .12 + .3 * next()), .36 + .05 * next(), Math.min(r, .125)]
  }
  const u = material.uniforms
  u.tint.value.setHex(palette[color])
  if (kind === 'sheep') u.tint.value.setHex(0xff1230)
  u.accent.value.setHex(kind === 'sheep' ? 0xffdc9a : kind === 'fan' ? 0xffffff : palette[partner[color]])
  u.anchor.value.set(x, y, 29 + 8 * next())
  u.aim.value.set((next() - .5) * .18, .63 + .08 * next())
  u.radius.value = r * look.size * Math.min(1.04, .55 + .34 * aspect)
  u.style.value = look.style
  u.variation.value = next()
}

export function createFestival(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const group = new THREE.Group()
  group.name = 'Winter festival'
  scene.add(group)
  const snow = snowField()
  const geos = shellGeometry()
  const sign = (lines: [string, number][], enter: number, leave: number, hot: number[], cool: number[], cell: (aspect: number) => [number, number]) => ({
    enter, leave, cell,
    points: new THREE.Points(letterGeometry(lines), new THREE.ShaderMaterial({
      ...additive, depthTest: false, vertexShader: letterVertex, fragmentShader: letterFragment,
      uniforms: {
        age: { value: 0 }, motion: { value: 1 }, pixels: { value: 1 }, leave: { value: leave - enter },
        cell: { value: new THREE.Vector2() }, hot: { value: new THREE.Vector3(...hot) }, cool: { value: new THREE.Vector3(...cool) },
      },
    })),
  })
  const signs = [
    sign([['HAPPY', .16], ['NEW YEAR', -1.16]], 0, 14.63, [1, .81, .32], [1, .48, .055],
      aspect => [Math.min(.104, .108 * aspect), Math.min(.098, .135 * aspect)]),
    sign([['2027', -.5]], numerals.enter, numerals.leave, [1, .30, .12], [1, .012, .03],
      aspect => [Math.min(.165, .225 * aspect), Math.min(.19, .30 * aspect)]),
  ]
  // The village glows in the colours of whatever is burning above it.
  const glow = new THREE.HemisphereLight(0xffffff, 0x38406a, 0)
  group.add(glow)
  const tally = new THREE.Color()
  const resolution = new THREE.Vector2()
  function add(point: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>, order: number) {
    point.frustumCulled = false
    point.renderOrder = order
    point.onBeforeRender = renderer => {
      point.material.uniforms.pixels.value = renderer.getDrawingBufferSize(resolution).y
    }
    group.add(point)
  }
  add(snow, 10)
  for (const { points } of signs) {
    add(points, 15)
    points.visible = false
  }
  const shells = Array.from({ length: lanes }, () => {
    const points = new THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>(geos.flying, shellMaterial())
    add(points, 8)
    points.visible = false
    return { points, id: -1, aspect: -1 }
  })
  let stamp = 0
  let power = 0
  function show(shot: Shell) {
    const slot = shells[shot.slot]
    const { points } = slot
    const u = points.material.uniforms
    if (shot.id !== slot.id || slot.aspect !== camera.aspect) {
      layout(shot, camera.aspect, points.material)
      slot.aspect = camera.aspect
      slot.id = shot.id
    }
    const age = stamp - shot.peak
    const slow = stretch(shot.kind)
    u.age.value = age < 0 ? age : age / slow
    u.aspect.value = camera.aspect
    points.geometry = age < 0 ? geos.flying : geos.shapes[looks[shot.kind].shape].g
    // A fountain starts on the ground, without a rocket.
    points.visible = age >= 0 || shot.kind !== 'fan'
    if (age >= 0) {
      const shine = u.radius.value * (1 - Math.exp(-age * 14)) * Math.exp(-age * 2.1 / slow)
      power += shine
      const c = u.tint.value as THREE.Color
      tally.r += c.r * shine; tally.g += c.g * shine; tally.b += c.b * shine
    }
  }

  return {
    update(time: number, _delta: number, secondsFromMidnight: number, reduced: boolean, detail = 1) {
      stamp = secondsFromMidnight
      snow.visible = !reduced
      snow.geometry.setDrawRange(0, camera.aspect < .9 ? 1600 : 2400)
      snow.material.uniforms.now.value = time
      for (const { points, enter, leave, cell } of signs) {
        const age = stamp - enter
        points.visible = age >= 1.25 && age <= leave - enter + 2.12
        if (!points.visible) continue
        const u = points.material.uniforms
        u.age.value = age
        u.motion.value = reduced ? 0 : 1
        u.cell.value.set(...cell(camera.aspect))
      }
      for (const { points } of shells) points.visible = false
      // Phones, and any device that falls behind, draw fewer sparks in each shell.
      const share = Math.min(1, (camera.aspect < .9 ? .55 : 1) * (detail < .8 ? .6 : 1))
      for (const [name, { g, rays, tail }] of Object.entries(geos.shapes)) {
        const whole = name === 'sheep' || name === 'heart' || name === 'ring' || name === 'palm'
        g.setDrawRange(0, 1 + tail * (whole ? rays : Math.ceil(rays * share)))
      }
      power = 0
      tally.setRGB(0, 0, 0)
      if (!reduced) eachShell(stamp, show)
      if (power > 0) glow.color.copy(tally).multiplyScalar(1 / power).lerp(white, .25)
      glow.intensity = 3.2 * (1 - Math.exp(-power * 2.6))
    },
    dispose() {
      group.removeFromParent()
      snow.geometry.dispose()
      snow.material.dispose()
      for (const { points } of signs) { points.geometry.dispose(); points.material.dispose() }
      geos.flying.dispose()
      for (const { g } of Object.values(geos.shapes)) g.dispose()
      for (const { points } of shells) points.material.dispose()
      group.clear()
    },
  }
}
