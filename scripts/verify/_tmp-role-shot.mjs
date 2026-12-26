#!/usr/bin/env node
/**
 * Temp: seeds the live OTP payload, then checks the sidebar card, the header
 * chip and the Profile screen all report the same name and role.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.argv[2] ?? "http://localhost:5235/";
const outDir = process.argv[3] ?? "/tmp/role-shot";
const PORT = 9351;
const profileDir = mkdtempSync(join(tmpdir(), "chrome-role-"));
mkdirSync(outDir, { recursive: true });

const RIGHTS = [
  {
    rightId: 4460,
    name: "pokijn Testing Update",
    description: "kmjnh b",
    create: true,
    update: false,
    delete: false,
  },
  {
    rightId: 4461,
    name: "New Testing Role",
    description: "wergthy",
    create: false,
    update: false,
    delete: false,
  },
  {
    rightId: 4462,
    name: "wert",
    description: "werty",
    create: false,
    update: false,
    delete: false,
  },
];
const companyAdmin = {
  name: "companyAdmin",
  description: null,
  roleId: 3265,
  rights: RIGHTS,
};
const TOKEN =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJJbmRpcmFAYmhhcnRpLmNvbSIsIm9yZ2FuaXphdGlvbklkIjoxNDE1NywiY29tcGFueUlkIjoxNDMxNCwiaWF0IjoxNzkyOTgyNTc0LCJleHAiOjE3OTMwNjg5NzR9.vwE4-BmZnjg3trW_NFhNo7NGn85hzOoNkHISQn8J9j8";
const CURRENT_USER = {
  userId: 14336,
  orgId: 14157,
  email: "Indira@bharti.com",
  firstName: "Indira",
  lastName: "Gupta",
  phone: "+913210987654",
  profileImageUrl: null,
  companyId: 14314,
  roles: [
    companyAdmin,
    companyAdmin,
    companyAdmin,
    { name: "Approver", description: "Approver", roleId: 73283, rights: [] },
  ],
};

let nextId = 0;
const pending = new Map();
let ws = null;

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const msgId = ++nextId;
    pending.set(msgId, { resolve, reject });
    ws.send(JSON.stringify({ id: msgId, method, params }));
    setTimeout(() => {
      if (pending.delete(msgId)) reject(new Error(`${method} timed out`));
    }, 20000);
  });
}

async function evaluate(expression) {
  const res = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res.exceptionDetails) {
    throw new Error(
      `${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description ?? ""}`,
    );
  }
  return res.result?.value;
}

function waitFor(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForTarget() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const page = (await res.json()).find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      /* not up */
    }
    await waitFor(250);
  }
  throw new Error("chrome did not expose a page target");
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const socket = new globalThis.WebSocket(wsUrl);
    socket.onopen = () => resolve(socket);
    socket.onerror = (e) =>
      reject(new Error(`ws error: ${e.message ?? "failed"}`));
    socket.onmessage = (event) => {
      const msg = JSON.parse(
        typeof event.data === "string" ? event.data : String(event.data),
      );
      if (msg.id && pending.has(msg.id)) {
        const { resolve: ok, reject: fail } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) fail(new Error(msg.error.message));
        else ok(msg.result);
      }
    };
  });
}

