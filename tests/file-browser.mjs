import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
    ? 'msedge'
    : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 220))
  })
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 220)))
  page.on('request', (r) => {
    if (r.url().startsWith('http') || (r.url().startsWith('file:') && !r.url().endsWith('.html')))
      errors.push(r.url().slice(0, 90))
  })
  page.setDefaultTimeout(20000)
  await page.goto(pathToFileURL('Taray-Taray-Bomba.html').href)
  await page.waitForTimeout(850)
  console.log('Title', await page.title(), errors)
  assert.ok(
    await page
      .locator('#home')
      .evaluate((e) => getComputedStyle(e).backgroundImage.includes('data:image/png')),
  )
  await page.click('#start')
  await page.locator('#hud').waitFor()
  await page.keyboard.press('e')
  await page.keyboard.down('w')
  await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 6)
  await page.keyboard.up('w')
  await page.keyboard.down('b')
  await page.waitForTimeout(500)
  await page.keyboard.up('b')
  await page.waitForFunction(() => Number(document.querySelector('#score').textContent) > 0)
  await page.screenshot({ path: 'qa/standalone.png' })
  assert.deepEqual(errors, [])
  console.log('Offline file launch, pickup, drive, Bomba and resources passed.')
} finally {
  await browser.close()
}
