import { WIDTH, TOP_SPEED, makeHole, roll } from './course.js'

const defaults = { seed: 1, bounce: 82, friction: 40, palette: 'green' }
export const themes = {
  green: { page: '#105741', felt: '#22a364', wall: '#ffe4a0', flag: '#ff5939' },
  ocean: { page: '#074667', felt: '#008da6', wall: '#a1f5dd', flag: '#ff7957' },
  sunset: { page: '#8d3645', felt: '#df6953', wall: '#ffe7a8', flag: '#4d235e' },
  night: { page: '#191d46', felt: '#444586', wall: '#c3b5ff', flag: '#ffbc4d' },
}

function integer(value, low, high) {
  if (typeof value === 'string' && /^\d{1,4}$/.test(value)) value = Number(value)
  return Number.isInteger(value) && low <= value && value <= high ? value : null
}

// Use the same bounds for direct links and live updates from OpenToken.
export function readSettings(values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return null
  const seed = integer(values.seed, 1, 9999)
  const bounce = integer(values.bounce, 30, 150)
  const friction = integer(values.friction, 10, 100)
  const { palette } = values
  if (!seed || !bounce || !friction || typeof palette !== 'string' || !Object.hasOwn(themes, palette))
    return null
  return { seed, bounce, friction, palette }
}

export function linkedSettings({ hash, search }) {
  const query = new URLSearchParams(search)
  if (hash !== '#ot=1' && query.get('ot') !== '1') return null
  const values = { ...defaults }
  for (const key of Object.keys(values)) {
    const value = query.get(key)
    if (value !== null && readSettings({ ...values, [key]: value })) values[key] = value
  }
  return readSettings(values)
}

// A small repeatable sequence keeps the layout independent of screen size,
// timing and the number of tries. Only changing the seed moves the walls.
export function challengeHole(seed) {
  if (integer(seed, 1, 9999) === null) throw new RangeError('Choose a seed from 1 to 9999')
  let state = seed
  const random = () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
  random()
  const tee = { x: 16, y: 15 + random() * (WIDTH - 30) }
  return makeHole(tee, Math.floor(random() * 9), random)
}

// Every attempt starts with fresh speed and a fresh allowance of springy banks.
export function launch(from, { angle, pull }) {
  return {
    x: from.x,
    y: from.y,
    vx: Math.cos(angle) * pull * TOP_SPEED,
    vy: Math.sin(angle) * pull * TOP_SPEED,
    banks: 0,
  }
}

// Follow the same fixed-size steps as a real putt. Keep the guide short enough
// that long bank shots are still a challenge.
export function guide(from, aim, hole, settings) {
  const ball = launch(from, aim)
  const dots = []
  let distance = 0
  for (let i = 0; i < 1500 && distance < 90; i++) {
    const { x, y } = ball
    const { stopped, sunk } = roll(ball, hole, settings)
    distance += Math.hypot(ball.x - x, ball.y - y)
    if (stopped || sunk) return { dots, stop: { x: ball.x, y: ball.y } }
    if (distance >= 5 * (dots.length + 1)) dots.push({ x: ball.x, y: ball.y })
  }
  return { dots }
}
