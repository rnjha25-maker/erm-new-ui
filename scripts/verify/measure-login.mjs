#!/usr/bin/env node
/**
 * Measures the real login layout in headless Chrome.
 *
 * The flexbox overflow bug this guards against is invisible to a server
 * render: the markup is identical whether or not the card's top is reachable.
 * It only appears once a layout engine resolves heights, so this drives a
 * real browser over CDP and reads the boxes back.
 *
 * Checks, at five viewports:
 *   - scrolling the card's container to the top reveals the whole card top
 *   - nothing overflows horizontally, and names what does
 *
 * Usage: node scripts/verify/measure-login.mjs [url]
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const URL_UNDER_TEST = process.argv[2] ?? "http://localhost:5222/";
const CHROME = "/usr/bin/google-chrome";
const PORT = 9333;

const VIEWPORTS = [
  { label: "desktop wide", width: 1440, height: 900 },
  { label: "desktop short", width: 1280, height: 620 },
  { label: "laptop 1366x768", width: 1366, height: 660 },
  { label: "laptop cramped", width: 1024, height: 560 },
  { label: "tablet", width: 820, height: 800 },
  { label: "phone", width: 390, height: 780 },
  { label: "phone small", width: 320, height: 700 },
];

/**
 * Runs inside the page. Kept as a single-quoted string so no backtick ever
 * has to be escaped through the CDP payload.
 */
const PAGE_SCRIPT = [
  "(() => {",
  "  const card = document.querySelector('main .glass');",
  "  if (!card) return { error: 'sign-in card not found' };",
  // Nearest ancestor that actually scrolls vertically.
  "  let node = card.parentElement;",
  "  while (node && node !== document.body) {",
  "    const oy = getComputedStyle(node).overflowY;",
  "    if ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight) break;",
  "    node = node.parentElement;",
  "  }",
  "  const usesDocument = !node || node === document.body;",
  "  const box = usesDocument ? document.scrollingElement : node;",
  // Scroll fully to the top, then see how much of the card top is still cut.
  "  box.scrollTop = 0;",
  "  const cardRect = card.getBoundingClientRect();",
  "  const viewTop = usesDocument ? 0 : box.getBoundingClientRect().top;",
  "  const limit = document.documentElement.clientWidth;",
  // Innermost elements whose right edge sits past the viewport. A parent
  // overflows because a descendant does, so only report the deepest nodes.
  "  const offenders = [];",
  "  for (const el of document.querySelectorAll('body *')) {",
  "    const r = el.getBoundingClientRect();",
  "    if (r.width === 0 || r.right <= limit + 1) continue;",
  "    const childOverflows = [...el.children].some(",
  "      (c) => c.getBoundingClientRect().right > limit + 1,",
  "    );",
  "    if (childOverflows) continue;",
  "    offenders.push({",
  "      tag: el.tagName.toLowerCase(),",
  "      cls: (el.getAttribute('class') || '').slice(0, 60),",
  "      text: (el.textContent || '').trim().slice(0, 28),",
  "      over: Math.round(r.right - limit),",
  "      width: Math.round(r.width),",
  "      left: Math.round(r.left),",
  "    });",
  "  }",
  "  offenders.sort((a, b) => b.over - a.over);",
  // Ancestor widths for the worst offender, so an over-wide parent is visible.
  "  let chain = [];",
  "  if (offenders.length > 0) {",
  "    let el = [...document.querySelectorAll('body *')].find((candidate) => {",
  "      const r = candidate.getBoundingClientRect();",
  "      return Math.round(r.right - limit) === offenders[0].over && r.width > 0;",
  "    });",
  "    while (el && el !== document.documentElement) {",
  "      const r = el.getBoundingClientRect();",
  "      chain.push({",
  "        tag: el.tagName.toLowerCase(),",
  "        cls: (el.getAttribute('class') || '').slice(0, 44),",
  "        w: Math.round(r.width),",
  "        left: Math.round(r.left),",
  "        right: Math.round(r.right),",
  "      });",
  "      el = el.parentElement;",
  "    }",
  "  }",
  "  return {",
  "    cardHeight: cardRect.height,",
  "    scrolls: box.scrollHeight > box.clientHeight + 1,",
  "    stacked: getComputedStyle(card.closest('div.flex').parentElement.parentElement).flexDirection === 'column',",
  "    cardFits: Math.ceil(cardRect.height) + 40 <= window.innerHeight,",
  "    needs: Math.ceil(cardRect.height) + 48,",
  "    cardWidth: cardRect.width,",
  "    hiddenAfterScrollTop: Math.max(0, viewTop - cardRect.top),",
  "    horizontalOverflow: Math.max(",
  "      0,",
  "      document.documentElement.scrollWidth - limit,",
  "    ),",
  "    offenders: offenders.slice(0, 5),",
  "    chain: chain.slice(0, 7),",
  "  };",
  "})()",
].join("\n");

