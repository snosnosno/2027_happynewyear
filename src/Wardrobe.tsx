import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react'
import { ArrowRight, Check, ChevronLeft, ChevronRight, Shirt, Shuffle, Sparkle } from 'lucide-react'
import * as THREE from 'three'
import { createAvatar } from './avatar'
import { catalogs, nameLength, validName, type Profile } from './model'
import './wardrobe.css'

const sheets = ['human', 'animal', 'object', 'hats', 'coats', 'faces']
const categories = ['사람', '동물', '물건']
const tabs = ['캐릭터', '모자', '옷', '표정']
const keys = ['body', 'hat', 'coat', 'face'] as const
type Props = {
  initial: Profile
  editing: boolean
  onBack: () => void
  onSave: (profile: Profile) => void
}
type Look = Omit<Profile, 'name'>

function sprite(sheet: number, slot: number): CSSProperties {
  return {
    backgroundImage: 'url(/' + sheets[sheet] + '.webp)',
    backgroundPosition: (slot % 3) * 50 + '% ' + Math.floor(slot / 3) * 100 + '%',
  }
}

function Preview({ body, hat, coat, face }: Look) {
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<THREE.Scene | null>(null)
  const actor = useRef<ReturnType<typeof createAvatar> | null>(null)
  const turn = useRef(0)
  const wave = useRef(0)
  const drag = useRef<{ x: number; angle: number } | null>(null)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      setFallback(true)
      return
    }
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    stage.current = scene
    const camera = new THREE.OrthographicCamera(-1, 1, 2.4, -.5, .1, 16)
    camera.position.set(0, .57, 6)
    camera.lookAt(0, 0, 0)
    const key = new THREE.DirectionalLight(0xffe0c0, 1.94)
    key.position.set(-3, 4, 4)
    const fill = new THREE.DirectionalLight(0xffdbcb, .68)
    fill.position.set(3, 1.5, 3)
    const rim = new THREE.DirectionalLight(0xffdd91, 3.1)
    rim.position.set(1, 2, -3)
    scene.add(key, fill, rim, new THREE.HemisphereLight(0xfff6f0, 0xffb7ad, 1.41))
    const resize = () => {
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight)
      const height = Math.max(2.90, 2.56 * h / w)
      camera.top = height * .83
      camera.bottom = -.17 * height
      camera.right = height * w / h * .5
      camera.left = -camera.right
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(w, h, false)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let angle = 0, then = 0
    renderer.setAnimationLoop(now => {
      const avatar = actor.current
      if (!avatar || document.hidden) return
      const step = Math.max(0, Math.min(.1, (now - then) / 1000))
      then = now
      const t = now / 1000
      const target = turn.current + (motion.matches || drag.current ? 0 : .11 * Math.sin(t * .95))
      angle = motion.matches ? target : THREE.MathUtils.damp(angle, target, 13, step)
      avatar.root.rotation.y = angle
      avatar.update(motion.matches ? .36 : t, false, !motion.matches && now < wave.current ? 1 : 0)
      renderer.render(scene, camera)
    })
    return () => {
      stage.current = null
      observer.disconnect()
      renderer.setAnimationLoop(null)
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [])

  useEffect(() => {
    if (!stage.current) return
    const avatar = createAvatar({ body, hat, coat, face })
    actor.current = avatar
    stage.current.add(avatar.root)
    wave.current = performance.now() + 1150
    return () => {
      actor.current = null
      avatar.dispose()
    }
  }, [body, hat, coat, face])

  function rotate(step: number) {
    turn.current += step * Math.PI / 4
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, angle: turn.current }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (e.isPrimary && drag.current) {
      turn.current = drag.current.angle + (e.clientX - drag.current.x) * Math.PI * 2 / e.currentTarget.clientWidth
    }
  }
  function stop(e: PointerEvent<HTMLDivElement>) {
    if (e.isPrimary) {
      if (drag.current && Math.abs(e.clientX - drag.current.x) < 5) {
        wave.current = performance.now() + 1450
      }
      drag.current = null
    }
  }
  if (fallback) {
    return <div className="wardrobe-fallback" aria-label="캐릭터 미리보기">
      <div className="wardrobe-sprite" style={sprite(Math.floor(body / 6), body % 6)} />
      <div>{[hat, coat, face].map((item, i) =>
        <span key={i} className="wardrobe-sprite" style={sprite(3 + i, item)}
          role="img" aria-label={catalogs[3 + i][item]} />)}</div>
    </div>
  }
  return <>
    <div className="wardrobe-model" ref={host} onPointerDown={start} onPointerMove={move}
      onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      title="드래그해서 돌려보고, 누르면 손을 흔들어요" aria-hidden="true" />
    <button type="button" aria-label="왼쪽으로 돌리기" className="wardrobe-arrow wardrobe-left" onClick={() => rotate(-1)}><ChevronLeft /></button>
    <button type="button" aria-label="오른쪽으로 돌리기" className="wardrobe-arrow wardrobe-right" onClick={() => rotate(1)}><ChevronRight /></button>
  </>
}

