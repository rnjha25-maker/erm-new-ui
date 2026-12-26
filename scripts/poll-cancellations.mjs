#!/usr/bin/env node
/**
 * Polls the cancellations process-queue endpoint on a fixed interval and
 * prints each response.
 *
 * Usage:
 *   node scripts/poll-cancellations.mjs
 *   npm run poll:cancellations
 *
 * Env overrides:
 *   URL          endpoint to call        (default: the DMI process-queue URL below)
 *   METHOD       HTTP method             (default: POST)
 *   INTERVAL_MS  delay between calls     (default: 60000)
 *   TIMEOUT_MS   per-request timeout     (default: 30000)
 *   AUTH         value for the Authorization header (optional)
 *   MAX_RUNS     stop after N calls      (default: unlimited)
 *
 * Stop with Ctrl+C.
 */

const URL_ =
  process.env.URL ??
  'https://dmilosretailb.dmifinance.in/product_catalogue/api/cancellations/process-queue';
const METHOD = (process.env.METHOD ?? 'POST').toUpperCase();
const INTERVAL_MS = Number(process.env.INTERVAL_MS ?? 60_000);
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS ?? 30_000);
const AUTH = process.env.AUTH;
const MAX_RUNS = process.env.MAX_RUNS ? Number(process.env.MAX_RUNS) : Infinity;

if (!Number.isFinite(INTERVAL_MS) || INTERVAL_MS < 1000) {
  console.error('INTERVAL_MS must be a number >= 1000');
  process.exit(1);
}

const stats = { runs: 0, ok: 0, failed: 0 };
let stopping = false;
let timer = null;

const ts = () => new Date().toISOString().replace('T', ' ').replace('Z', '');
const line = (char = '-') => char.repeat(72);

/** Pretty-print a response body: JSON if parseable, raw text otherwise. */
function formatBody(raw, contentType) {
  if (!raw) return '(empty body)';
  const looksJson =
    (contentType ?? '').includes('json') ||
    /^\s*[[{]/.test(raw);
  if (looksJson) {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      /* fall through to raw */
    }
  }
  // Keep very large bodies readable
  return raw.length > 4000 ? `${raw.slice(0, 4000)}\n... (truncated, ${raw.length} bytes total)` : raw;
}

async function callOnce() {
  stats.runs += 1;
  const run = stats.runs;
  const started = Date.now();

  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  console.log(`\n${line('=')}`);
  console.log(`[${ts()}]  run #${run}  ${METHOD} ${URL_}`);
  console.log(line('='));

  try {
    const headers = { Accept: 'application/json' };
    if (AUTH) headers.Authorization = AUTH;
    // Some gateways reject POST without an explicit content-type
    if (METHOD !== 'GET' && METHOD !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(URL_, {
      method: METHOD,
      headers,
      signal: controller.signal,
    });

    const raw = await res.text();
    const ms = Date.now() - started;

    if (res.ok) stats.ok += 1;
    else stats.failed += 1;

    console.log(`status   : ${res.status} ${res.statusText}`);
    console.log(`duration : ${ms} ms`);
    console.log(`body     :`);
    console.log(formatBody(raw, res.headers.get('content-type')));
  } catch (err) {
    stats.failed += 1;
    const ms = Date.now() - started;
    const reason =
      err.name === 'AbortError'
        ? `request timed out after ${TIMEOUT_MS} ms`
        : `${err.name}: ${err.message}${err.cause ? ` (${err.cause})` : ''}`;
    console.log(`status   : REQUEST FAILED`);
    console.log(`duration : ${ms} ms`);
    console.log(`error    : ${reason}`);
  } finally {
    clearTimeout(abortTimer);
  }

  console.log(
    `${line()}\ntotals   : ${stats.runs} run(s), ${stats.ok} ok, ${stats.failed} failed`
  );

  if (stats.runs >= MAX_RUNS) {
    console.log(`\nReached MAX_RUNS=${MAX_RUNS}. Exiting.`);
    shutdown(0);
    return;
  }

  if (!stopping) {
    console.log(`next run in ${INTERVAL_MS / 1000}s  (Ctrl+C to stop)`);
    // setTimeout rather than setInterval so slow responses can't overlap calls
    timer = setTimeout(callOnce, INTERVAL_MS);
  }
}

function shutdown(code = 0) {
  stopping = true;
  if (timer) clearTimeout(timer);
  console.log(
    `\n${line('=')}\nStopped. ${stats.runs} run(s) total, ${stats.ok} ok, ${stats.failed} failed.\n${line('=')}`
  );
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log(line('='));
console.log('Polling cancellations process-queue');
console.log(line('='));
console.log(`url      : ${URL_}`);
console.log(`method   : ${METHOD}`);
console.log(`interval : every ${INTERVAL_MS / 1000}s`);
console.log(`timeout  : ${TIMEOUT_MS / 1000}s per request`);
console.log(`auth     : ${AUTH ? 'Authorization header set' : 'none'}`);
console.log(`max runs : ${MAX_RUNS === Infinity ? 'unlimited' : MAX_RUNS}`);

callOnce();
