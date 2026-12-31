import { chromium } from 'playwright'
import { preview } from 'vite'
import { existsSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa', { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 4176 }, base: '/taray/' })
const url = server.resolvedUrls.local[0],
  errors = [],
  external = []
let browser
try {
  browser = await chromium.launch({
    channel: existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
      ? 'msedge'
      : undefined,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--no-first-run'],
  })
  async function make(width, height, hasTouch = false) {
    const p = await browser.newPage({ viewport: { width, height }, hasTouch, isMobile: hasTouch })
    p.setDefaultTimeout(45000)
    p.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('icon name was not found')) {
        console.log('ERROR', m.text())
        errors.push(m.text())
      } else if (m.type() === 'warning') console.log(m.text().slice(0, 220))
    })
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e)
    })
    p.on('request', (r) => {
      if (r.url().startsWith('http') && !r.url().startsWith(url)) external.push(r.url())
    })
    await p.addInitScript(() => {
      let rng = 7085
      Math.random = () => {
        rng = (rng * 16807) % 2147483647
        return rng / 2147483647
      }
      window.times = []
      const measure = (t) => {
        window.times.push(t)
        requestAnimationFrame(measure)
      }
      requestAnimationFrame(measure)
      const A = window.AudioContext
      window.AudioContext = class extends A {
        constructor(...args) {
          super(...args)
          window.audioTest = this
        }
      }
    })
    await p.goto(url)
    await p.evaluate(() => document.fonts.ready)
    return p
  }
  const p = await make(1366, 768)
  const shot = async (name, tab = p) => {
    await tab.screenshot({ path: 'qa/' + name + '.png', timeout: 45000 })
    console.log(name)
  }
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]:visible')
      .first()
      .click()
  const key = (k) => p.keyboard.press(k)
  await p.waitForTimeout(550)
  await shot('title')
  await click('pipes')
  await p.locator('#panel').waitFor()
  await click('pipe3')
  await p.waitForTimeout(1650)
  await shot('garage')
  await p.mouse.move(725, 360)
  await p.mouse.down()
  await p.mouse.move(1010, 360, { steps: 10 })
  await p.mouse.up()
  await shot('tricycle')
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('bomba-v1')).pipe), 3)
  await click('rev')
  await click('start')
  await p.locator('#hud').waitFor()
  await p.waitForTimeout(1000)
  await shot('chase')
  console.log('Audio', await p.evaluate(() => window.audioTest.state))
  assert.equal(await p.evaluate(() => window.audioTest.state), 'running')
  await key('e')
  await p.waitForFunction(() => document.getElementById('mode').textContent.includes('Drop'))
  await p.keyboard.down('b')
  await p.waitForTimeout(650)
  await p.keyboard.up('b')
  await p.waitForFunction(() => parseInt(document.getElementById('score').textContent) > 0)
  await shot('bomba')
  await p.keyboard.down('w')
  await p.waitForFunction(() => Number(document.getElementById('speed').textContent) > 8)
  await p.waitForTimeout(1000)
  await shot('ride')
  await p.keyboard.up('w')
  await key('c')
  await p.waitForTimeout(300)
  await shot('driver')
  await key('c')
  await p.waitForTimeout(300)
  await shot('cinematic')
  await key('m')
  await p.waitForTimeout(400)
  await shot('overhead')
  await key('m')
  const driveToStop = async () => {
    await p.keyboard.down('w')
    try {
      await p.waitForFunction(
        () => {
          const d = Number(document.getElementById('goal').textContent.match(/(\d+) m$/i)?.[1]),
            s = Number(document.getElementById('speed').textContent) / 3.6
          return d <= 5 + (s * s) / 38
        },
        null,
        { timeout: 50000 },
      )
    } catch (e) {
      await shot('stuck')
      throw e
    }
    await p.keyboard.up('w')
    await p.keyboard.down('Space')
    await p.waitForFunction(() => Number(document.getElementById('speed').textContent) === 0)
    await p.keyboard.up('Space')
  }
  await key('g')
  await driveToStop()
  await key('e')
  await p.locator('[data-act="fill25"]').waitFor()
  await shot('fuel')
  await click('fill25')
  await p.waitForFunction(() => document.getElementById('cash').textContent === '₱125')
  await driveToStop()
  await shot('destination')
  await key('e')
  await p.waitForFunction(() => document.getElementById('mode').textContent === 'Pickup')
  assert.ok(Number((await p.locator('#cash').textContent()).slice(1)) > 125)
  await shot('paid')
  await key('Escape')
  await click('shop')
  await click('buy6')
  await click('drive')
  await key('Escape')
  await click('giveup')
  await shot('end')
  await click('start')
  await p.locator('#hud').waitFor()
  await key('e')
  await p.keyboard.down('w')
  const stats = await p.evaluate(async () => {
    window.times = []
    await new Promise((r) => setTimeout(r, 3400))
    const a = window.times
    return {
      frames: a.length,
      seconds: (a.at(-1) - a[0]) / 1000,
      fps: ((a.length - 1) * 1000) / (a.at(-1) - a[0]),
    }
  })
  console.log('Stats', stats)
  writeFileSync('qa/performance.json', JSON.stringify(stats))
  await p.keyboard.up('w')
  await p.keyboard.down('b')
  await p.waitForFunction(() => document.getElementById('wanted').textContent.includes('Police pursuit'))
  await shot('pursuit')
  await p.keyboard.up('b')
  await key('Escape')
  await click('settings')
  await p.selectOption('[data-setting=quality]', '0')
  await p.check('[data-setting=mute]')
  await click('back')
  await click('drive')
  await p.reload()
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('bomba-v1')).mute), true)
  assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('bomba-v1')).owned.includes(6)))
  await p.close()
  const mobile = await make(844, 390, true)
  await mobile.waitForTimeout(550)
  await shot('mobile-title', mobile)
  await mobile.tap('#start')
  await mobile.locator('#hud').waitFor()
  await mobile.waitForTimeout(900)
  await shot('mobile', mobile)
  await mobile.tap('#interact')
  const tap = await mobile.locator('[data-key=gas]').boundingBox()
  const session = await mobile.context().newCDPSession(mobile)
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: tap.x + 20, y: tap.y + 20 }],
  })
  await mobile.waitForFunction(() => Number(document.getElementById('speed').textContent) > 4)
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await mobile.setViewportSize({ width: 390, height: 844 })
  await mobile.waitForTimeout(300)
  await shot('portrait', mobile)
  await mobile.tap('[data-act=pause]')
  await mobile.tap('#panel [data-act=pipes]')
  await mobile.waitForTimeout(350)
  await shot('portrait-garage', mobile)
  assert.deepEqual(external, [])
  assert.deepEqual(errors, [])
  console.log('Browser QA passed')
} finally {
  await browser?.close()
  server.httpServer.closeAllConnections()
  server.httpServer.close()
}
