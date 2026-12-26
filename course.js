// The holes and how the ball rolls. Nothing in here knows about the page.
//
// A course is LENGTH by WIDTH. Every wall is a thick line with round ends, from
// (ax, ay) to (bx, by) with radius r. A round bumper is a line with no length.

export const LENGTH = 168
export const WIDTH = 96
export const BALL = 2
export const CUP = 3.8
export const TOP_SPEED = 260
export const STEP = 1 / 240 // seconds. The ball never moves further than its radius in one.

const ROLL = 40 // steady slowdown from the felt
const DRAG = 0.7 // extra slowdown when fast
const BOUNCE = 0.82 // speed kept after hitting a wall
const DROP_SPEED = 125 // any faster and the ball skips over the cup
const WALL = 2
const GAP = 7 // the narrowest space left between two walls

const between = (low, high, random) => low + (high - low) * random()
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))

function nearestOnWall(x, y, { ax, ay, bx, by }) {
  const dx = bx - ax
  const dy = by - ay
  const along = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return { x: ax + dx * along, y: ay + dy * along }
}

export function distanceToWall(x, y, wall) {
  const near = nearestOnWall(x, y, wall)
  return Math.hypot(x - near.x, y - near.y) - wall.r
}

// Turns the ball around if it is touching something. Returns how hard it hit.
function bounce(ball, walls, rebound = BOUNCE) {
  let hit = 0
  const push = (nx, ny, depth) => {
    ball.x += nx * depth
    ball.y += ny * depth
    const into = ball.vx * nx + ball.vy * ny
    if (into >= 0) return
    ball.vx -= (1 + rebound) * into * nx
    ball.vy -= (1 + rebound) * into * ny
    hit = Math.max(hit, -into)
  }
  for (const wall of walls) {
    const near = nearestOnWall(ball.x, ball.y, wall)
    const dx = ball.x - near.x
    const dy = ball.y - near.y
    const away = Math.hypot(dx, dy)
    const depth = wall.r + BALL - away
    if (depth > 0 && away > 0) push(dx / away, dy / away, depth)
  }
  if (ball.x < BALL) push(1, 0, BALL - ball.x)
  if (ball.x > LENGTH - BALL) push(-1, 0, ball.x - LENGTH + BALL)
  if (ball.y < BALL) push(0, 1, BALL - ball.y)
  if (ball.y > WIDTH - BALL) push(0, -1, ball.y - WIDTH + BALL)
  return hit
}

// Moves the ball by one STEP. Returns { hit, sunk, stopped }.
export function roll(ball, hole, settings) {
  const speed = Math.hypot(ball.vx, ball.vy)
  const friction = settings?.friction ?? ROLL
  const slower = Math.max(0, speed - (friction + DRAG * speed) * STEP)
  const keep = speed ? slower / speed : 0
  ball.vx *= keep
  ball.vy *= keep
  ball.x += ball.vx * STEP
  ball.y += ball.vy * STEP
  // A springy wall can add energy, but only for the first two banks of
  // this shot. Then it behaves like a regular rail, so the ball still stops.
  const rebound = settings ? settings.bounce / 100 : BOUNCE
  const boosted = rebound > 1 && (ball.banks || 0) < 2
  const hit = bounce(ball, hole.walls, rebound > 1 && !boosted ? BOUNCE : rebound)
  if (hit && boosted) {
    ball.banks = (ball.banks || 0) + 1
    const limit = Math.min(1, TOP_SPEED / Math.hypot(ball.vx, ball.vy))
    ball.vx *= limit
    ball.vy *= limit
  }
  const sunk = slower < DROP_SPEED && Math.hypot(ball.x - hole.cup.x, ball.y - hole.cup.y) < CUP
  return { hit, sunk, stopped: slower === 0 }
}

// Where a shot is headed, bounces included, as points spaced evenly apart.
// It says nothing about how hard the shot is. That part is up to the player.
export function aimLine(from, angle, hole, distance, spacing) {
  const ball = { x: from.x, y: from.y, vx: Math.cos(angle), vy: Math.sin(angle) }
  const points = []
  const stride = 0.5
  for (let gone = stride; gone <= distance; gone += stride) {
    ball.x += ball.vx * stride
    ball.y += ball.vy * stride
    if (bounce(ball, hole.walls)) {
      const speed = Math.hypot(ball.vx, ball.vy)
      ball.vx /= speed
      ball.vy /= speed
    }
    if (gone % spacing === 0) points.push({ x: ball.x, y: ball.y })
  }
  return points
}

