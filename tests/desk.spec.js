import { test, expect } from '@playwright/test'
import axe from 'axe-core'
import { phases } from '../lib/desk.js'
import { c } from '../copy.js'

const state = (page, p) => expect(page.locator('main')).toHaveAttribute('data-phase', p)
const live = (page) => page.getByRole('status')
const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const issues = []
  errors.set(page, issues)
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text())
  })
  page.on('request', (r) => {
    if (!r.url().startsWith('http://127.0.0.1:5314/')) issues.push(r.url())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.url())
  })
  await page.addInitScript(() => {
    window.framesSeen = []
    const send = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (value, ...args) {
      if (typeof value === 'string' && value.endsWith('\x1e')) {
        value
          .split('\x1e')
          .filter(Boolean)
          .forEach((row) => window.framesSeen.push(JSON.parse(row)))
      }
      return send.call(this, value, ...args)
    }
  })
  await page.goto('/')
  await state(page, 'offer')
  await expect(page.locator('#answer')).toBeEnabled()
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

async function logMatches(page) {
  const items = await page.locator('#history li').evaluateAll((rows) =>
    rows.map((r) => ({
      time: r.firstChild.textContent,
      text: r.lastChild.textContent,
    })),
  )
  expect(items[0].text).toBe(await live(page).textContent())
  const times = items.map((i) => Number(i.time.slice(1, -1)))
  expect(times.every((n, i) => Number.isFinite(n) && n >= 0 && (!i || n <= times[i - 1]))).toBe(true)
  return items.map((i) => i.text)
}
async function run(page, minutes, outcome, mode = 'keep') {
  await page.locator('#minutes').fill(String(minutes))
  await page.locator('#outcome').selectOption(outcome)
  await page.locator('#mode').selectOption(mode)
  await page.locator('#cut').click()
  await state(page, 'retrying')
  await expect(live(page)).toContainText('Last update ' + minutes + ' minute')
}

