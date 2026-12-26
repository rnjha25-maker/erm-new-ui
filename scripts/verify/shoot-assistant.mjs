#!/usr/bin/env node
/**
 * Signs in as a Risk Manager, opens the assistant, asks a question, and
 * screenshots the open chat with the answer. Proof the UI renders and the
 * resolver wires through end to end.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL = process.argv[2] ?? 'http://localhost:5260/'
const OUT = '/tmp/shots-assistant'
const PORT = 9361
mkdirSync(OUT, { recursive: true })

const profile = mkdtempSync(join(tmpdir(), 'chrome-asst-'))
const chrome = spawn(
  '/usr/bin/google-chrome',
  ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
    '--no-first-run', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', 'about:blank'],
  { stdio: 'ignore' },
)

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms))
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

  // Sign in as the Risk Manager.
  await send('Runtime.evaluate', {
    expression: signIn('kabir.shah@abcmfg.co.in'),
    returnByValue: true,
  }, sessionId)
  await wait(1800)

  // Open the assistant, type a question, send it.
  const result = await send('Runtime.evaluate', {
    expression: drive('what risks do I own'),
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)
  await wait(1200)

  const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
  const file = join(OUT, 'assistant-open.png')
  writeFileSync(file, Buffer.from(data, 'base64'))
  console.log('state:', JSON.stringify(result.result.value))
  console.log('shot :', file)

  await send('Target.closeTarget', { targetId })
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

function signIn(email) {
  return (
    '(() => {' +
    '  const input = document.querySelector("#email");' +
    '  if (!input) return "no-form";' +
    '  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;' +
    '  set.call(input, ' + JSON.stringify(email) + ');' +
    '  input.dispatchEvent(new Event("input", { bubbles: true }));' +
    '  const form = input.closest("form");' +
    '  form.requestSubmit();' +
    '  return "signed-in";' +
    '})()'
  )
}

function drive(question) {
  return (
    '(async () => {' +
    '  const launcher = [...document.querySelectorAll("button")].find(b => /open assistant/i.test(b.getAttribute("aria-label")||""));' +
    '  if (!launcher) return { step: "no-launcher" };' +
    '  launcher.click();' +
    '  await new Promise(r => setTimeout(r, 500));' +
    '  const field = document.querySelector("input[aria-label=\\"Ask the assistant\\"]");' +
    '  if (!field) return { step: "no-field" };' +
    '  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;' +
    '  set.call(field, ' + JSON.stringify(question) + ');' +
    '  field.dispatchEvent(new Event("input", { bubbles: true }));' +
    '  field.closest("form").requestSubmit();' +
    '  await new Promise(r => setTimeout(r, 500));' +
    '  const cards = document.querySelectorAll("section[aria-label=\\"ERM assistant\\"] li").length;' +
    '  return { step: "asked", cards };' +
    '})()'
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
