import { test, expect } from '@playwright/test'
import axe from 'axe-core'
import { phases, initial, minuteMs } from '../lib/desk.js'
import { c } from '../copy.js'

async function state(page, phase) {
  await expect(page.locator('main')).toHaveAttribute('data-phase', phase, { timeout: 10000 })
  const head = c.headlines[phase].join(' ').replace('{name}', await page.locator('#name').textContent())
  await expect(page.locator('h1')).toHaveText(head)
  const rect = await page.locator('#answer').boundingBox()
  expect(rect.height).toBeGreaterThanOrEqual(44)
  if (phases.includes(phase)) {
    // The illustrated desk shows a badge and text mode shows the full status.
    await expect(page.locator('#badge:visible, #transcript:visible')).toHaveCount(1)
    await expect(page.locator('#answer')).toHaveAttribute(
      'aria-disabled',
      String(phase !== 'same' && phase !== 'changed'),
    )
  }
}
const live = (page) => page.getByRole('status')
const errors = new WeakMap()
test.beforeEach(async ({ page, baseURL }) => {
  const issues = []
  errors.set(page, issues)
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text())
  })
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== new URL(baseURL).origin) issues.push(r.url())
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
  await expect(page.locator('#answer')).toBeEnabled()
  await page.evaluate(() => {
    const invoke = signalR.HubConnection.prototype.invoke
    window.invocations = []
    signalR.HubConnection.prototype.invoke = async function (...args) {
      const entry = { state: this.state, args }
      window.invocations.push(entry)
      try {
        return await invoke.call(this, ...args)
      } catch (error) {
        entry.error = error.message
        throw error
      }
    }
  })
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

const wordCount = (page) =>
  page.evaluate(() => {
    const last = document.querySelector('#scenario').hidden ? '#guide summary' : '#scenario-title'
    return ['header', '.hero', '.caption', last]
      .map((selector) => document.querySelector(selector).innerText)
      .join(' ')
      .trim()
      .split(/\s+/).length
  })
