#!/usr/bin/env node
/**
 * Signs in, opens the assistant, switches it to Hindi via the language menu,
 * asks a Hindi question, and screenshots the result — proof the UI, chips and
 * answer all render in the chosen language.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const URL = process.argv[2] ?? "http://localhost:5266/";
const LANG = process.argv[3] ?? "hi";
const OUT = "/tmp/shots-i18n";
const PORT = 9367;
mkdirSync(OUT, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), "chrome-i18n-"));
const chrome = spawn(
  "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + profile,
    "--no-first-run",
    "--no-sandbox",
    "--disable-gpu",
    "--hide-scrollbars",
    "about:blank",
  ],
  { stdio: "ignore" },
);

try {
  const browserWs = await waitForDevtools();
  const socket = new WebSocket(browserWs);
  let id = 0;
  const pending = new Map();
  await new Promise((res, rej) => {
    socket.onopen = res;
    socket.onerror = () => rej(new Error("socket failed"));
  });
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(m.error.message)) : res(m.result);
    }
  };
  const send = (method, params = {}, sid) =>
    new Promise((res, rej) => {
      id += 1;
      pending.set(id, { res, rej });
      socket.send(JSON.stringify({ id, method, params, sessionId: sid }));
    });

  const { targetId } = await send("Target.createTarget", {
    url: "about:blank",
  });
  const { sessionId } = await send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  const run = async (expr, awaitPromise = false) =>
    (
      await send(
        "Runtime.evaluate",
        { expression: expr, returnByValue: true, awaitPromise },
        sessionId,
      )
    ).result.value;

  await send(
    "Emulation.setDeviceMetricsOverride",
    { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false },
    sessionId,
  );
  await send("Page.enable", {}, sessionId);
  await send("Runtime.enable", {}, sessionId);
  await send("Page.navigate", { url: URL }, sessionId);
  await wait(2000);

  await run(signIn("kabir.shah@abcmfg.co.in"));
  await wait(1800);
  await run(openPanel());
  await wait(600);

  // Open the language menu, wait for React to render it, then pick.
  const opened = await run(openLangMenu());
  await wait(500);
  const picked = await run(pickLangOption(LANG));
  await wait(1600);

  // Ask a Hindi question (works whatever LANG — the matcher is multilingual).
  await run(ask("मेरे कौन से जोखिम हैं"));
  await wait(1600);

  const probe = await run(readState());
  const { data } = await send(
    "Page.captureScreenshot",
    { format: "png" },
    sessionId,
  );
  const file = join(OUT, `assistant-${LANG}.png`);
  writeFileSync(file, Buffer.from(data, "base64"));
  console.log("picked lang:", picked);
  console.log("state:", JSON.stringify(probe));
  console.log("shot :", file);

  await send("Target.closeTarget", { targetId });
  socket.close();
} finally {
  chrome.kill("SIGKILL");
  await wait(300);
  try {
    rmSync(profile, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    });
  } catch {
    // leave it
  }
}

function signIn(email) {
  return (
    '(() => { const i = document.querySelector("#email"); if (!i) return "no-form";' +
    ' const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;' +
    " set.call(i, " +
    JSON.stringify(email) +
    '); i.dispatchEvent(new Event("input", { bubbles: true }));' +
    ' i.closest("form").requestSubmit(); return "ok"; })()'
  );
}
function openPanel() {
  return '(() => { const b = [...document.querySelectorAll("button")].find(x => /open assistant/i.test(x.getAttribute("aria-label")||"")); if (b) b.click(); return !!b; })()';
}
function openLangMenu() {
  return (
    "(() => { const g = [...document.querySelectorAll('section[aria-label=\"ERM assistant\"] button')]" +
    ".find(b => /language|भाषा|sprache|langue/i.test(b.getAttribute('aria-label')||'')); " +
    "if (!g) return 'no-globe'; g.click(); return 'opened'; })()"
  );
}
function pickLangOption(code) {
  const native = { en: "English", hi: "हिन्दी", de: "Deutsch", fr: "Français" }[
    code
  ];
  return (
    "(() => { const opt = [...document.querySelectorAll('[role=menuitemradio]')]" +
    ".find(o => o.textContent.includes(" +
    JSON.stringify(native) +
    ")); if (!opt) return 'no-option'; opt.click(); return " +
    JSON.stringify(code) +
    "; })()"
  );
}
function ask(q) {
  return (
    '(() => { const f = document.querySelector("section[aria-label=\\"ERM assistant\\"] input"); if (!f) return "no-field";' +
    ' const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;' +
    " set.call(f, " +
    JSON.stringify(q) +
    '); f.dispatchEvent(new Event("input", { bubbles: true }));' +
    ' f.closest("form").requestSubmit(); return "asked"; })()'
  );
}
function readState() {
  return (
    '(() => { const p = document.querySelector("section[aria-label=\\"ERM assistant\\"]");' +
    ' return { cards: p ? p.querySelectorAll("li").length : 0, text: p ? p.textContent.slice(0, 80) : "" }; })()'
  );
}

async function waitForDevtools() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json/version");
      const json = await res.json();
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl;
    } catch {
      // not up
    }
    await wait(200);
  }
  throw new Error("headless Chrome did not expose a devtools endpoint");
}
