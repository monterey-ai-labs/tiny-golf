import assert from 'node:assert/strict'
import test from 'node:test'
import { challengeHole, guide, launch, linkedSettings, readSettings } from './challenge.js'
import { LENGTH, WIDTH, STEP, TOP_SPEED, roll, straightShots } from './course.js'

const green = { seed: 5, bounce: 82, friction: 40, palette: 'green' }

test('only opted-in links start a challenge, with validated bounds', () => {
  assert.equal(linkedSettings({ search: '?seed=5' }), null)
  assert.deepEqual(linkedSettings({ hash: '#ot=1' }), { ...green, seed: 1 })
  assert.deepEqual(
    linkedSettings({ search: '?ot=1&seed=5&friction=NaN&bounce=1&palette=constructor' }),
    green,
  )
  const query = '?ot=1&seed=9999&bounce=150&friction=10&palette=night'
  assert.deepEqual(linkedSettings({ search: query }), {
    seed: 9999,
    bounce: 150,
    friction: 10,
    palette: 'night',
  })
  assert.equal(readSettings(null), null)
  assert.equal(readSettings({}), null)
  for (const values of [
    { seed: 0 },
    { seed: 3.5 },
    { seed: 10000 },
    { bounce: 29 },
    { bounce: 151 },
    { friction: 9 },
    { friction: 101 },
    { palette: '__proto__' },
    { palette: ['green'] },
  ])
    assert.equal(readSettings({ ...green, ...values }), null)
})

test('friends get the same layout, with a clear path to the cup', () => {
  for (const seed of [1, 5, 10, 18, 21, 238, 9999]) {
    const hole = challengeHole(seed)
    assert.deepEqual(hole, challengeHole(seed))
    assert.equal(straightShots(hole) + 1, hole.par)
  }
})

function drive(hole, aim, settings) {
  const ball = launch(hole.tee, aim)
  let hits = 0
  for (let t = 0; t < 7 / STEP; t++) {
    const { hit, sunk, stopped } = roll(ball, hole, settings)
    if (hit) hits++
    assert.ok(Math.hypot(ball.vx, ball.vy) <= TOP_SPEED + 1e-9)
    assert.ok(ball.x >= 0 && ball.x <= LENGTH && ball.y >= 0 && ball.y <= WIDTH)
    if (stopped || sunk) return { ball, hits, sunk }
  }
  assert.fail('Shot never stopped')
}

test('warm-up and bank shots, including the normal game physics', () => {
  for (const [seed, turn, pull, bounce, friction, banks] of [
    [5, 0, 0.74, 82, 40, 0],
    [10, -0.55, 0.86, 118, 25, 2],
  ]) {
    const hole = challengeHole(seed)
    const { tee, cup } = hole
    const angle = Math.atan2(cup.y - tee.y, cup.x - tee.x) + turn
    const shot = drive(hole, { angle, pull }, { bounce, friction })
    assert.ok(shot.sunk)
    assert.equal(shot.hits, banks)
    assert.deepEqual(drive(hole, { angle, pull }, green), drive(hole, { angle, pull }))
  }
})

test('springy walls stay bounded and the aim guide matches the ball', () => {
  const hole = challengeHole(21)
  const fast = { bounce: 150, friction: 10 }
  for (let i = 0; i < 64; i++) drive(hole, { angle: (i * Math.PI) / 32, pull: 1 }, fast)
  const aim = { angle: 0.4, pull: 0.24 }
  for (const settings of [fast, green, { bounce: 30, friction: 100 }]) {
    const { ball } = drive(hole, aim, settings)
    assert.deepEqual(guide(hole.tee, aim, hole, settings).stop, { x: ball.x, y: ball.y })
  }
})
