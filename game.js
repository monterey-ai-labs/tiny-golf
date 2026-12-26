import { BALL, CUP, LENGTH, STEP, WIDTH, aimLine, makeHole, roll } from './course.js'
import { challengeHole, guide, launch, linkedSettings, readSettings, themes } from './challenge.js'

// Each hole takes the next set of colors.
const LOOKS = [
  { page: '#1f5f3f', felt: '#3c9a63', wall: '#ffe08a', flag: '#ff6a45' },
  { page: '#1e4a80', felt: '#3b7dc4', wall: '#ffc9b5', flag: '#ffd84a' },
  { page: '#8f3a1f', felt: '#d8683f', wall: '#ffe6b8', flag: '#8df0d2' },
  { page: '#51306b', felt: '#8a5bab', wall: '#ffd3e4', flag: '#ffd84a' },
  { page: '#0f5a5e', felt: '#23949a', wall: '#ffd98f', flag: '#ff6a45' },
]
const SMALLEST_PULL = 0.04 // let go under this and nothing happens
const AIM_LENGTH = 90
const BEST_KEY = 'tiny-golf-best'

const $ = (id) => document.getElementById(id)
const clamp = (n) => Math.min(1, Math.max(0, n))
const canvas = $('view')
const pen = canvas.getContext('2d')
const calm = matchMedia('(prefers-reduced-motion: reduce)')

let settings = linkedSettings(location)
let parentOrigin = '*'
let hole
let number = 0 // holes sunk since the score was last zero, which makes them harder
let look = 0
let ball
let phase = 'ready' // ready, rolling or sunk
let strokes = 0
let score = 0
let best = settings ? 0 : loadBest()
let aim = null // { angle, pull } with pull from 0 to 1
let drag = null
let grown = 0 // how much of the walls is showing, 0 to 1
let dropped = 0 // how far the ball has fallen into the cup, 0 to 1
let everShot = false
let everSunk = false
let celebration = 0
const colors = () => (settings ? themes[settings.palette] : LOOKS[look])

// Saving can be turned off in the browser. The game still works without it.
function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

function saveBest() {
  try {
    localStorage.setItem(BEST_KEY, best)
  } catch {}
}

// ---- Playing

function nextHole(tee) {
  if (!settings) hole = makeHole(tee, number)
  ball = { ...hole.tee, vx: 0, vy: 0 }
  strokes = 0
  dropped = 0
  grown = settings ? 1 : 0
  celebration = 0
  phase = 'ready'
  for (const [name, color] of Object.entries(colors())) document.documentElement.style.setProperty('--' + name, color)
  $('result').className = ''
  showScore()
  wake()
}

function shoot({ angle, pull }) {
  ball = launch(ball, { angle, pull })
  phase = 'rolling'
  strokes++
  everShot = true
  if (strokes > hole.par) {
    score = 0
    number = 0
  }
  sounds.putt(pull)
  showScore()
}

function sink() {
  phase = 'sunk'
  everSunk = true
  if (settings) {
    finishChallenge()
    return
  }
  const points = Math.max(0, hole.par - strokes + 1)
  score += points
  if (points) number++
  if (score > best) {
    best = score
    saveBest()
  }
  sounds.sink(points)
  showScore()
  $('result').textContent = resultName(strokes, hole.par)
  const gained = document.createElement('small')
  gained.textContent = points ? '+' + points : 'No points'
  $('result').append(gained)
  $('result').className = 'shown'
  setTimeout(() => {
    look = (look + 1) % LOOKS.length
    nextHole({ ...hole.cup })
  }, 1300)
}

// ---- A single, repeatable hole

function resetChallenge() {
  if (drag && document.body.hasPointerCapture(drag.id)) document.body.releasePointerCapture(drag.id)
  drag = null
  setAim(null)
  owed = 0
  $('result').replaceChildren()
  nextHole()
}

