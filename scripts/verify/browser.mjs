#!/usr/bin/env node
/**
 * Starts the dev server, runs the layout measurements against it, stops it.
 *
 * Separate from `npm run verify` because it needs a running server and a
 * Chrome binary. The server-side checks have neither dependency and should
 * stay runnable anywhere.
 */
import { spawn, spawnSync } from 'node:child_process'

const PORT = process.env.VERIFY_PORT ?? '5231'
const URL = 'http://localhost:' + PORT + '/'

const server = spawn('npm', ['run', 'dev', '--', '--port', PORT], {
  stdio: 'ignore',
  detached: true,
})

let code = 1

try {
  await waitForServer()
  const run = spawnSync('node', ['scripts/verify/measure-login.mjs', URL], { stdio: 'inherit' })
  code = run.status ?? 1
} catch (error) {
  console.error(error.message)
} finally {
  // Kill the whole process group — npm spawns vite as a child.
  try {
    process.kill(-server.pid, 'SIGKILL')
  } catch {
    server.kill('SIGKILL')
  }
}

process.exit(code)

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const res = await fetch(URL)
      if (res.ok) return
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error('dev server did not come up on port ' + PORT)
}
