#!/usr/bin/env node
/**
 * Signs in as two different companies' admins and screenshots each, to show
 * the per-company brand accent actually applied. Drives the SPA through CDP:
 * clicks the login tile, waits for the console, grabs the computed
 * --color-accent, captures a shot.
 *
 * Writes to /tmp/shots-brand/.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL = process.argv[2] ?? 'http://localhost:5251/'
const OUT = '/tmp/shots-brand'
const PORT = 9355
mkdirSync(OUT, { recursive: true })

// email -> expected brand, for the label and a sanity check.
const CASES = [
  { email: 'priya.nair@abcmfg.co.in', label: 'abc-mfg (inherits group blue)', expect: '#1f6feb' },
  { email: 'lakshmi.venkat@abcretail.co.in', label: 'abc-retail (own magenta)', expect: '#c026d3' },
  { email: 'jonas.richter@northwind.sg', label: 'northwind (own sky, darkened)', expect: '#0092d5' },
]

const profile = mkdtempSync(join(tmpdir(), 'chrome-brand-'))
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

const problems = []

try {
  const browserWs = await waitForDevtools()

  for (const testCase of CASES) {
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
    const send = (method, params = {}, sessionId) =>
      new Promise((res, rej) => {
        id += 1
        pending.set(id, { res, rej })
        socket.send(JSON.stringify({ id, method, params, sessionId }))
      })

    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false }, sessionId)
    await send('Page.enable', {}, sessionId)
    await send('Runtime.enable', {}, sessionId)
    await send('Page.navigate', { url: URL }, sessionId)
    await wait(2000)

    // Type the email into the login form and submit, then wait for the console.
    const script = loginScript(testCase.email)
    const { result } = await send(
      'Runtime.evaluate',
      { expression: script, returnByValue: true, awaitPromise: true },
      sessionId,
    )

    await wait(1800)

    const { result: accent } = await send(
      'Runtime.evaluate',
      {
        expression:
          "getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim()",
        returnByValue: true,
      },
      sessionId,
    )

    const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
    const file = join(OUT, 'brand-' + testCase.email.split('@')[0] + '.png')
    writeFileSync(file, Buffer.from(data, 'base64'))

    const got = normalise(accent.value)
    const want = testCase.expect.toLowerCase()
    const ok = got === want
    if (!ok) problems.push(testCase.label + ': accent is ' + got + ', expected ' + want)

    console.log(
      (ok ? 'ok  ' : 'FAIL') +
        ' ' +
        testCase.label.padEnd(34) +
        ' accent ' +
        got +
        '  (' +
        (result.value?.state ?? '?') +
        ') -> ' +
        file,
    )

    await send('Target.closeTarget', { targetId })
    socket.close()
  }
} finally {
  chrome.kill('SIGKILL')
  await wait(300)
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    // leave it
  }
}

console.log()
if (problems.length) {
  console.log(problems.length + ' PROBLEM(S):')
  problems.forEach((p) => console.log('  - ' + p))
  process.exit(1)
}
console.log('Each company signs in with its own brand accent applied.')

/* ---------------------------------------------------------------- helpers */

function loginScript(email) {
  // Return a small reporter so we can see whether the console mounted.
  return (
    '(() => {' +
    '  const input = document.querySelector("#email");' +
    '  if (!input) return { state: "no-login-form" };' +
    '  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;' +
    '  setter.call(input, ' +
    JSON.stringify(email) +
    ');' +
    '  input.dispatchEvent(new Event("input", { bubbles: true }));' +
    '  const form = input.closest("form");' +
    '  form.requestSubmit ? form.requestSubmit() : form.querySelector("button[type=submit]").click();' +
    '  return { state: "submitted" };' +
    '})()'
  )
}

function normalise(value) {
  const v = (value || '').trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(v)) return v
  const m = v.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/)
  if (!m) return v
  return '#' + m.slice(1).map((n) => Number(n).toString(16).padStart(2, '0')).join('')
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms))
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