function finishChallenge() {
  best = Math.min(best || strokes, strokes)
  sounds.sink(strokes === 1 ? 3 : 2)
  showScore()
  const name = resultName(strokes, hole.par)
  const detail = document.createElement('small')
  const count = strokes === 1 ? '1 stroke' : strokes + ' strokes'
  detail.textContent = (name === count ? '' : count + ' · ') + 'Par ' + hole.par
  const replay = document.createElement('button')
  replay.type = 'button'
  replay.textContent = 'Play again'
  replay.addEventListener('click', resetChallenge)
  $('result').replaceChildren(name, detail, replay)
  $('result').className = 'shown'
  if (parent !== window) parent.postMessage({ type: 'opentoken:score', strokes }, parentOrigin)
}

function startChallenge() {
  document.documentElement.classList.add('challenge')
  hole = challengeHole(settings.seed)
  resetChallenge()
  if (parent === window) return
  addEventListener('message', (event) => {
    if (event.source !== parent || event.data?.type !== 'opentoken:settings') return
    const next = readSettings(event.data.values)
    if (!next) return
    parentOrigin = event.origin === 'null' ? '*' : event.origin
    if (Object.keys(next).every((key) => next[key] === settings[key])) {
      if (event.data.restart === true) resetChallenge()
      return
    }
    if (next.seed !== settings.seed) hole = challengeHole(next.seed)
    settings = next
    best = 0
    resetChallenge()
  })
  parent.postMessage({ type: 'opentoken:ready' }, '*')
}

function resultName(taken, par) {
  if (taken === 1) return 'Hole in one'
  return { '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' }[taken - par] || taken + ' strokes'
}

function showScore() {
  $('score').textContent = score
  $('best').textContent = best
  const over = strokes - hole.par
  $('par').replaceChildren(
    'Par ' + hole.par,
    ...Array.from({ length: hole.par }, (_, i) => {
      const dot = document.createElement('i')
      if (i < strokes) dot.className = 'used'
      return dot
    }),
    !settings && over > 0 ? '+' + over : '',
  )
  $('par').setAttribute('aria-label', `Par ${hole.par}, ${strokes} taken`)
  if (settings) {
    $('holeNumber').textContent = settings.seed
    $('strokes').textContent = strokes
  }
  showHint()
}

function showHint() {
  if (canvas.matches(':focus-visible') && phase !== 'sunk' && (settings || !everShot)) {
    $('hint').textContent = '← → Aim · ↑ ↓ Power · Space to shoot'
    return
  }
  if (settings) {
    $('hint').textContent = phase === 'sunk'
      ? 'Best this round · ' + best + (best === 1 ? ' stroke' : ' strokes')
      : 'Drag back anywhere, then release to shoot'
    return
  }
  $('hint').textContent = !everShot
    ? 'Drag back anywhere, then let go to shoot'
    : strokes > hole.par
      ? 'Over par, so your score starts again from 0'
      : everSunk
        ? ''
        : 'Make par to score. Go under for more.'
}

// ---- Aiming

canvas.addEventListener('focus', showHint)
canvas.addEventListener('blur', showHint)

// The course lies on its side on a wide screen and stands up on a tall one.
// Holes are always made lying down, so standing up is a quarter turn.
let scale = 1
let upright = false

const toCourse = (dx, dy) => (upright ? { x: -dy, y: dx } : { x: dx, y: dy })

function pullFrom(event) {
  const back = toCourse(drag.x - event.clientX, drag.y - event.clientY)
  const full = Math.min(220, Math.max(140, 60 * scale)) // pixels for the hardest shot
  return { angle: Math.atan2(back.y, back.x), pull: clamp(Math.hypot(back.x, back.y) / full) }
}

function setAim(next) {
  aim = next
  $('course').classList.toggle('aiming', !!aim)
  if (settings) {
    $('hint').hidden = !!aim
    $('power').hidden = !aim
    if (aim) {
      const power = Math.round(aim.pull * 100)
      $('power').querySelector('meter').value = power
      $('power').querySelector('b').textContent = power + '%'
    }
  }
  wake()
}

function letGo() {
  const shot = aim
  drag = null
  setAim(null)
  if (shot && shot.pull >= SMALLEST_PULL && phase === 'ready') shoot(shot)
}

