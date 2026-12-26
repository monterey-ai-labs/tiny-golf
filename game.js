import { BALL, CUP, LENGTH, STEP, TOP_SPEED, WIDTH, aimLine, makeHole, roll } from './course.js'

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

let hole
let number = 0 // holes sunk since the score was last zero, which makes them harder
let look = 0
let ball
let phase = 'ready' // ready, rolling or sunk
let strokes = 0
let score = 0
let best = loadBest()
let aim = null // { angle, pull } with pull from 0 to 1
let drag = null
let grown = 0 // how much of the walls is showing, 0 to 1
let dropped = 0 // how far the ball has fallen into the cup, 0 to 1
let everShot = false
let everSunk = false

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
  hole = makeHole(tee, number)
  ball = { x: tee.x, y: tee.y, vx: 0, vy: 0 }
  strokes = 0
  dropped = 0
  grown = 0
  phase = 'ready'
  for (const [name, color] of Object.entries(LOOKS[look])) document.documentElement.style.setProperty('--' + name, color)
  $('result').className = ''
  showScore()
  wake()
}

function shoot({ angle, pull }) {
  ball.vx = Math.cos(angle) * pull * TOP_SPEED
  ball.vy = Math.sin(angle) * pull * TOP_SPEED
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
    over > 0 ? '+' + over : '',
  )
  $('par').setAttribute('aria-label', `Par ${hole.par}, ${strokes} taken`)
  $('hint').textContent = !everShot
    ? 'Drag back anywhere, then let go to shoot'
    : over > 0
      ? 'Over par, so your score starts again from 0'
      : everSunk
        ? ''
        : 'Make par to score. Go under for more.'
}

// ---- Aiming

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
  else if (event.key === ' ' && aim) letGo()
  else return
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
  const dots = aimLine(ball, aim.angle, hole, AIM_LENGTH, 5)
  dots.forEach((dot, i) => {
    pen.globalAlpha = 1 - (i / dots.length) * 0.85
    disc(dot.x, dot.y, 0.75, '#fff')
  })
  pen.globalAlpha = 1
  // The tail behind the ball is as long as the shot is hard.
  const tail = BALL + aim.pull * 26
  const cos = Math.cos(aim.angle)
  const sin = Math.sin(aim.angle)
  pen.fillStyle = LOOKS[look].wall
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
  pen.fillStyle = LOOKS[look].flag
  pen.beginPath()
  pen.moveTo(0.4, -15)
  pen.lineTo(9, -12)
  pen.lineTo(0.4, -9)
  pen.fill()
  pen.restore()
}

function draw() {
  pen.clearRect(0, 0, LENGTH, WIDTH)
  pen.lineCap = 'round'
  // Mowing stripes.
  pen.fillStyle = 'rgb(255 255 255 / 0.05)'
  for (let x = 0; x < LENGTH; x += 24) pen.fillRect(x, 0, 12, WIDTH)

  // Down and to the right on the screen, whichever way the course is turned.
  const shadow = toCourse(0.9, 1.3)
  for (const wall of hole.walls) drawWall(wall, 'rgb(0 0 0 / 0.22)', shadow)
  disc(hole.cup.x, hole.cup.y, CUP * grown, '#10201c')
  if (aim) drawAim()
  const size = BALL * (1 - dropped)
  if (!dropped) disc(ball.x + shadow.x * 0.6, ball.y + shadow.y * 0.6, size, 'rgb(0 0 0 / 0.28)')
  disc(ball.x, ball.y, size, '#fff')
  for (const wall of hole.walls) drawWall(wall, LOOKS[look].wall, { x: 0, y: 0 })
  drawFlag()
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
      const { hit, sunk, stopped } = roll(ball, hole)
      if (hit > 6) sounds.knock(hit)
      if (sunk) sink()
      else if (stopped) phase = 'ready'
    }
  }
  if (phase !== 'rolling') owed = 0
  if (phase === 'sunk') {
    dropped = clamp(dropped + passed / 0.2)
    // Slides to the middle of the cup as it falls.
    ball.x += (hole.cup.x - ball.x) * 0.3
    ball.y += (hole.cup.y - ball.y) * 0.3
  }
  // Once the ball is down the walls fold away, which leaves room for the result.
  const target = phase === 'sunk' ? 0 : 1
  if (dropped === 1 || !dropped) grown = calm.matches ? target : clamp(grown + (target ? passed : -passed) / 0.3)
  draw()
  const moving = phase === 'rolling' || grown !== target || (phase === 'sunk' && dropped < 1)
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

nextHole({ x: 18, y: WIDTH / 2 })
fit()
new ResizeObserver(fit).observe($('room'))