const widths = [
  320, 360, 370, 371, 390, 440, 441, 500, 740, 741, 768, 920, 921, 1024, 1140, 1141, 1280, 1440, 1920,
]
async function checkFit(page) {
  const overflow = await page.evaluate(() => {
    const button = document.querySelector('#answer').getBoundingClientRect()
    const screen = document.querySelector('.display').getBoundingClientRect()
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      small: button.height < 44,
      outside:
        button.bottom > screen.bottom + 1 ||
        button.top < screen.top - 1 ||
        button.right > screen.right + 1,
    }
  })
  expect(overflow).toEqual({ overflow: false, small: false, outside: false })
}
test('opening lines stay in place through the warning, fade and decision', async ({ page }) => {
  await page.clock.install()
  await page.reload()
  await state(page, 'warning')
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 250))
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.brand')).toHaveText('iceBar, minute four')
  await expect(page.locator('#condition')).toHaveText('Simulated')
  await expect(page.locator('#source a')).toHaveText('ComputerTalk’s iceBar guide, p. 9')
  await expect(page.locator('#source p')).toHaveText('Live iceBar may show more.')
  await expect(page.locator('#ask')).toHaveAccessibleName('Check link and last update')
  const top = new Map()
  const sizes = page.viewportSize().width > 740 ? [1440, 1024] : [390, 320]
  for (let minute = 0; minute <= initial.minutes; minute++) {
    if (minute) await page.clock.fastForward(minuteMs)
    await expect(page.locator('#elapsed')).toHaveText(c.timer(minute))
    const decision = minute === initial.minutes
    const headline = decision ? 'Would you press Answer?' : 'The warning fades before the link is back.'
    await expect(page.locator('h1')).toHaveAccessibleName(headline)
    const announcement = await live(page).textContent()
    expect(announcement).toContain(c.first)
    if (decision) expect(announcement).toContain(headline)
    for (const width of sizes) {
      await page.setViewportSize({ width, height: 844 })
      const { y } = await page.locator('.scene').boundingBox()
      if (!minute) top.set(width, y)
      expect(Math.abs(y - top.get(width))).toBeLessThan(1)
      const lines = await page.locator('h1 > *').evaluateAll((parts) =>
        parts.map((el) => {
          const lineHeight = parseFloat(getComputedStyle(el).lineHeight)
          return Math.round(el.getBoundingClientRect().height / lineHeight)
        }),
      )
      expect(lines, String(width)).toEqual([1, 1])
      expect(await wordCount(page)).toBeLessThanOrEqual(60)
    }
    await page.locator('#text').click()
    await expect(page.locator('#transcript')).toHaveText(announcement)
    expect(await wordCount(page)).toBeLessThanOrEqual(60)
    await page.locator('#text').click()
  }
})
test('warning, clock, offline Answer rejection, confirmed pickup and next exercise', async ({
  page,
  browserName,
}) => {
  const answer = page.locator('#answer')
  await expect(page.locator('header > *')).toHaveCount(2)
  await expect(page.locator('#condition')).toHaveText(c.exampleLabel)
  await expect(page.locator('#warning')).toHaveText(c.warning)
  await expect(page.locator('#warning')).toBeVisible()
  await expect(page.locator('#source blockquote')).toHaveText(c.quote)
  await expect(page.locator('#source a')).toHaveAttribute('href', /#page=17$/)
  await expect(page.locator('#source p')).toHaveText(c.caveat)
  // WebKit can round the intersection ratio down even when all four edges fit.
  const source = page.locator('#source')
  await expect(source).toBeVisible()
  expect(
    await source.evaluate((element) => {
      const { top, right, bottom, left } = element.getBoundingClientRect()
      return top >= 0 && left >= 0 && right <= innerWidth && bottom <= innerHeight
    }),
  ).toBe(true)
  await expect(page.locator('#scenario')).toBeHidden()
  await expect(page.locator('#age')).toBeHidden()
  await expect(page.locator('.caption a')).toHaveAccessibleName(c.madeBy + ' ' + c.author)
  await expect(page.locator('.caption a')).toHaveAttribute('href', 'https://github.com/PohTeyToe')
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await answer.focus()
  await state(page, 'offer')
  await expect(page.locator('#elapsed')).toHaveText(c.timer(initial.minutes))
  await expect(page.locator('.ticks .filled')).toHaveCount(initial.minutes)
  await expect(page.locator('#warning')).toBeHidden()
  await expect(page.locator('#flash')).toBeHidden()
  await expect(page.locator('main')).toHaveClass(/offline/)
  await expect(page.locator('#name')).toHaveText(c.first)
  await expect(answer).toBeEnabled()
  await expect(answer).toBeFocused()
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await page.locator('#guide summary').click()
  await expect(page.locator('#guide blockquote')).toBeVisible()
  await expect(page.locator('#guide blockquote')).toHaveText(c.fullWarning)
  await page.locator('#guide summary').click()
  await answer.focus()
  await page.keyboard.press('Space')
  await state(page, 'retrying')
  await expect(live(page)).toContainText(c.missed)
  await expect(page.locator('.instructions p')).toHaveText(c.testHint)
  expect(c.testHint).toContain('Press K or “' + c.query + '”')
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await expect(page.locator('#intro')).toContainText(c.missed)
  await expect(answer).toBeDisabled()
  await expect(answer).toBeFocused()
  await expect(page.locator('#age')).toContainText('4 minutes')
  expect(await calls(page)).toEqual([['Current']])
  const attempts = await page.evaluate(() => window.invocations)
  expect(attempts).toEqual([
    {
      state: 'Reconnecting',
      args: ['Answer', 'first', 1],
      error: expect.stringContaining('Cannot send data'),
    },
  ])
  await page.locator('#restore').press('Enter')
  await state(page, 'checking')
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await expect(answer).toBeDisabled()
  await state(page, 'changed')
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await expect(page.locator('#restore')).toBeFocused()
  await expect(answer).toBeEnabled()
  await page.keyboard.press(tab(browserName))
  await expect(answer).toBeFocused()
  await page.keyboard.press('Space')
  await state(page, 'answered')
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  expect(await calls(page)).toEqual([['Current'], ['Current'], ['Answer', 'next', 2]])
  await page.keyboard.press(tab(browserName))
  await expect(page.locator('#another')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#minutes')).toBeFocused()
  await expect(page.locator('#scenario')).toBeInViewport()
  await page.locator('#restart').click()
  await state(page, 'warning')
  await expect(answer).toBeFocused()
  await expect(page.locator('#name')).toHaveText(c.first)
})
test('pause holds the clock, status works without pickup, accessible at both widths', async ({
  page,
}) => {
  await page.locator('#motion').click()
  const clock = page.locator('#elapsed')
  const frozen = await clock.textContent()
  await page.waitForTimeout(minuteMs + 150)
  await expect(clock).toHaveText(frozen)
  expect(
    await page.evaluate(() => document.getAnimations().every((a) => a.playState !== 'running')),
  ).toBe(true)
  await page.evaluate(axe.source)
  const audit = () =>
    page.evaluate(async () =>
      (await axe.run()).violations.map((v) => [v.id, v.nodes.map((x) => x.target)]),
    )
  expect(await audit()).toEqual([])
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 })
    await checkFit(page)
  }
  await page.locator('#motion').click()
  await state(page, 'offer')
  expect(await audit()).toEqual([])
  await page.locator('#text').click()
  await expect(page.locator('#transcript')).toHaveText(await live(page).textContent())
  await expect(page.locator('#transcript')).not.toContainText(c.next)
  await expect(page.locator('#ask')).toHaveAccessibleName(c.query)
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await page.locator('#ask').press('Enter')
  await state(page, 'retrying')
  await expect(page.locator('#ask')).toBeFocused()
  await expect(page.locator('#transcript')).toContainText(c.first)
  await expect(page.locator('#transcript')).toContainText(c.blocked)
  await expect(page.locator('#transcript')).toContainText('4 minutes')
  await expect(live(page)).not.toContainText(c.missed)
  expect(await page.evaluate(() => window.invocations)).toEqual([])
  expect(await audit()).toEqual([])
})
test('retry minutes update silently until status is requested, then reset for a new run', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await state(page, 'offer')
  const ask = page.locator('#ask')
  await ask.press('Enter')
  await state(page, 'retrying')
  const history = page.locator('#history li')
  const first = await live(page).textContent()
  const records = await history.count()
  expect(first).toContain(c.age(4))
  await page.evaluate(() => {
    window.liveMutations = 0
    new MutationObserver(() => window.liveMutations++).observe(document.querySelector('#live'), {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  await expect(page.locator('#age')).toHaveText(c.age(5))
  await expect(page.locator('#report')).toContainText(c.age(5))
  await expect(ask).toBeFocused()
  await expect(live(page)).toHaveText(first)
  await expect(history).toHaveCount(records)
  expect(await page.evaluate(() => window.liveMutations)).toBe(0)
  await page.keyboard.press('k')
  await expect(live(page)).toContainText(c.age(5))
  await expect(history).toHaveCount(records + 1)
  await page.locator('#text').click()
  await expect(page.locator('#transcript')).toContainText(c.age(6))
  await expect(live(page)).toContainText(c.age(5))
  await expect(history).toHaveCount(records + 1)
  await ask.press('Enter')
  await expect(live(page)).toContainText(c.age(6))
  await expect(history).toHaveCount(records + 2)
  await run(page, 2, 'same')
  await expect(page.locator('#transcript')).toContainText(c.age(3))
  await expect(page.locator('#warning')).toBeHidden()
  await expect(live(page)).toContainText(c.age(2))
  await expect(history).toHaveCount(1)
  await page.locator('#restore').press('Enter')
  await state(page, 'same')
  await expect(page.locator('#age')).toHaveText(c.fresh)
  await expect(page.locator('#transcript')).not.toContainText('Last update')
})
test('reduced motion starts at the decision, with a static fallback if scripting is off', async ({
  page,
  browser,
  baseURL,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await state(page, 'offer')
  await expect(page.locator('#elapsed')).toHaveText('4 min')
  await expect(page.locator('#motion')).toBeDisabled()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  await page.locator('#text').click()
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await page.locator('#text').click()
  await page.keyboard.press('k')
  await state(page, 'retrying')
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await expect(page.locator('#answer')).toBeDisabled()
  await expect(page.locator('#report')).toContainText(c.first)
  await expect(page.locator('#scenario .inputs')).not.toBeInViewport()
  await run(page, 1, 'changed')
  await page.keyboard.press('k')
  await expect(page.locator('#warning')).toBeVisible()
  await expect(page.locator('#report')).toContainText(c.age(1))
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  await page.locator('#text').click()
  await expect(page.locator('#transcript')).toHaveText(await live(page).textContent())
  expect(await wordCount(page)).toBeLessThanOrEqual(60)
  const other = await browser.newPage({ javaScriptEnabled: false })
  try {
    await other.goto(baseURL)
    await expect(other).toHaveTitle('The warning fades before the link is back · iceBar, minute four')
    await expect(other.locator('noscript h1')).toHaveText(c.brand)
    await expect(other.locator('noscript p')).toHaveText(c.noScript)
    const canonical = 'https://minute-four-demo.vercel.app/'
    const preview = new URL('assets/preview.png', canonical)
    await expect(other.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical)
    const metadata = {
      'og:type': 'website',
      'og:site_name': c.brand,
      'og:image:type': 'image/png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'twitter:card': 'summary_large_image',
    }
    for (const key of ['og', 'twitter']) {
      metadata[key + ':url'] = canonical
      metadata[key + ':title'] = c.title
      metadata[key + ':description'] = c.description
      metadata[key + ':image'] = preview.href
      metadata[key + ':image:alt'] = c.previewAlt
    }
    for (const [key, value] of Object.entries(metadata)) {
      const attribute = key.startsWith('og:') ? 'property' : 'name'
      const tag = other.locator(`meta[${attribute}="${key}"]`)
      await expect(tag).toHaveAttribute('content', value)
    }
    // Decode the local file without contacting the public site.
    const size = await page.evaluate(async (path) => {
      const image = new Image()
      image.src = path
      await image.decode()
      return [image.naturalWidth, image.naturalHeight]
    }, preview.pathname)
    expect(size).toEqual([1200, 630])
  } finally {
    await other.close()
  }
})
test.describe('manual interruption', () => {
  test.beforeEach(async ({ page }) => {
    await page.locator('#ask').click()
    await state(page, 'retrying')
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
    await state(page, 'warning')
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
    const initialStatus = await live(page).textContent()
    const age = async () => Number((await page.locator('#age').textContent()).match(/\d+/)[0])
    const beforeInvalid = await age()
    await page.locator('#minutes').fill('31')
    await page.locator('#cut').click()
    await expect(page.locator('#error')).toBeVisible()
    await expect(page.locator('#minutes')).toBeFocused()
    // An invalid submission leaves the same exercise running. Its age can still advance.
    await state(page, 'retrying')
    expect(await age()).toBeGreaterThanOrEqual(beforeInvalid)
    expect(await logMatches(page)).toEqual([c.invalid(1, 30), initialStatus])
    expect(await calls(page)).toEqual([['Current']])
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
    await expect(page.locator('#guide blockquote')).toHaveText(c.fullWarning)
    await expect(page.locator('#guide .recovery')).toHaveText(c.quote)
    await page.locator('#guide summary').click()
    await expect(page.locator('main')).toHaveAttribute('data-phase', 'retrying')
    await page.locator('.contract summary').click()
    await expect(page.locator('tbody tr')).toHaveCount(phases.length)
    for (const [i, p] of phases.entries()) {
      const row = page.locator('tbody tr').nth(i)
      await expect(row.locator('th')).toHaveText(c.status[p])
      await expect(row.locator('td').last()).toHaveText(c.focusRules[p])
    }
    // Compare in one task so a silent tick cannot fall between the two reads.
    const [active, reading] = await page.locator('#ask').evaluate((button) => {
      button.click()
      return [
        document.querySelector('tr[aria-current] td').textContent,
        document.querySelector('#live').textContent,
      ]
    })
    expect(active).toContain(c.status.retrying)
    expect(active).toBe(reading)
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
    await expect(page.locator('#ask')).toHaveAccessibleName(c.query)
    await expect(page.locator('.instructions p')).toContainText(c.query)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 })
      await checkFit(page)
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
  test('a stale reply is refused, Try again repeats the read without a cut', async ({ page }) => {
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
    await expect(page.locator('#condition')).toHaveText(c.live)
    await expect(page.locator('#badge')).toHaveText(c.status.failed)
    await expect(page.locator('#restore')).toBeFocused()
    await expect(page.locator('#answer')).toBeDisabled()
    await expect(page.locator('#name')).toHaveText(c.first)
    await expect(live(page)).toContainText(c.say.failed)
    await page.getByRole('button', { name: c.retry }).press('Enter')
    await state(page, 'checking')
    await expect(page.locator('#answer')).toBeDisabled()
    await state(page, 'changed')
    await expect(page.locator('#restore')).toBeFocused()
    expect(await calls(page)).toEqual([['Current'], ['Current'], ['Current']])
    expect(
      await page.evaluate(() => window.framesSeen.filter((f) => f.protocol === 'json').length),
    ).toEqual(2)
    await expect(page.locator('#answer')).toBeEnabled()
  })
})
