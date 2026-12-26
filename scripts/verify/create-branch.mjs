/**
 * Real-API smoke test: create ONE branch under an existing org + company.
 *
 * Logs in (OTP), resolves a valid country→state→city, builds a meaningful
 * branch payload, and POSTs it to /org/branch/create (batch wrapper).
 *
 * Usage (bash):
 *   ERM_EMAIL='you@example.com' ERM_PASSWORD='secret' ERM_OTP='1234' \
 *     ERM_ORG_ID=103110 ERM_COMPANY_ID=103113 node scripts/verify/create-branch.mjs
 */

const BASE = (process.env.ERM_BASE_URL || "http://13.205.110.140:8080").replace(
  /\/+$/,
  "",
);
const EMAIL = process.env.ERM_EMAIL;
const PASSWORD = process.env.ERM_PASSWORD;
const ORG_ID = Number(process.env.ERM_ORG_ID || 103110);
const COMPANY_ID = Number(process.env.ERM_COMPANY_ID || 103113);

if (!EMAIL || !PASSWORD) {
  console.error(
    "Set ERM_EMAIL and ERM_PASSWORD (and ERM_OTP, ERM_ORG_ID, ERM_COMPANY_ID).",
  );
  process.exit(1);
}

async function call(path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json, */*" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let env;
  try {
    env = await res.json();
  } catch {
    throw new Error(`HTTP ${res.status} for ${path} (non-JSON)`);
  }
  if (env && typeof env === "object" && "status" in env) {
    if (env.status === "SUCCESS") return env.data;
    throw new Error(env.message || `Request failed: ${path}`);
  }
  if (res.ok) return env;
  throw new Error(`HTTP ${res.status} for ${path}`);
}
function tok(d) {
  if (!d) return null;
  for (const k of [
    "token",
    "authToken",
    "accessToken",
    "jwt",
    "jwtToken",
    "idToken",
  ])
    if (typeof d[k] === "string" && d[k]) return d[k];
  for (const v of Object.values(d))
    if (v && typeof v === "object") {
      const f = tok(v);
      if (f) return f;
    }
  return null;
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const digits = (n) =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");

// Meaningful branches (type must be a backend-accepted branch type).
const BRANCHES = [
  {
    name: "Mumbai Regional Office",
    type: "REGIONAL",
    addr: "Nariman Point, Mumbai, Maharashtra",
    pin: "400021",
  },
  {
    name: "Bengaluru Tech Hub",
    type: "BRANCH",
    addr: "Outer Ring Road, Bellandur, Bengaluru",
    pin: "560103",
  },
  {
    name: "Gurugram Corporate HQ",
    type: "HEAD_OFFICE",
    addr: "Cyber City, DLF Phase 2, Gurugram",
    pin: "122002",
  },
  {
    name: "Pune Delivery Center",
    type: "BRANCH",
    addr: "Hinjewadi Phase 1, Pune, Maharashtra",
    pin: "411057",
  },
  {
    name: "Chennai Warehouse",
    type: "WAREHOUSE",
    addr: "Ambattur Industrial Estate, Chennai",
    pin: "600058",
  },
];

async function main() {
  console.log(`Backend: ${BASE}`);
  console.log(`Org: ${ORG_ID}  Company: ${COMPANY_ID}`);

  let token = null;
  if (!process.env.ERM_OTP)
    token = tok(
      await call("/authenticate/login", {
        method: "POST",
        body: { username: EMAIL, password: PASSWORD },
      }),
    );
  if (!token) {
    const otp = process.env.ERM_OTP;
    if (!otp) {
      console.error("No OTP.");
      process.exit(1);
    }
    token = tok(
      await call("/authenticate/verify-otp", {
        method: "POST",
        body: { username: EMAIL, email: EMAIL, otp: String(otp).trim() },
      }),
    );
  }
  if (!token) {
    console.error("No token.");
    process.exit(1);
  }
  console.log("Logged in, token acquired.");

  const countries = await call("/org/country/all", { token });
  const country = (
    Array.isArray(countries) ? countries : (countries?.data ?? [])
  )[0];
  const state = (await call(`/org/state/all/${country.id}`, { token }))[0];
  const city = (await call(`/org/city/all/${state.id}`, { token }))[0];
  console.log(
    `Geo: ${country.countryName} / ${state.stateName} / ${city.cityName} (ids ${country.id}/${state.id}/${city.id})`,
  );

  // ERM_FIXED=1 → stable branch name (same every run) so a repeat hit is a
  // true duplicate. Default → a random meaningful branch with a unique suffix.
  const fixed = process.env.ERM_FIXED === "1";
  const b = fixed ? BRANCHES[0] : pick(BRANCHES);
  const branchName = fixed
    ? "Duplicate Branch Test"
    : `${b.name} ${String(Date.now()).slice(-5)}`;
  const payload = {
    organizationId: ORG_ID,
    companyId: COMPANY_ID,
    branches: [
      {
        branchId: 0,
        branchName,
        type: b.type,
        countryId: country.id,
        stateId: state.id,
        cityId: city.id,
        pincode: b.pin,
        address: b.addr,
        description: `${b.name} — operating site.`,
        departmentIds: [],
      },
    ],
  };
  console.log("\nPayload:");
  console.log(JSON.stringify(payload, null, 2));

  const countBefore = await branchCount(token);

  console.log("\nCreating branch (1st hit)…");
  const created = await call("/org/branch/create", {
    method: "POST",
    body: payload,
    token,
  });
  console.log("✓ 1st create response:");
  console.log(JSON.stringify(created, null, 2));

  const list = await call(
    `/org/branch/get-all-branches-by-company-id/${COMPANY_ID}`,
    { token },
  );
  const arr = Array.isArray(list) ? list : (list?.branches ?? []);
  const mine = arr.find((x) => x.branchName === branchName);
  if (mine)
    console.log(
      `\nBranch in list → branchId = ${mine.branchId}, name = "${mine.branchName}", type = ${mine.type}`,
    );

  if (process.env.ERM_DUP === "1") {
    console.log("\nERM_DUP=1 → re-sending the SAME branch payload (2nd hit)…");
    let secondOk = false;
    try {
      const again = await call("/org/branch/create", {
        method: "POST",
        body: payload,
        token,
      });
      secondOk = true;
      console.log(
        "  2nd create returned SUCCESS:",
        JSON.stringify(again?.branches?.[0] ?? again),
      );
    } catch (err) {
      console.log(`  2nd create REJECTED by backend: ${err.message}`);
    }
    const countAfter = await branchCount(token);
    const dupName = (await branchesNamed(token, branchName)).length;
    console.log(`\nResult:`);
    console.log(
      `  branch count before=${countBefore}, after=${countAfter}  (delta ${countAfter - countBefore})`,
    );
    console.log(`  branches named "${branchName}" now = ${dupName}`);
    if (secondOk && dupName > 1)
      console.log(
        "  ⚠ DUPLICATE ALLOWED — backend created a second branch with the same name.",
      );
    else if (!secondOk) console.log("  ✓ Duplicate blocked by the backend.");
    else console.log("  ✓ No duplicate created (only the first survived).");
  }
}

async function branchCount(token) {
  const list = await call(
    `/org/branch/get-all-branches-by-company-id/${COMPANY_ID}`,
    { token },
  );
  const arr = Array.isArray(list) ? list : (list?.branches ?? []);
  return arr.length;
}
async function branchesNamed(token, name) {
  const list = await call(
    `/org/branch/get-all-branches-by-company-id/${COMPANY_ID}`,
    { token },
  );
  const arr = Array.isArray(list) ? list : (list?.branches ?? []);
  return arr.filter((x) => x.branchName === name);
}
main().catch((e) => {
  console.error("\n✗ Failed:", e.message);
  process.exit(1);
});