export default function Wardrobe({ initial, editing, onBack, onSave }: Props) {
  const [profile, setProfile] = useState<Profile>(() => ({ ...initial }))
  const [tab, setTab] = useState(0)
  const [category, setCategory] = useState(() => Math.floor(initial.body / 6))
  const [submitted, setSubmitted] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const sheet = tab === 0 ? category : tab + 2
  const active = profile[keys[tab]]
  const offset = tab === 0 ? category * 6 : 0
  const size = nameLength(profile.name.trim())
  const invalid = !validName(profile.name)
  const showError = invalid && (submitted || size > 10)

  function pick(i: number) {
    setProfile(p => ({ ...p, [keys[tab]]: offset + i }))
  }
  function randomize() {
    const rand = (count: number) => Math.floor(Math.random() * count)
    const body = rand(18)
    setCategory(Math.floor(body / 6))
    setProfile({ name: profile.name, body, hat: rand(6), coat: rand(6), face: rand(6) })
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (composing.current) return
    setSubmitted(true)
    if (invalid) {
      input.current?.focus()
      return
    }
    onSave({ ...profile, name: profile.name.trim() })
  }

  return <section className="wardrobe" aria-label="마을 옷장">
    <div className="wardrobe-frame">
      <div className="wardrobe-stage">
        <Preview {...profile} />
        <div className="wardrobe-nav">
          <button type="button" className="wardrobe-back" onClick={onBack} aria-label="뒤로 가기"><ChevronLeft /></button>
          <span><Shirt />마을 옷장</span>
        </div>
        <button type="button" className="wardrobe-random" onClick={randomize}><Shuffle />무작위로 꾸미기</button>
      </div>
      <form className="wardrobe-sheet" onSubmit={save} noValidate>
        <div className="wardrobe-content">
          <h2>오늘은 어떤 모습일까요?<span aria-hidden="true"><Sparkle /><Sparkle /></span></h2>
          <div className="wardrobe-tabs" role="group" aria-label="꾸미기 항목">
            {tabs.map((title, i) =>
              <button key={title} type="button" aria-pressed={tab === i} onClick={() => setTab(i)}>{title}</button>)}
          </div>
          <div className="wardrobe-picker">
            {tab === 0 ? <div className="wardrobe-category" role="group" aria-label="캐릭터 종류">
              {categories.map((title, i) =>
                <button type="button" key={title} aria-pressed={category === i} onClick={() => setCategory(i)}>{title}</button>)}
            </div> : <output className="wardrobe-current">{catalogs[sheet][active]}</output>}
            <div className="wardrobe-grid" role="group" aria-label={tab === 0 ? categories[category] : tabs[tab]}>
              {catalogs[sheet].map((name, i) => {
                const selected = active === i + offset
                return <button type="button" key={name} aria-pressed={selected} title={name} aria-label={name}
                  onClick={() => pick(i)}>
                  <span className="wardrobe-sprite" style={sprite(sheet, i)} />
                  {selected && <span className="wardrobe-check" aria-hidden="true"><Check /></span>}
                </button>
              })}
            </div>
          </div>
          <div className="wardrobe-field">
            <label htmlFor="village-name">닉네임</label>
            <div>
              <input id="village-name" ref={input} value={profile.name} placeholder="닉네임을 적어주세요"
                autoComplete="off" spellCheck={false} aria-invalid={showError}
                aria-describedby={showError ? 'wardrobe-error' : undefined}
                onCompositionStart={() => { composing.current = true }}
                onCompositionEnd={() => { composing.current = false }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229)) e.preventDefault()
                }}
                onChange={e => setProfile({ ...profile, name: e.target.value })} />
              <span>{size} / 10</span>
              {showError && <small role="alert" id="wardrobe-error">닉네임은 2~10자로 적어주세요.</small>}
            </div>
          </div>
          <button type="submit" className="wardrobe-save">{editing ? '변경 사항 저장' : '마을로 들어가기'}<ArrowRight /></button>
        </div>
      </form>
    </div>
  </section>
}