// Can a ball roll straight from one spot to the other without touching a wall?
function clearPath(from, to, walls) {
  const path = { ax: from.x, ay: from.y, bx: to.x, by: to.y, r: BALL + 0.5 }
  return walls.every((wall) => gapBetween(path, wall) > 0)
}

function gapBetween(a, b) {
  const side = (px, py, w) => (w.bx - w.ax) * (py - w.ay) - (w.by - w.ay) * (px - w.ax)
  const cross =
    side(a.ax, a.ay, b) * side(a.bx, a.by, b) < 0 && side(b.ax, b.ay, a) * side(b.bx, b.by, a) < 0
  if (cross) return -a.r - b.r
  return Math.min(
    distanceToWall(a.ax, a.ay, b) - a.r,
    distanceToWall(a.bx, a.by, b) - a.r,
    distanceToWall(b.ax, b.ay, a) - b.r,
    distanceToWall(b.bx, b.by, a) - b.r,
  )
}

// The fewest straight shots from tee to cup without using a wall, or Infinity
// if there is no way through. Every hole is checked with this before it is
// played, so none of them are impossible.
export function straightShots({ tee, cup, walls }) {
  const spacing = 8
  let unseen = []
  for (let x = spacing / 2; x < LENGTH; x += spacing)
    for (let y = spacing / 2; y < WIDTH; y += spacing)
      if (walls.every((wall) => distanceToWall(x, y, wall) > BALL + 0.5)) unseen.push({ x, y })
  let edge = [tee]
  for (let shots = 1; edge.length; shots++) {
    if (edge.some((spot) => clearPath(spot, cup, walls))) return shots
    const reached = unseen.filter((spot) => edge.some((from) => clearPath(from, spot, walls)))
    unseen = unseen.filter((spot) => !reached.includes(spot))
    edge = reached
  }
  return Infinity
}

function randomWall(random) {
  const kind = random()
  const x = between(22, LENGTH - 22, random)
  // Sticks out from one of the long sides.
  if (kind < 0.45) {
    const reach = between(34, 66, random)
    const lean = between(-14, 14, random)
    return random() < 0.5
      ? { ax: x, ay: 0, bx: x + lean, by: reach, r: WALL }
      : { ax: x, ay: WIDTH, bx: x + lean, by: WIDTH - reach, r: WALL }
  }
  const y = between(16, WIDTH - 16, random)
  if (kind > 0.8) return { ax: x, ay: y, bx: x, by: y, r: between(4.5, 7, random) }
  const angle = between(0, Math.PI, random)
  const half = between(10, 22, random)
  const dx = Math.cos(angle) * half
  const dy = Math.sin(angle) * half
  return { ax: x - dx, ay: y - dy, bx: x + dx, by: y + dy, r: WALL }
}

// Either flush against the edge or far enough from it for the ball to get by.
function fitsEdges({ ax, ay, bx, by, r }) {
  const ends = [
    [ax, ay],
    [bx, by],
  ]
  return ends.every(([x, y]) => {
    const room = Math.min(x, LENGTH - x, y, WIDTH - y)
    return room === 0 || room - r >= GAP
  })
}

function layOut(tee, count, random) {
  let cup
  do cup = { x: between(12, LENGTH - 12, random), y: between(12, WIDTH - 12, random) }
  while (Math.hypot(cup.x - tee.x, cup.y - tee.y) < 80)
  const walls = []
  for (let tries = 0; walls.length < count && tries < 200; tries++) {
    const wall = randomWall(random)
    const fits =
      fitsEdges(wall) &&
      distanceToWall(tee.x, tee.y, wall) > 8 &&
      distanceToWall(cup.x, cup.y, wall) > 8 &&
      walls.every((other) => gapBetween(wall, other) >= GAP)
    if (fits) walls.push(wall)
  }
  return { tee, cup, walls }
}

// A new hole starting from tee. Later holes have more in the way.
export function makeHole(tee, number, random = Math.random) {
  const count = Math.min(8, 2 + Math.ceil(number / 2))
  const fewest = number === 0 ? 1 : 2
  const most = number < 4 ? 2 : 4
  let spare
  for (let tries = 0; tries < 30; tries++) {
    const hole = layOut(tee, count, random)
    const shots = straightShots(hole)
    if (shots === Infinity) continue
    hole.par = shots + 1
    if (shots >= fewest && shots <= most) return hole
    spare = hole
  }
  return spare || { ...layOut(tee, 0, random), par: 2 }
}
