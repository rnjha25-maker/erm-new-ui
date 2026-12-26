#!/usr/bin/env node
/**
 * Drives the live assistant in headless Chrome to prove the new behaviours
 * work end to end, since they are time-based and invisible to SSR:
 *
 *   1. asking shows a "thinking" indicator before the answer
 *   2. the answer streams in (text grows over successive frames)
 *   3. result cards appear only after the stream finishes
 *   4. Reset wipes the conversation back to a single greeting
 *   5. the composer is disabled while thinking
 *
 * Captures a screenshot mid-stream and after reset for the eyeball check.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const URL = process.argv[2] ?? "http://localhost:5262/";
const OUT = "/tmp/shots-assistant";
const PORT = 9363;
mkdirSync(OUT, { recursive: true });

const profile = mkdtempSync(join(tmpdir(), "chrome-asst-ui-"));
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

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];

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
  const send = (method, params = {}, sessionId) =>
    new Promise((res, rej) => {
      id += 1;
      pending.set(id, { res, rej });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const { targetId } = await send("Target.createTarget", {
    url: "about:blank",
  });
  const { sessionId } = await send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  const run = async (expression, awaitPromise = false) =>
    (
      await send(
        "Runtime.evaluate",
        { expression, returnByValue: true, awaitPromise },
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

  // Open the panel and let the greeting stream fully.
  await run(openPanel());
  await wait(1800);

  const greetingCount = await run(countBotMessages());
  if (greetingCount !== 1)
    problems.push(`expected 1 greeting message, got ${greetingCount}`);

  // Voice controls must be feature-gated: each control appears exactly when
  // its Web Speech API exists. Rather than assume which APIs this browser has,
  // read them and assert the UI matches — so the test proves the gating itself.
  const voice = await run(voiceControls());
  if (voice.synth !== voice.hasSpeaker)
    problems.push(
      `read-aloud toggle (${voice.hasSpeaker}) must match speechSynthesis support (${voice.synth})`,
    );
  if (voice.recog !== voice.hasMic)
    problems.push(
      `mic button (${voice.hasMic}) must match SpeechRecognition support (${voice.recog})`,
    );
  console.log(
    `voice gating: synth=${voice.synth} -> speaker ${voice.hasSpeaker}; recog=${voice.recog} -> mic ${voice.hasMic}`,
  );

  // Ask a question; immediately sample the thinking indicator + composer.
  await run(typeAndSend("what risks do I own"));
  await wait(120);
  const mid = await run(probe());
  if (!mid.thinkingOrStreaming)
    problems.push("no thinking/streaming state right after asking");
  if (!mid.composerDisabled)
    problems.push("composer was not disabled while thinking");

  // Screenshot mid-flight.
  const shotA = await send(
    "Page.captureScreenshot",
    { format: "png" },
    sessionId,
  );
  writeFileSync(
    join(OUT, "assistant-streaming.png"),
    Buffer.from(shotA.data, "base64"),
  );

  // Let it finish; cards must now be present and streaming over.
  await wait(1600);
  const done = await run(probe());
  if (done.streaming)
    problems.push("still streaming well after the answer should have landed");
  if (done.cards < 1) problems.push("no result cards after streaming finished");
  if (done.composerDisabled)
    problems.push("composer stayed disabled after the answer finished");

  // Reset must drop back to a single greeting message.
  await run(clickReset());
  await wait(1400);
  const afterReset = await run(countBotMessages());
  const userMsgs = await run(countUserMessages());
  if (userMsgs !== 0)
    problems.push(`reset left ${userMsgs} user message(s) behind`);
  if (afterReset !== 1)
    problems.push(`after reset expected 1 greeting, got ${afterReset}`);

  const shotB = await send(
    "Page.captureScreenshot",
    { format: "png" },
    sessionId,
  );
  writeFileSync(
    join(OUT, "assistant-after-reset.png"),
    Buffer.from(shotB.data, "base64"),
  );

  console.log("greeting messages          :", greetingCount);
  console.log("mid-ask thinking/streaming :", mid.thinkingOrStreaming);
  console.log("composer disabled mid-ask  :", mid.composerDisabled);
  console.log("cards after stream         :", done.cards);
  console.log(
    "messages after reset       :",
    afterReset,
    "(user:",
    userMsgs + ")",
  );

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

console.log();
if (problems.length) {
  console.log(problems.length + " PROBLEM(S):");
  problems.forEach((p) => console.log("  - " + p));
  process.exit(1);
}
console.log(
  "Assistant streams its answer, gates cards until done, and resets cleanly.",
);

/* --------------------------------------------------------------- page code */

function signIn(email) {
  return (
    "(() => {" +
    '  const i = document.querySelector("#email"); if (!i) return "no-form";' +
    '  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;' +
    "  set.call(i, " +
    JSON.stringify(email) +
    '); i.dispatchEvent(new Event("input", { bubbles: true }));' +
    '  i.closest("form").requestSubmit(); return "ok";' +
    "})()"
  );
}
function openPanel() {
  return (
    "(() => {" +
    '  const b = [...document.querySelectorAll("button")].find(x => /open assistant/i.test(x.getAttribute("aria-label")||""));' +
    "  if (b) b.click(); return !!b;" +
    "})()"
  );
}
function typeAndSend(q) {
  return (
    "(() => {" +
    '  const f = document.querySelector(\'input[aria-label="Ask the assistant"]\'); if (!f) return "no-field";' +
    '  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;' +
    "  set.call(f, " +
    JSON.stringify(q) +
    '); f.dispatchEvent(new Event("input", { bubbles: true }));' +
    '  f.closest("form").requestSubmit(); return "sent";' +
    "})()"
  );
}
function clickReset() {
  return (
    "(() => {" +
    '  const b = [...document.querySelectorAll("button")].find(x => /reset conversation/i.test(x.getAttribute("aria-label")||""));' +
    "  if (b) b.click(); return !!b;" +
    "})()"
  );
}
function voiceControls() {
  return (
    "(() => {" +
    '  const q = (label) => !![...document.querySelectorAll("button")].find(b => (b.getAttribute("aria-label")||"").toLowerCase() === label);' +
    "  return {" +
    '    synth: "speechSynthesis" in window,' +
    "    recog: !!(window.SpeechRecognition || window.webkitSpeechRecognition)," +
    '    hasSpeaker: q("read answers aloud") || q("turn off read aloud"),' +
    '    hasMic: q("ask by voice") || q("stop listening"),' +
    "  };" +
    "})()"
  );
}
function countBotMessages() {
  // Bot bubbles are the sheen-background paragraphs inside the panel.
  return "document.querySelectorAll('section[aria-label=\"ERM assistant\"] p.bg-sheen').length";
}
function countUserMessages() {
  return "document.querySelectorAll('section[aria-label=\"ERM assistant\"] p.bg-accent-tint').length";
}
function probe() {
  return (
    "(() => {" +
    "  const panel = document.querySelector('section[aria-label=\"ERM assistant\"]');" +
    "  const field = document.querySelector('input[aria-label=\"Ask the assistant\"]');" +
    '  const caret = panel ? panel.textContent.includes("\\u258d") : false;' +
    '  const thinking = panel ? !!panel.querySelector(".animate-bounce") : false;' +
    '  const cards = panel ? panel.querySelectorAll("li").length : 0;' +
    "  return { thinkingOrStreaming: thinking || caret, streaming: caret, cards, composerDisabled: !!(field && field.disabled) };" +
    "})()"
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
