import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  answer,
  answerWaiting,
  uncheckedPhases,
  bounds,
  confirmed,
  delay,
  fadeAt,
  initial,
  isWaiting,
  phases,
  replyDelay,
  schedule,
  speed,
  validMinutes,
} from '../lib/desk.js'
import { message } from '../lib/status.js'
import { c } from '../copy.js'
import { layout } from '../lib/layout.js'

test('each minute, boundary, fade, clock label and keyboard response', () => {
  assert.deepEqual(bounds, { min: 1, max: 30 })
  assert.equal(initial.minutes, 4)
  assert.equal(fadeAt, 3)
  assert.equal(replyDelay, 2600)
  assert.ok(layout.includes('15.x, pp. 9–10') && layout.includes('#page=17'))
  assert.ok(layout.includes('Sample warning lasts 3 minutes.'))
  assert.equal(c.timeMark((3720 / 1000).toFixed(1)), '+3.7s')
  for (let n = -3; n <= 33; n++) {
    assert.equal(validMinutes(String(n)), n >= 1 && n <= 30)
    if (n > 0 && n <= 30) {
      const words = n + ' minute' + (n === 1 ? '' : 's')
      for (const phase of ['stopped', 'checking', 'retrying', 'restoring', 'failed']) {
        assert.ok(message(phase, n, 'first').includes('Last update ' + words + ' ago.'))
      }
    }
  }
  for (const v of ['', ' 5', '5.0', '5e1', '-4', '2.5', '0xA', '7p', 'Infinity', 'NaN'])
    assert.equal(validMinutes(v), false)
})
test('only a fresh, well-formed reply can permit Answer', () => {
  const a = { caller: 'first', revision: 8, answered: false }
  for (const [s, result] of [
    ['first', 'same'],
    ['next', 'changed'],
    [null, 'gone'],
  ]) {
    const ps = confirmed({ ...a, caller: s, revision: 9 }, a)
    assert.equal(ps, result)
    assert.equal(isWaiting(ps), s !== null)
  }
  for (const b of [
    a,
    undefined,
    null,
    {},
    { ...a, revision: 7 },
    { ...a, revision: NaN },
    { ...a, revision: 10, caller: 'other' },
    { ...a, revision: 10, answered: true },
    { ...a, revision: 9.1 },
  ])
    assert.equal(confirmed(b, a), 'failed')
  for (const p of phases) {
    assert.equal(isWaiting(p), ['same', 'changed'].includes(p))
    assert.equal(message(p, 4, 'next').includes('available'), isWaiting(p))
    assert.ok(c.status[p] && c.focusRules[p] && !message(p, 4, 'next').includes('{'))
  }
  assert.deepEqual(Object.keys(c.say), [...uncheckedPhases, ...phases])
})
test('a stale action, a changed caller, an empty line and a second pickup cannot answer', () => {
  const s = { caller: 'next', revision: 6, answered: false }
  assert.equal(answer(s, 'first', 6), false)
  assert.equal(answer(s, 'next', 4), false)
  assert.equal(answer({ ...s, caller: null }, null, 6), false)
  assert.equal(s.answered, false)
  assert.equal(answer(s, 'next', 6), true)
  assert.equal(s.answered, true)
  assert.equal(answer(s, 'next', 6), false)
})
test('real policy formula, version and licensed local bundle', () => {
  const sdk = readFileSync('node_modules/@microsoft/signalr/src/DefaultReconnectPolicy.ts', 'utf8')
  assert.ok(/\[0, 2000, 10000, 30000, null\]/.test(sdk))
  assert.deepEqual(schedule, [0, 2, 10, 30])
  assert.equal(speed, 10)
  assert.equal(
    schedule.reduce((n, x) => n + x, 0),
    42,
  )
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((n) => delay('limit', n)),
    [0, 200, 1000, 3000, null],
  )
  assert.equal(delay('keep', 1000), 900)
  assert.ok(
    layout.includes('Stop after 4 tries') &&
      layout.includes('10×') &&
      layout.includes('0, 2, 10, 30 seconds'),
  )
  assert.equal(
    JSON.parse(readFileSync('node_modules/@microsoft/signalr/package.json')).version,
    '11.0.0',
  )
  assert.deepEqual(
    readFileSync('vendor/signalr.min.js'),
    readFileSync('node_modules/@microsoft/signalr/dist/browser/signalr.min.js'),
  )
})

test('the unchecked desk answers the current caller once without an identity argument', () => {
  const current = { caller: 'next', revision: 2, answered: false }
  assert.equal(answerWaiting({ ...current, caller: null }), null)
  assert.deepEqual(answerWaiting(current), { caller: 'next', revision: 2, answered: true })
  assert.equal(answerWaiting(current), null)
  for (const p of uncheckedPhases) assert.ok(!message(p, initial.minutes, 'next').includes('{'))
  assert.match(message('offer', initial.minutes, 'first'), /4 minutes.*Maya Chen/)
  assert.match(message('reveal', initial.minutes, 'next'), /Maya Chen.*Leo Park/)
  assert.ok(c.intro(c.minutes(initial.minutes)).includes('4 minutes'))
})
