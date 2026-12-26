#!/usr/bin/env node
/**
 * Two shots:
 *   1. Super Admin on the Licensing screen (the per-tenant dashboard).
 *   2. A Northwind user hitting the expired-licence lock-out screen.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL = process.argv[2] ?? 'http://localhost:5268/'
const OUT = '/tmp/shots-licensing'
const PORT = 9369
mkdirSync(OUT, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const profile = mkdtempSync(join(tmpdir(), 'chrome-lic-'))
const chrome = spawn(
  '/usr/bin/google-chrome',
  ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
    '--no-first-run', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', 'about:blank'],
  { stdio: 'ignore' },
)

async function session(send) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false }, sessionId)
  await send('Page.enable', {}, sessionId)
  await send('Runtime.enable', {}, sessionId)
  return { targetId, sessionId }
}

try {
  const browserWs = await waitForDevtools()
  const socket = new WebSocket(browserWs)
  let id = 0
  const pending = new Map()
  await new Promise((res, rej) => {
    socket.onopen = res
    socket.onerror = () => rej(new Error('socket failed'))
  })
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id)
      pending.delete(m.id)
      m.error ? rej(new Error(m.error.message)) : res(m.result)
    }
  }
  const send = (method, params = {}, sid) =>
    new Promise((res, rej) => {
      id += 1
      pending.set(id, { res, rej })
      socket.send(JSON.stringify({ id, method, params, sessionId: sid }))
    })

  const shots = [
    { email: 'ananya.iyer@komorebi.io', view: 'licensing', file: 'licensing-dashboard.png', label: 'Super Admin · Licensing' },
    { email: null, nwFirst: true, file: 'licensing-blocked.png', label: 'Northwind user · lock-out' },
  ]

  for (const shot of shots) {
    const { targetId, sessionId } = await session(send)
    const run = async (expr) =>
      (await send('Runtime.evaluate', { expression: expr, returnByValue: true }, sessionId)).result.value

    await send('Page.navigate', { url: URL }, sessionId)
    await wait(2000)

    // Pick the login tile by email, or the first Northwind demo account.
    const email = shot.email ?? (await run(firstNorthwindEmail()))
    await run(signIn(email))
    await wait(1800)

    if (shot.view) {
      await run(navTo(shot.view))
      await wait(1400)
    }

    const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
    writeFileSync(join(OUT, shot.file), Buffer.from(data, 'base64'))
    console.log(`${shot.label.padEnd(30)} as ${email} -> ${join(OUT, shot.file)}`)

    await send('Target.closeTarget', { targetId })
  }

  socket.close()
} finally {
  chrome.kill('SIGKILL')
  await wait(300)
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    // leave it
  }
}

function firstNorthwindEmail() {
  // Northwind emails end in @northwind.sg in the seed.
  return (
    '(() => { const b = [...document.querySelectorAll("button, a")].find(x => /northwind\\.sg/.test(x.textContent||"")); ' +
    'return b ? (b.textContent.match(/[\\w.]+@northwind\\.sg/)||[])[0] : "jonas.richter@northwind.sg"; })()'
  )
}
function signIn(email) {
  return (
    '(() => { const i = document.querySelector("#email"); if (!i) return "no-form";' +
    ' const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;' +
    ' set.call(i, ' + JSON.stringify(email) + '); i.dispatchEvent(new Event("input", { bubbles: true }));' +
    ' i.closest("form").requestSubmit(); return "ok"; })()'
  )
}
function navTo(view) {
  // Click the sidebar nav item whose text matches the view's label.
  const label = { licensing: 'Licensing' }[view] ?? view
  return (
    '(() => { const b = [...document.querySelectorAll("nav button, nav a")].find(x => (x.textContent||"").trim().startsWith(' +
    JSON.stringify(label) +
    ')); if (b) b.click(); return !!b; })()'
  )
}

async function waitForDevtools() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:' + PORT + '/json/version')
      const json = await res.json()
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl
    } catch {
      // not up
    }
    await wait(200)
  }
  throw new Error('headless Chrome did not expose a devtools endpoint')
}