const profile = mkdtempSync(join(tmpdir(), "chrome-measure-"));
const chrome = spawn(
  CHROME,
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

const problems = []
const notes = [];

try {
  const browserWs = await waitForDevtools();

  console.log(
    "viewport".padEnd(16) +
      "size".padEnd(11) +
      "card".padEnd(12) +
      "scrolls".padEnd(13) +
      "top reachable".padEnd(16) +
      "h-overflow",
  );
  console.log("-".repeat(74));

  for (const viewport of VIEWPORTS) {
    const r = await measure(browserWs, viewport);

    if (r.error) {
      problems.push(viewport.label + ": " + r.error);
      console.log(viewport.label.padEnd(16) + "ERROR " + r.error);
      continue;
    }

    // Below `md` the layout stacks, so the document scrolls past the brand
    // panel by design. Only a card that cannot fit is worth reporting.
    if (!r.cardFits) {
      notes.push(
        viewport.label +
          " (" + viewport.height + "px tall): card is " + Math.round(r.cardHeight) +
          "px and needs " + r.needs + "px — it scrolls here",
      );
    }

    if (r.hiddenAfterScrollTop > 1) {
      problems.push(
        viewport.label +
          ": " +
          Math.round(r.hiddenAfterScrollTop) +
          "px of the card top is still hidden after scrolling to the top",
      );
    }

    if (r.horizontalOverflow > 1) {
      problems.push(
        viewport.label +
          ": " +
          Math.round(r.horizontalOverflow) +
          "px of horizontal overflow\n" +
          r.offenders
            .map(
              (o) =>
                "        +" +
                o.over +
                "px  w=" +
                o.width +
                "  <" +
                o.tag +
                ' class="' +
                o.cls +
                '">  ' +
                JSON.stringify(o.text),
            )
            .join("\n") +
          "\n      ancestors of the worst offender, innermost first:\n" +
          r.chain
            .map(
              (c) =>
                "        " +
                String(c.w).padStart(5) +
                "px  [" +
                c.left +
                ".." +
                c.right +
                "]  <" +
                c.tag +
                ' class="' +
                c.cls +
                '">',
            )
            .join("\n"),
      );
    }

    console.log(
      viewport.label.padEnd(16) +
        (viewport.width + "x" + viewport.height).padEnd(11) +
        (Math.round(r.cardWidth) + "x" + Math.round(r.cardHeight)).padEnd(12) +
        (r.cardFits ? "no - static" : "yes").padEnd(13) +
        (r.hiddenAfterScrollTop <= 1
          ? "yes"
          : "NO (" + Math.round(r.hiddenAfterScrollTop) + "px cut)"
        ).padEnd(16) +
        (r.horizontalOverflow > 1
          ? Math.round(r.horizontalOverflow) + "px"
          : "none"),
    );
  }
} finally {
  chrome.kill("SIGKILL");
  // Chrome releases the profile asynchronously; a failed temp cleanup must
  // never mask the measurement result.
  await new Promise((resolve) => setTimeout(resolve, 300));
  try {
    rmSync(profile, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    });
  } catch {
    // leave it to the OS
  }
}

console.log();
if (problems.length > 0) {
  console.log(problems.length + " PROBLEM(S):");
  problems.forEach((p) => console.log("  - " + p));
  process.exit(1);
}
console.log(
  "Login card is fully reachable and nothing overflows, at every viewport tested.",
);

/* ------------------------------------------------------------------ plumbing */

async function waitForDevtools() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json/version");
      const json = await res.json();
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("headless Chrome did not expose a devtools endpoint");
}

/** Opens a fresh target at `viewport`, loads the page, reads the boxes back. */
async function measure(browserWs, viewport) {
  const socket = new WebSocket(browserWs);
  let id = 0;
  const pending = new Map();

  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error("browser socket failed"));
  });

  socket.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  };

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      id += 1;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  try {
    const { targetId } = await send("Target.createTarget", {
      url: "about:blank",
    });
    const { sessionId } = await send("Target.attachToTarget", {
      targetId,
      flatten: true,
    });

    await send(
      "Emulation.setDeviceMetricsOverride",
      {
        width: viewport.width,
        height: viewport.height,
        deviceScaleFactor: 1,
        mobile: false,
      },
      sessionId,
    );

    await send("Page.enable", {}, sessionId);
    await send("Runtime.enable", {}, sessionId);
    await send("Page.navigate", { url: URL_UNDER_TEST }, sessionId);

    // Let Vite's dev transform and the entrance choreography settle.
    await new Promise((resolve) => setTimeout(resolve, 2200));

    const { result } = await send(
      "Runtime.evaluate",
      { expression: PAGE_SCRIPT, returnByValue: true, awaitPromise: true },
      sessionId,
    );

    await send("Target.closeTarget", { targetId });
    return result.value;
  } catch (error) {
    return { error: error.message };
  } finally {
    socket.close();
  }
}
