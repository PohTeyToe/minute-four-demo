// Run against the static site on 5314. No screenshots enter the published tree.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const folder = new URL('../../shots-final/', import.meta.url)
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ headless: true })
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width === 1440 ? 900 : 844 } })
    const phase = (state) => page.waitForSelector('main[data-phase="' + state + '"]', { timeout: 9000 })
    const byId = (id) => page.locator('#' + id)
    const shot = async (name, expected, options = {}) => {
      await phase(expected)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({
        path: new URL(width + '-' + name + '.png', folder).pathname,
        fullPage: true,
        animations: 'disabled',
        ...options,
      })
      assert.equal(await page.locator('main').getAttribute('data-phase'), expected, name)
    }
    const recordFocus = async (label) => {
      const cdp = await page.context().newCDPSession(page)
      const ax = await cdp.send('Accessibility.getFullAXTree')
      const controls = ax.nodes
        .filter((x) => ['button', 'status'].includes(x.role.value))
        .map((n) => ({
          role: n.role.value,
          name: n.name?.value,
          description: n.description?.value,
          properties: n.properties.map((p) => [p.name, p.value.value]),
        }))
      await writeFile(new URL(width + '-' + label + '.json', folder), JSON.stringify(controls, null, 2))

      await cdp.detach()
    }
    await page.goto('http://127.0.0.1:5314/')
    await page.waitForSelector('#answer[aria-disabled="false"]')
    await page.evaluate(() => document.fonts.ready)
    await shot('01-maya', 'offer')
    await recordFocus('opening')
    await byId('answer').press('Space')
    await shot('02-taking-call', 'taking')
    await shot('03-you-answered-leo', 'reveal')
    await recordFocus('first-result')
    await byId('compare').press('Enter')
    await shot('04-checking-before-answer', 'checking')
    await recordFocus('checking')
    await shot('05-leo-confirmed', 'changed')
    await recordFocus('confirmed')
    await byId('answer').press('Space')
    await shot('06-checked-pickup', 'answering')
    await shot('07-checked-call', 'answered')
    await byId('restart').click()
    await page.waitForSelector('#answer[aria-disabled="false"]')
    await byId('text').click()
    await shot('08-text-maya', 'offer')
    await byId('answer').press('Enter')
    await shot('09-text-leo', 'reveal')
    await byId('text').click()
    await page.locator('#guide summary').click()
    await shot('10-sources', 'reveal')
    await page.locator('#guide summary').click()
    await byId('compare').press('Enter')
    await phase('checking')
    await byId('cut').press('Enter')
    await phase('retrying')
    await page.waitForFunction(
      () => getComputedStyle(document.getElementById('flash')).visibility === 'hidden',
    )
    await shot('11-return', 'retrying')
    await byId('ask').press('Enter')
    await shot('12-status', 'retrying')
    await byId('motion').click()
    await shot('13-paused', 'retrying')
    await byId('motion').click()
    await byId('text').click()
    await shot('14-text', 'retrying')
    await byId('text').click()
    await byId('minutes').fill('31')
    await byId('cut').click()
    await shot('15-invalid', 'retrying')
    await byId('minutes').fill('2')
    await byId('mode').selectOption('limit')
    await byId('outcome').selectOption('same')
    await byId('cut').press('Enter')
    await byId('warning').waitFor()
    await shot('16-warning', 'retrying')
    await shot('17-stopped', 'stopped')
    await byId('restore').press('Enter')
    await shot('18-checking', 'checking')
    await shot('19-same', 'same')
    await byId('minutes').fill('7')
    await byId('outcome').selectOption('gone')
    await byId('mode').selectOption('keep')
    await byId('cut').press('Enter')
    await phase('retrying')
    await page.waitForTimeout(110)
    await byId('restore').press('Enter')
    await shot('20-restoring', 'restoring')
    await shot('21-gone', 'gone')
    await byId('outcome').selectOption('changed')
    await byId('minutes').fill('4')
    await byId('cut').press('Enter')
    await phase('retrying')
    await byId('ask').press('Enter')
    await byId('restore').press('Enter')
    await shot('22-waiting', 'checking')
    await shot('23-changed', 'changed')
    await recordFocus('focus')
    await byId('answer').press('Space')
    await shot('24-answering', 'answering')
    await shot('25-answered', 'answered')
    await page.locator('.contract summary').click()
    await shot('26-rules', 'answered')
    await page.locator('.contract summary').click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await byId('cut').press('Enter')
    await shot('27-motion-off', 'retrying')
    // Corrupt only the local test peer's return revision, to exercise failure.
    await page.evaluate(() => {
      const real = MessagePort.prototype.postMessage
      MessagePort.prototype.postMessage = function (data, ...args) {
        if (typeof data === 'string') data = data.replace('"revision":2', '"revision":1')
        real.call(this, data, ...args)
      }
    })
    await byId('restore').press('Enter')
    await shot('28-stale-reply', 'failed')
    await page.close()
    console.log('Captured', width)
  }
} finally {
  await browser.close()
}
