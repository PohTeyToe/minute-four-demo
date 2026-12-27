// With the local site running, use node tests/preview.mjs to regenerate the share image.
import { chromium } from '@playwright/test'
import { readFileSync, renameSync } from 'node:fs'
import { baseURL } from './base.mjs'
import assert from 'node:assert/strict'

const card = `
  * { animation: none !important; transition: none !important }
  body { padding: 0 }
  .tools, .actions, .caption, #source, #guide, #timeline { display: none }
  header { position: absolute; z-index: 1; top: 76px; left: 48px; height: auto }
  .brand { font-size: 39px; gap: 12px }
  .brand img { width: 60px; height: 60px }
  .hero { display: block; height: 630px; border-radius: 0 }
  .intro { position: absolute; top: 197px; left: 50px; padding: 0; width: 415px }
  .strip { margin-bottom: 28px }
  .opening .eyebrow { font-size: 30px; padding: 6px 16px }
  .opening h1 { min-height: 0 }
  .opening:not([data-phase='offer']) h1 > * { font-size: 55px; line-height: 1.02 }
  .opening:not([data-phase='offer']) h1 em { font-size: 72px; text-wrap: balance }
  #warning { font-size: 32px; padding: 8px 20px; gap: 12px }
  #warning svg { width: 34px; height: 34px }
  .scene { position: absolute; width: 798px; top: 0; left: 460px }
  .spark { opacity: 1 }
  .opening:not(.plain) .display { gap: 34px }
  #face { width: 98px }
  .caller { gap: 21px }
  .opening:not(.plain) #name { font-size: 48px }
  .opening:not(.plain) #answer { font-size: 38px; min-height: 86px; padding: 0 44px; gap: 18px }
  #answer svg { width: 36px; height: 36px }
`
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: 'no-preference',
  })
  const styles = readFileSync(new URL('../style.css', import.meta.url), 'utf8')
  await page.route('**/style.css', (route) =>
    route.fulfill({ contentType: 'text/css', body: styles + card }),
  )
  await page.goto(baseURL)
  await page.waitForSelector('main[data-phase="warning"] #warning')
  // Pause the local desk before the warning fades, even on a slow render.
  await page.locator('#motion').evaluate((button) => button.click())
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (image) => image.decode()))
  })
  const intro = await page.locator('.intro').boundingBox()
  const display = await page.locator('.display').boundingBox()
  assert.ok(intro.y + intro.height < 595 && display.x + display.width < 1200)
  const file = new URL('../assets/preview.png', import.meta.url)
  const temp = new URL('preview.tmp.png', file)
  await page.screenshot({ path: temp.pathname })
  renameSync(temp, file)
} finally {
  await browser.close()
}