addEventListener('pointerdown', (event) => {
  if (phase !== 'ready' || drag || event.button || event.target.closest('button')) return
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
  // Keeps the drag going when it leaves the window.
  document.body.setPointerCapture(event.pointerId)
  sounds.wake()
})
addEventListener('pointermove', (event) => {
  if (drag?.id === event.pointerId) setAim(pullFrom(event))
})
addEventListener('pointerup', (event) => {
  if (drag?.id === event.pointerId) letGo()
})
addEventListener('pointercancel', (event) => {
  if (drag?.id !== event.pointerId) return
  drag = null
  setAim(null)
})
addEventListener('contextmenu', (event) => event.preventDefault())

addEventListener('keydown', (event) => {
  if (settings && !event.metaKey && !event.ctrlKey && !event.altKey && !event.repeat) {
    if (event.key.toLowerCase() === 'r' || (phase === 'sunk' && event.key === 'Enter' && !event.target.closest('button'))) {
      event.preventDefault()
      resetChallenge()
      return
    }
  }
  if (event.key === 'Escape') {
    drag = null
    setAim(null)
  }
  if (phase !== 'ready' || drag || event.target.closest('button') || event.metaKey || event.ctrlKey || event.altKey) return
  const toCup = Math.atan2(hole.cup.y - ball.y, hole.cup.x - ball.x)
  const now = aim || { angle: toCup, pull: 0.5 }
  const turn = event.shiftKey ? 0.01 : 0.05
  if (event.key === 'ArrowLeft') setAim({ ...now, angle: now.angle - turn })
  else if (event.key === 'ArrowRight') setAim({ ...now, angle: now.angle + turn })
  else if (event.key === 'ArrowUp') setAim({ ...now, pull: clamp(now.pull + 0.03) })
  else if (event.key === 'ArrowDown') setAim({ ...now, pull: Math.max(0.05, now.pull - 0.03) })
  else if (event.key === ' ' && aim) {
    sounds.wake()
    letGo()
  } else return
  event.preventDefault()
})

// ---- Drawing

function fit() {
  const room = $('room').getBoundingClientRect()
  upright = room.height > room.width
  const [across, down] = upright ? [WIDTH, LENGTH] : [LENGTH, WIDTH]
  const rim = Math.max(6, Math.min(room.width, room.height) * 0.016)
  const margin = rim + 8
  scale = Math.max(0.1, Math.min((room.width - margin * 2) / across, (room.height - margin * 2) / down))
  const sharp = Math.min(3, devicePixelRatio || 1)
  $('course').style.width = across * scale + 'px'
  $('course').style.height = down * scale + 'px'
  if (settings) document.documentElement.style.setProperty('--board', across * scale + 'px')
  document.documentElement.style.setProperty('--rim', rim + 'px')
  canvas.width = Math.round(across * scale * sharp)
  canvas.height = Math.round(down * scale * sharp)
  const s = canvas.width / across
  if (upright) pen.setTransform(0, -s, s, 0, 0, canvas.height)
  else pen.setTransform(s, 0, 0, s, 0, 0)
  wake()
}

function disc(x, y, radius, color) {
  pen.fillStyle = color
  pen.beginPath()
  pen.arc(x, y, Math.max(0, radius), 0, Math.PI * 2)
  pen.fill()
}

function drawWall({ ax, ay, bx, by, r }, color, shift) {
  if (!grown) return
  // Grows out from the middle, or from the edge if it is attached to one.
  const attached = ay === 0 || ay === WIDTH
  const x = attached ? ax : (ax + bx) / 2
  const y = attached ? ay : (ay + by) / 2
  pen.strokeStyle = color
  pen.lineWidth = r * 2 * grown
  pen.beginPath()
  pen.moveTo(x + (ax - x) * grown + shift.x, y + (ay - y) * grown + shift.y)
  pen.lineTo(x + (bx - x) * grown + shift.x + 0.001, y + (by - y) * grown + shift.y)
  pen.stroke()
}