const chrome = spawn(
  "/usr/bin/google-chrome",
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profileDir}`,
    "--no-first-run",
    "--no-sandbox",
    "--disable-gpu",
    "--hide-scrollbars",
    "about:blank",
  ],
  { stdio: "ignore" },
);

try {
  ws = await connect(await waitForTarget());
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1360,
    height: 950,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await send("Page.navigate", { url });
  await waitFor(2200);
  await evaluate(`
    sessionStorage.setItem('auth_token', ${JSON.stringify(TOKEN)});
    sessionStorage.setItem('auth_current_user', ${JSON.stringify(JSON.stringify(CURRENT_USER))});
    'seeded'
  `);
  await send("Page.navigate", { url });
  await waitFor(2600);

  // Sign in as a SEED Super Admin on purpose: the live payload says
  // companyAdmin, so if the chrome still reads "Super Admin" anywhere the
  // live role has not been picked up.
  const loggedIn = await evaluate(`
    (() => {
      const all = [...document.querySelectorAll('button')];
      const b = all.find(x => /Super admin/i.test(x.textContent||''));
      if (!b) return 'NO SUPER ADMIN BUTTON; labels=' + JSON.stringify(all.map(x => (x.textContent||'').trim().slice(0,28)));
      b.click(); return 'signed in as seed Super Admin';
    })()
  `);
  await waitFor(2000);

  const chromeState = await evaluate(`
    (() => {
      const sidebar = document.querySelector('nav[aria-label=Primary]');
      const header = document.querySelector('header');
      const card = sidebar && sidebar.querySelector('.bg-sheen');
      return JSON.stringify({
        sidebarCard: card ? card.innerText.replace(/\\n/g, ' | ') : null,
        headerText: header ? header.innerText.replace(/\\n/g, ' | ') : null,
        seedRoleGone: !(document.body.innerText.includes('Super Admin')),
        seedNameGone: !(document.body.innerText.includes('Ananya')),
      });
    })()
  `);

  writeFileSync(
    join(outDir, "console.png"),
    Buffer.from(
      (await send("Page.captureScreenshot", { format: "png" })).data,
      "base64",
    ),
  );

  const opened = await evaluate(`
    (() => {
      const t = [...document.querySelectorAll('a,button')].find(e => /My profile/i.test(e.textContent||''));
      if (!t) return 'NO PROFILE NAV'; t.click(); return 'opened profile';
    })()
  `);
  await waitFor(1800);

  const profileState = await evaluate(`
    (() => {
      const text = document.body.innerText;
      // Locate any element still printing the seed role, to prove whether the
      // leftover is app chrome or just page copy.
      const leftovers = [...document.querySelectorAll('*')]
        .filter(el => el.children.length === 0 && /Super Admin/.test(el.textContent || ''))
        .map(el => {
          const path = [];
          for (let n = el; n && n !== document.body; n = n.parentElement) {
            path.unshift(n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\\s+/).slice(0,2).join('.') : ''));
          }
          return { text: (el.textContent||'').trim().slice(0,60), path: path.slice(-3).join(' > ') };
        });
      return JSON.stringify({
        scopeBadge: /Scope: Org 14157 · Company 14314/.test(text),
        scopeRow: text.includes('Org 14157 · Company 14314'),
        rolesShown: text.includes('companyAdmin') && text.includes('Approver'),
        seedRoleLeftovers: leftovers,
      });
    })()
  `);

  writeFileSync(
    join(outDir, "profile.png"),
    Buffer.from(
      (
        await send("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: true,
        })
      ).data,
      "base64",
    ),
  );

  console.log("login :", loggedIn);
  console.log("nav   :", opened);
  console.log("\n--- chrome (sidebar + header) ---");
  const c = JSON.parse(chromeState);
  console.log("  sidebar card :", c.sidebarCard);
  console.log("  header       :", c.headerText);
  console.log('  seed role "Super Admin" gone :', c.seedRoleGone);
  console.log('  seed name "Ananya" gone      :', c.seedNameGone);
  console.log("\n--- profile screen ---");
  for (const [k, v] of Object.entries(JSON.parse(profileState)))
    console.log(`  ${k.padEnd(12)} ${v}`);
  console.log(`\nscreenshots: ${outDir}/console.png, ${outDir}/profile.png`);
} catch (error) {
  console.error("ERROR:", error.message);
  process.exitCode = 1;
} finally {
  try {
    ws?.close();
  } catch {
    /* gone */
  }
  chrome.kill("SIGKILL");
  try {
    rmSync(profileDir, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  } catch {
    /* tmp */
  }
}