const tab = (browserName) => (browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
const calls = (page) =>
  page.evaluate(() =>
    window.framesSeen.filter((f) => f.type === 1).map((f) => [f.target, ...f.arguments]),
  )
test('same interruption, different pickup order, keyboard focus and start over', async ({
  page,
  browserName,
}) => {
  const answer = page.locator('#answer'),
    compare = page.locator('#compare'),
    ask = page.locator('#ask')
  await expect(page.locator('#condition')).toHaveText(c.deskOff)
  await expect(page.locator('#intro')).toContainText('4 minutes')
  await expect(page.locator('#scenario')).toBeHidden()
  await expect(page.locator('#lab')).toBeHidden()
  await expect(page.locator('#age')).toBeHidden()
  await expect(ask).toBeHidden()
  await expect(answer).toHaveAccessibleDescription(c.first + ' ' + c.status.offer)
  await expect(answer).toBeInViewport()
  await expect(live(page)).toContainText(c.first)
  expect(await page.locator('body').innerText()).not.toContain(c.next)
  await page.keyboard.press('k')
  await expect(page.locator('#history li')).toHaveCount(1)
  await page.locator('#motion').focus()
  await page.keyboard.press(tab(browserName))
  await expect(answer).toBeFocused()
  await page.keyboard.press('Space')
  await state(page, 'taking')
  await page.keyboard.press('Enter')
  await state(page, 'reveal')
  await expect(answer).toBeFocused()
  await expect(page.locator('#name')).toHaveText(c.next)
  await expect(page.locator('#intro')).toContainText(c.first)
  await expect(live(page)).toContainText('You answered ' + c.next)
  expect(await calls(page)).toEqual([['Current'], ['AnswerWaiting']])
  expect(
    await page.evaluate(() => window.framesSeen.filter((f) => f.type === 3).map((f) => f.result)),
  ).toEqual([
    { caller: 'first', revision: 1, answered: false },
    { caller: 'next', revision: 2, answered: true },
  ])
  await page.keyboard.press(tab(browserName))
  await expect(compare).toBeFocused()
  await page.keyboard.press('Enter')
  await state(page, 'checking')
  await expect(ask).toBeFocused()
  await expect(page.locator('#condition')).toHaveText(c.deskOn)
  await expect(page.locator('#name')).toHaveText(c.first)
  await expect(live(page)).toContainText('Checking')
  await expect(answer).toBeDisabled()
  await answer.evaluate((button) => button.click())
  await page.keyboard.press('k')
  await expect(page.locator('#report')).toContainText(c.blocked)
  expect(await calls(page)).toEqual([['Current'], ['AnswerWaiting'], ['Current'], ['Current']])
  await state(page, 'changed')
  await expect(ask).toBeFocused()
  await expect(page.locator('#name')).toHaveText(c.next)
  await expect(live(page)).toContainText(c.allowed)
  await expect(answer).toBeEnabled()
  await page.keyboard.press(tab(browserName))
  await expect(answer).toBeFocused()
  await page.keyboard.press('Enter')
  await state(page, 'answered')
  await expect(answer).toBeFocused()
  expect(await calls(page)).toEqual([
    ['Current'],
    ['AnswerWaiting'],
    ['Current'],
    ['Current'],
    ['Answer', 'next', 2],
  ])
  expect(
    await page.evaluate(() => window.framesSeen.filter((f) => f.protocol === 'json').length),
  ).toEqual(4)
  await page.locator('#restart').click()
  await state(page, 'offer')
  await expect(answer).toBeFocused()
  await expect(answer).toBeEnabled()
  await expect(page.locator('#name')).toHaveText(c.first)
  await expect(page.locator('#scenario')).toBeHidden()
})
test('opening and reveal fit, no early disclosure, text-only and paused pickup', async ({ page }) => {
  const words = await page.evaluate(
    () =>
      ['header', '.hero', '.caption', '#guide summary']
        .map((s) => document.querySelector(s).innerText)
        .join(' ')
        .trim()
        .split(/\s+/).length,
  )
  expect(words).toBeLessThanOrEqual(60)
  await page.evaluate(axe.source)
  const audit = () =>
    page.evaluate(async () =>
      (await axe.run()).violations.map((v) => [v.id, v.nodes.map((x) => x.target)]),
    )
  const sweep = async () => {
    for (const width of [
      320, 360, 370, 371, 390, 500, 740, 741, 768, 920, 921, 1024, 1140, 1141, 1280, 1440, 1920,
    ]) {
      await page.setViewportSize({ width, height: 844 })
      const size = await page.evaluate(() => {
        const b = document.querySelector('#answer').getBoundingClientRect()
        const display = document.querySelector('.display').getBoundingClientRect()
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          b.height >= 44 &&
          b.bottom <= display.bottom + 1 &&
          b.top >= display.top &&
          b.bottom <= innerHeight
        )
      })
      expect(size, 'Answer fits at ' + width).toBe(true)
    }
  }
  expect(await audit()).toEqual([])
  await sweep()
  await page.locator('#motion').click()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  await page.locator('#text').click()
  await expect(page.locator('#transcript')).toHaveText(await live(page).textContent())
  await expect(page.locator('#transcript')).not.toContainText(c.next)
  await page.locator('#answer').click()
  await state(page, 'reveal')
  await expect(page.locator('#transcript')).toHaveText(await live(page).textContent())
  await expect(page.locator('#transcript')).toContainText(c.next)
  expect(await audit()).toEqual([])
  await page.locator('#text').click()
  await sweep()
  expect(await audit()).toEqual([])
  await page.locator('#text').click()
  await page.locator('#compare').click()
  await state(page, 'checking')
  await expect(page.locator('#transcript')).toContainText(c.blocked)
  await state(page, 'changed')
  await expect(page.locator('#transcript')).toContainText(c.allowed)
  expect(await audit()).toEqual([])
})
test.describe('manual interruption', () => {
  test.beforeEach(async ({ page }) => {
    await page.locator('#answer').click()
    await state(page, 'reveal')
    await page.locator('#compare').click()
    await expect(live(page)).toContainText('Checking')
    await page.evaluate(() => {
      window.framesSeen.length = 0
    })
    await run(page, 4, 'changed')
  })
  test('keyboard, delivered caller and unchanged focus across a real reconnect', async ({
    page,
    browserName,
  }) => {
    const ask = page.locator('#ask'),
      restore = page.locator('#restore'),
      answer = page.locator('#answer')
    expect(await page.evaluate(() => signalR.VERSION)).toBe('11.0.0')
    expect(await page.evaluate(() => window.framesSeen.some((f) => f.protocol === 'json'))).toBe(true)
    await expect(answer).toBeDisabled()
    await expect(page.locator('#warning')).toBeHidden()
    await page.keyboard.press('k')
    await expect(page.locator('#report')).toContainText('We can’t tell if ' + c.first)
    await expect(ask).toHaveAccessibleName(c.query)
    await ask.focus()
    await page.keyboard.press('Space')
    await expect(ask).toBeFocused()
    await expect(page.locator('#history li')).toHaveCount(3)
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    await expect(restore).toBeFocused()
    await page.keyboard.press('Enter')
    await state(page, 'checking')
    await expect(restore).toBeFocused()
    await expect(answer).toBeDisabled()
    await expect(page.locator('#name')).toHaveText(c.first)
    await expect(live(page)).toContainText('Checking')
    await page.keyboard.press('k')
    await state(page, 'changed')
    await expect(page.locator('#name')).toHaveText(c.next)
    await expect(restore).toBeFocused()
    await expect(answer).toBeEnabled()
    const reads = await page.evaluate(() =>
      window.framesSeen.filter((f) => f.type === 3).map((f) => f.result),
    )
    expect(reads).toEqual([
      { caller: 'first', revision: 1, answered: false },
      { caller: 'next', revision: 2, answered: false },
    ])
    if (browserName === 'chromium') {
      const session = await page.context().newCDPSession(page)
      const ax = (await session.send('Accessibility.getFullAXTree')).nodes
      const status = ax.find((n) => n.role.value === 'status')
      expect(status.properties.find((p) => p.name === 'live').value.value).toBe('polite')
      expect(
        ax.some(
          (n) =>
            n.role.value === 'StaticText' &&
            n.name?.value ===
              c.say.changed.replace('{first}', c.first).replace('{next}', c.next) + ' ' + c.allowed,
        ),
      ).toBe(true)
      expect(
        ax.some(
          (n) =>
            n.name?.value === c.restore &&
            n.properties?.some((p) => p.name === 'focused' && p.value?.value),
        ),
      ).toBe(true)
    }
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    await expect(answer).toBeFocused()
    await page.keyboard.press('Enter')
    await state(page, 'answering')
    await expect(answer).toBeDisabled()
    await state(page, 'answered')
    await page.keyboard.press('Space')
    await expect(answer).toBeFocused()
    await expect(answer).toBeDisabled()
    const answers = await page.evaluate(() => window.framesSeen.filter((f) => f.target === 'Answer'))
    expect(answers.map((f) => f.arguments)).toEqual([['next', 2]])
    expect(
      await page.evaluate(() => window.framesSeen.some((f) => f.type === 3 && f.result === true)),
    ).toBe(true)
    expect((await logMatches(page)).join(' ')).toContain('answered ' + c.next)
    await page.reload()
    await state(page, 'offer')
    await expect(page.locator('#name')).toHaveText(c.first)
  })
  test('finite retries, manual restart, same caller and text-only mode', async ({ page }) => {
    await page.locator('#text').click()
    await expect(page.locator('.art')).toBeHidden()
    await expect(page.locator('#text')).toHaveAccessibleName(c.picture)
    await expect(page.locator('#transcript')).toContainText(c.first)
    await run(page, 2, 'same', 'limit')
    await expect(page.locator('#warning')).toBeVisible()
    await state(page, 'stopped')
    await expect(page.locator('#transcript')).toContainText('Stopped retrying')
    await expect(page.locator('#answer')).toBeDisabled()
    await page.locator('#restore').click()
    await state(page, 'checking')
    await page.locator('#answer').evaluate((b) => b.click())
    expect(await page.evaluate(() => window.framesSeen.some((f) => f.target === 'Answer'))).toBe(false)
    await state(page, 'same')
    await expect(live(page)).toContainText('still waiting')
    await page.locator('#answer').click()
    await state(page, 'answered')
    expect(
      await page.evaluate(() => window.framesSeen.find((f) => f.target === 'Answer').arguments),
    ).toEqual(['first', 2])
    expect((await logMatches(page)).join(' ')).toContain('Stopped retrying')
  })
  test('interrupted lookup cannot replace a new run, empty line never unlocks', async ({ page }) => {
    await page.locator('#restore').click()
    await state(page, 'checking')
    await run(page, 30, 'gone')
    await expect(page.locator('#answer')).toBeDisabled()
    await page.locator('#restore').click()
    await state(page, 'gone')
    await expect(page.locator('#name')).toHaveText(c.empty)
    await expect(page.locator('#answer')).toBeDisabled()
    const messages = await logMatches(page)
    expect(messages.some((s) => s.includes(c.next))).toBe(false)
    await expect(page.locator('#history')).toContainText('Nobody is waiting')
  })
  test('invalid input, time boundaries, disabled shortcut, reduced motion and local reading', async ({
    page,
  }) => {
    await page.locator('#motion').click()
    await expect(page.locator('#motion')).toHaveAccessibleName(c.playName)
    await page.locator('#motion').click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('#motion')).toBeDisabled()
    await page.locator('#shortcut').uncheck()
    await page.locator('#ask').focus()
    await page.keyboard.press('k')
    await expect(page.locator('#history li')).toHaveCount(1)
    await page.locator('#minutes').fill('31')
    await page.locator('#cut').click()
    await expect(page.locator('#error')).toBeVisible()
    await expect(page.locator('#age')).toContainText('4 minutes')
    await page.locator('#minutes').fill('30')
    await page.locator('#more').click()
    await expect(page.locator('#minutes')).toHaveValue('30')
    await page.locator('#minutes').fill('1')
    await page.locator('#less').click()
    await expect(page.locator('#minutes')).toHaveValue('1')
    await run(page, 1, 'gone')
    await expect(page.locator('#warning')).toBeVisible()
    await run(page, 3, 'changed')
    await expect(page.locator('#warning')).toBeHidden()
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    await page.locator('#guide summary').click()
    await expect(page.locator('#guide blockquote')).toHaveText(c.quote)
    await page.locator('#guide summary').click()
    await expect(page.locator('main')).toHaveAttribute('data-phase', 'retrying')
    await page.locator('.contract summary').click()
    await expect(page.locator('tbody tr')).toHaveCount(phases.length)
    for (const [i, p] of phases.entries()) {
      const row = page.locator('tbody tr').nth(i)
      await expect(row.locator('th')).toHaveText(c.status[p])
      await expect(row.locator('td').last()).toHaveText(c.focusRules[p])
    }
    await expect(page.locator('tr[aria-current] td').first()).toHaveText(await live(page).textContent())
  })
  test('no overflow, no automated accessibility violations, control labels fit', async ({ page }) => {
    await page.evaluate(axe.source)
    await page.locator('.contract summary').click()
    await page.locator('#guide summary').click()
    const audit = () =>
      page.evaluate(async () =>
        (await axe.run()).violations.map((v) => [v.id, v.nodes.map((x) => x.target)]),
      )
    expect(await audit()).toEqual([])
    await page.locator('#mode').selectOption('limit')
    for (const width of [
      320, 360, 370, 371, 390, 500, 740, 741, 768, 920, 921, 1024, 1140, 1141, 1280, 1440, 1920,
    ]) {
      await page.setViewportSize({ width, height: 844 })
      const overflow = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('button,td,th,.display,header,select')]
          .filter((x) => x.scrollWidth > x.clientWidth + 1)
          .map((x) => x.id || x.tagName),
      )
      expect(overflow, String(width)).toEqual([])
    }
    await page.locator('#text').click()
    expect(await audit()).toEqual([])
  })
  test('a stale peer reply is refused and a new cut recovers', async ({ page }) => {
    await page.evaluate(() => {
      const real = MessagePort.prototype.postMessage
      MessagePort.prototype.postMessage = function (data, ...args) {
        if (typeof data === 'string' && data.includes('"revision":2')) {
          data = data.replace('"revision":2', '"revision":1')
          MessagePort.prototype.postMessage = real
        }
        real.call(this, data, ...args)
      }
    })
    await page.locator('#restore').press('Enter')
    await state(page, 'failed')
    await expect(page.locator('#restore')).toBeFocused()
    await expect(page.locator('#answer')).toBeDisabled()
    await expect(page.locator('#name')).toHaveText(c.first)
    await expect(live(page)).toContainText(c.say.failed)
    await run(page, 7, 'changed')
    await page.locator('#restore').press('Enter')
    await state(page, 'changed')
    await expect(page.locator('#answer')).toBeEnabled()
  })
})