function drawAim() {
  const { dots, stop } = settings
    ? guide(ball, aim, hole, settings)
    : { dots: aimLine(ball, aim.angle, hole, AIM_LENGTH, 5) }
  if (stop) ring(stop.x, stop.y, BALL, '#ffffffa6', 0.5)
  dots.forEach((dot, i) => {
    pen.globalAlpha = 1 - (i / dots.length) * 0.85
    disc(dot.x, dot.y, 0.75, '#fff')
  })
  pen.globalAlpha = 1
  // The tail behind the ball is as long as the shot is hard.
  const tail = BALL + aim.pull * 26
  const cos = Math.cos(aim.angle)
  const sin = Math.sin(aim.angle)
  pen.fillStyle = colors().wall
  pen.beginPath()
  pen.moveTo(ball.x - sin * BALL, ball.y + cos * BALL)
  pen.lineTo(ball.x - cos * tail, ball.y - sin * tail)
  pen.lineTo(ball.x + sin * BALL, ball.y - cos * BALL)
  pen.fill()
}

function drawFlag() {
  const { cup } = hole
  // Fades when the ball is close, so it never hides the last putt.
  const near = Math.hypot(ball.x - cup.x, ball.y - cup.y)
  pen.save()
  pen.globalAlpha = grown * Math.max(0.2, clamp((near - 8) / 14))
  pen.translate(cup.x, cup.y)
  if (upright) pen.rotate(Math.PI / 2)
  pen.strokeStyle = '#fff'
  pen.lineWidth = 0.8
  pen.beginPath()
  pen.moveTo(0, 0)
  pen.lineTo(0, -15)
  pen.stroke()
  pen.fillStyle = colors().flag
  pen.beginPath()
  pen.moveTo(0.4, -15)
  pen.lineTo(9, -12)
  pen.lineTo(0.4, -9)
  pen.fill()
  pen.restore()
}

function ring(x, y, radius, color, width) {
  pen.beginPath()
  pen.strokeStyle = color
  pen.lineWidth = width
  pen.arc(x, y, radius, 0, Math.PI * 2)
  pen.stroke()
}

// A short fan of sparks from the cup. No animation runs while waiting for a shot.
function sparks() {
  const t = celebration
  const { wall, flag } = colors()
  for (let i = 0; i < 32; i++) {
    const angle = i * 2.4
    const radius = (36 + (i % 7) * 6) * t
    const offset = toCourse(Math.cos(angle) * radius, Math.sin(angle) * radius - 35 * t + 44 * t * t)
    disc(hole.cup.x + offset.x, hole.cup.y + offset.y, 1.25 * (1 - t), [wall, flag, '#fff'][i % 3])
  }
}

function draw() {
  pen.clearRect(0, 0, LENGTH, WIDTH)
  pen.lineCap = 'round'
  // Mowing stripes.
  pen.fillStyle = 'rgb(255 255 255 / 0.05)'
  for (let x = 0; x < LENGTH; x += 24) pen.fillRect(x, 0, 12, WIDTH)

  if (settings) {
    const light = pen.createLinearGradient(0, 0, 0, WIDTH)
    light.addColorStop(0, '#ffffff0f')
    light.addColorStop(1, '#00142d20')
    pen.fillStyle = light
    pen.fillRect(0, 0, LENGTH, WIDTH)
    if (grown) ring(hole.cup.x, hole.cup.y, CUP * grown, '#ffffff70', 0.8)
    if (phase === 'ready') {
      ring(ball.x, ball.y, BALL + 2, '#ffffff80', 0.55)
      disc(ball.x, ball.y, BALL + 0.3, '#122d4680')
    }
  }
  // Down and to the right on the screen, whichever way the course is turned.
  const shadow = toCourse(0.9, 1.3)
  for (const wall of hole.walls) drawWall(wall, 'rgb(0 0 0 / 0.22)', shadow)
  disc(hole.cup.x, hole.cup.y, CUP * grown, '#10201c')
  if (aim) drawAim()
  const size = BALL * (1 - dropped)
  if (!dropped) disc(ball.x + shadow.x * 0.6, ball.y + shadow.y * 0.6, size, 'rgb(0 0 0 / 0.28)')
  disc(ball.x, ball.y, size, '#fff')
  for (const wall of hole.walls) drawWall(wall, colors().wall, { x: 0, y: 0 })
  if (settings && grown) {
    for (const wall of hole.walls) {
      if (wall.r > 4) ring(wall.ax, wall.ay, (wall.r - 1.25) * grown, '#3a254242', 0.55)
      else drawWall({ ...wall, r: 0.32 }, '#ffffff8c', toCourse(-0.2, -0.9))
    }
  }
  drawFlag()
  if (settings && phase === 'sunk' && celebration < 1) sparks()
}

