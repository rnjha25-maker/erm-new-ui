#!/usr/bin/env node
/**
 * Screenshots the app through CDP with explicit device-metric emulation.
 *
 * `chrome --screenshot --window-size` is not equivalent: it sets the window,
 * not the layout viewport, so a narrow capture can crop a wide layout and
 * look like an overflow that is not there. Emulation.setDeviceMetricsOverride
 * is what the measurement harness uses, so screenshots must use it too or the
 * two disagree.
 *
 * Usage: node scripts/verify/shoot.mjs <url> <outDir> [WxH ...]
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [url = 'http://localhost:5222/', outDir = '/tmp/shots', ...sizes] = process.argv.slice(2)
const VIEWPORTS = (sizes.length > 0 ? sizes : ['1280x620', '390x780', '320x700']).map((s) => {
  const [width, height] = s.split('x').map(Number)
  return { width, height, label: s }
})

const PORT = 9341
const profile = mkdtempSync(join(tmpdir(), 'chrome-shoot-'))
mkdirSync(outDir, { recursive: true })

const chrome = spawn(
  '/usr/bin/google-chrome',
  [
    '--headless=new',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile,
    '--no-first-run',
    '--no-sandbox',
    '--disable-gpu',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

try {
  const browserWs = await waitForDevtools()

  for (const viewport of VIEWPORTS) {
    const socket = new WebSocket(browserWs)
    let id = 0
    const pending = new Map()

    await new Promise((resolve, reject) => {
      socket.onopen = resolve
      socket.onerror = () => reject(new Error('socket failed'))
    })
    socket.onmessage = (event) => {
      const msg = JSON.parse(event.data)
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id)
        pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message))
        else resolve(msg.result)
      }
    }
    const send = (method, params = {}, sessionId) =>
      new Promise((resolve, reject) => {
        id += 1
        pending.set(id, { resolve, reject })
        socket.send(JSON.stringify({ id, method, params, sessionId }))
      })

    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })

    await send(
      'Emulation.setDeviceMetricsOverride',
      { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: false },
      sessionId,
    )
    await send('Page.enable', {}, sessionId)
    await send('Page.navigate', { url }, sessionId)
    await new Promise((resolve) => setTimeout(resolve, 2500))

    // Report the layout viewport actually in force, so the capture can be
    // trusted against the measurement run.
    const { result } = await send(
      'Runtime.evaluate',
      {
        expression:
          '({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth })',
        returnByValue: true,
      },
      sessionId,
    )

    const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
    const file = join(outDir, 'login-' + viewport.label + '.png')
    writeFileSync(file, Buffer.from(data, 'base64'))

    console.log(
      viewport.label.padEnd(10) +
        ' layout viewport ' +
        String(result.value.client).padStart(5) +
        'px  scrollWidth ' +
        String(result.value.scroll).padStart(5) +
        'px  ' +
        (result.value.scroll > result.value.client + 1 ? 'OVERFLOWS' : 'clean') +
        '  -> ' +
        file,
    )

    await send('Target.closeTarget', { targetId })
    socket.close()
  }
} finally {
  chrome.kill('SIGKILL')
  await new Promise((resolve) => setTimeout(resolve, 300))
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    // leave it to the OS
  }
}

async function waitForDevtools() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:' + PORT + '/json/version')
      const json = await res.json()
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error('headless Chrome did not expose a devtools endpoint')
}
