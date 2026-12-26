// Run with node test.mjs. Load the same layout, engine and URL code as the game.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const scripts = ['layouts', 'engine', 'maps'].map((name) => {
  const start = '<script id="' + name + '">'
  assert.ok(html.includes(start), 'Expected the ' + name + ' script')
  return html.split(start)[1].split('</script>')[0]
})
const { holes, fromMap, boardLink, shot, solve } = runInNewContext(
  scripts.join('\n') + '\n;({ holes, fromMap, boardLink, shot, solve })',
  {},
  { timeout: 1000 },
)

assert.ok(Array.isArray(holes) && holes.length, 'Add at least one hole')
for (const [i, hole] of holes.entries()) {
  test('Hole ' + (i + 1) + ' has a valid map, a bank shot and a matching preview', () => {
    assert.ok(typeof hole.name === 'string' && hole.name.trim(), 'Give this hole a name')
    assert.ok(
      Number.isInteger(hole.aim) && hole.aim >= 0 && hole.aim < 360,
      'Use a starting angle from 0 to 359',
    )
    const level = fromMap(hole.map)
    assert.ok(level, 'Check the lighting, coordinates, spacing and number of piers')
    const angle = solve(level)
    assert.notEqual(angle, null, 'No winning angle. Move a pier or shift the tee.')
    const result = shot(level, angle)
    assert.ok(result.won && result.banks >= 1 && result.banks <= 4)
    const preview = boardLink(level)
    assert.match(preview, /^\/greens#map=(day|sunset|night)(\.[a-i](?:[1-9]|10|11)){2,26}$/)
    assert.deepEqual(fromMap(preview.split('=')[1]), level)
  })
}

test('Straight shots cannot win, and an enclosed cup has no hint', () => {
  const direct = fromMap('day.c9.c4')
  assert.equal(shot(direct, 0).won, false)
  const sealed = fromMap('night.a1.e6.d5.e5.f5.d6.f6.d7.e7.f7')
  assert.ok(sealed)
  assert.equal(solve(sealed), null)
})

test('Reject overlapping cells, short holes, unknown themes and extra text', () => {
  for (const map of ['day.e2.e10.e10', 'night.a1.c3', 'snow.d5.d9', 'day.b8.h4.link']) {
    assert.equal(fromMap(map), null)
  }
})