// ---- Time

let frame = 0
let last = 0
let owed = 0 // seconds the ball still has to roll

// Draws the next frame. While something is moving, each frame asks for another.
function wake() {
  frame ||= requestAnimationFrame(tick)
}

function tick(now) {
  frame = 0
  const passed = Math.min(0.05, last ? (now - last) / 1000 : 0)
  if (phase === 'rolling') {
    owed += passed
    while (owed >= STEP && phase === 'rolling') {
      owed -= STEP
      const { hit, sunk, stopped } = roll(ball, hole, settings)
      if (hit > 6) sounds.knock(hit)
      if (sunk) sink()
      else if (stopped) phase = 'ready'
    }
  }
  if (phase !== 'rolling') owed = 0
  if (phase === 'sunk') {
    if (settings) celebration = calm.matches ? 1 : clamp(celebration + passed / 0.85)
    dropped = clamp(dropped + passed / 0.2)
    // Slides to the middle of the cup as it falls.
    ball.x += (hole.cup.x - ball.x) * 0.3
    ball.y += (hole.cup.y - ball.y) * 0.3
  }
  // Once the ball is down the walls fold away, which leaves room for the result.
  const target = phase === 'sunk' ? 0 : 1
  if (dropped === 1 || !dropped) grown = calm.matches ? target : clamp(grown + (target ? passed : -passed) / 0.3)
  draw()
  const moving = phase === 'rolling' || grown !== target || (phase === 'sunk' && (dropped < 1 || (settings && celebration < 1)))
  last = moving ? now : 0
  if (moving) wake()
}

// ---- Sound

const sounds = {
  on: true,
  audio: null,
  // Browsers only allow sound after a touch or a click.
  wake() {
    try {
      this.audio ||= new AudioContext()
      if (this.audio.state === 'suspended') this.audio.resume()
    } catch {}
  },
  note(pitch, end, volume, length, delay = 0) {
    if (!this.on || !this.audio) return
    const start = this.audio.currentTime + delay
    const tone = this.audio.createOscillator()
    const level = this.audio.createGain()
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(pitch, start)
    tone.frequency.exponentialRampToValueAtTime(end, start + length)
    level.gain.setValueAtTime(volume, start)
    level.gain.exponentialRampToValueAtTime(0.0001, start + length)
    tone.connect(level).connect(this.audio.destination)
    tone.start(start)
    tone.stop(start + length)
  },
  putt(pull) {
    this.note(520, 180, 0.12 + pull * 0.2, 0.07)
  },
  knock(speed) {
    this.note(260, 120, Math.min(0.3, speed / 500), 0.08)
  },
  sink(points) {
    this.note(300, 90, 0.3, 0.12)
    for (let i = 0; i < points; i++) this.note(520 * 1.26 ** i, 520 * 1.26 ** i, 0.12, 0.22, 0.16 + i * 0.09)
  },
}

$('sound').addEventListener('click', () => {
  sounds.on = !sounds.on
  $('sound').setAttribute('aria-pressed', sounds.on)
})

// ---- Start

if (settings) {
  $('retry').addEventListener('click', () => {
    $('retry').blur()
    resetChallenge()
  })
  startChallenge()
} else {
  // Keep the classic typeface without blocking the embedded challenge on a network request.
  const font = document.createElement('link')
  font.rel = 'stylesheet'
  font.href = 'https://fonts.googleapis.com/css2?family=Familjen+Grotesk:wght@500;700&display=swap'
  document.head.append(font)
  nextHole({ x: 18, y: WIDTH / 2 })
}
fit()
new ResizeObserver(fit).observe($('room'))
