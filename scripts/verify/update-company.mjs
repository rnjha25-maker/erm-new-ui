/**
 * Probe which endpoint actually UPDATES a company on the live backend.
 *
 * Creates a company, then tries to rename it two ways and reports which one
 * the backend accepts:
 *   A) POST /org/company/create    with the real companyId (upsert-via-create)
 *   B) PUT  /org-setup/company/update  with the real companyId (dedicated PUT)
 *
 * Usage:
 *   ERM_EMAIL='..' ERM_PASSWORD='..' ERM_OTP='1234' ERM_ORG_ID=103097 \
 *     node scripts/verify/update-company.mjs
 */

const BASE = (process.env.ERM_BASE_URL || "http://13.205.110.140:8080").replace(/\/+$/, "");
const EMAIL = process.env.ERM_EMAIL;
const PASSWORD = process.env.ERM_PASSWORD;
const ORG_ID = Number(process.env.ERM_ORG_ID || 103097);

if (!EMAIL || !PASSWORD) {
  console.error("Set ERM_EMAIL, ERM_PASSWORD (and ERM_OTP).");
  process.exit(1);
}

async function raw(path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json, */*" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let env = null;
  try { env = await res.json(); } catch { /* non-json */ }
  return { http: res.status, env };
}
async function call(path, opts) {
  const { http, env } = await raw(path, opts);
  if (env && typeof env === "object" && "status" in env) {
    if (env.status === "SUCCESS") return env.data;
    throw new Error(env.message || `FAILED ${path}`);
  }
  if (http >= 200 && http < 300) return env;
  throw new Error(`HTTP ${http} for ${path}`);
}
function extractToken(data) {
  if (!data) return null;
  for (const k of ["token","authToken","accessToken","jwt","jwtToken","idToken"])
    if (typeof data[k] === "string" && data[k]) return data[k];
  for (const v of Object.values(data)) if (v && typeof v === "object") { const f = extractToken(v); if (f) return f; }
  return null;
}

async function main() {
  let token = null;
  if (!process.env.ERM_OTP) {
    token = extractToken(await call("/authenticate/login", { method: "POST", body: { username: EMAIL, password: PASSWORD } }));
  }
  if (!token) {
    const otp = process.env.ERM_OTP;
    const d = await call("/authenticate/verify-otp", { method: "POST", body: { username: EMAIL, email: EMAIL, otp: String(otp).trim() } });
    token = extractToken(d);
  }
  if (!token) throw new Error("No token");
  console.log("Token acquired.");

  const countries = await call("/org/country/all", { token });
  const country = (Array.isArray(countries) ? countries : countries?.data ?? [])[0];
  const state = (await call(`/org/state/all/${country.id}`, { token }))[0];
  const city = (await call(`/org/city/all/${state.id}`, { token }))[0];

  const stamp = String(Date.now()).slice(-6);
  const createBody = {
    companyId: 0, organizationId: ORG_ID,
    companyName: `Probe Co ${stamp}`, companySite: "Probe Site",
    countryId: country.id, stateId: state.id, cityId: city.id,
    pincode: "560001", address: "Probe Address", companyLogoImageUrl: "",
  };
  console.log("\nCreating a company to update…");
  const created = await call("/org/company/create", { method: "POST", body: createBody, token });
  const companyId = created?.companyId ?? created?.id;
  console.log(`Created companyId = ${companyId}, name = ${created?.companyName}`);

  const updatedName = `Probe Co ${stamp} RENAMED`;

  // A) upsert-via-create with real id
  console.log("\n[A] POST /org/company/create  with real companyId…");
  const a = await raw("/org/company/create", {
    method: "POST", token,
    body: { ...createBody, companyId, companyName: updatedName },
  });
  console.log(`    → HTTP ${a.http}, status=${a.env?.status ?? "?"}, message=${a.env?.message ?? ""}`);

  // B) dedicated PUT
  console.log("\n[B] PUT /org-setup/company/update  with real companyId…");
  const b = await raw("/org-setup/company/update", {
    method: "PUT", token,
    body: { ...createBody, companyId, companyName: updatedName },
  });
  console.log(`    → HTTP ${b.http}, status=${b.env?.status ?? "?"}, message=${b.env?.message ?? ""}`);

  // Read back to see which name stuck.
  console.log("\nReading the company back…");
  try {
    const after = await call(`/org/company/${companyId}`, { token });
    console.log(`    name now = "${after?.companyName}"`);
  } catch (e) {
    const list = await call(`/org/company/all/${ORG_ID}`, { token });
    const arr = Array.isArray(list) ? list : list?.companies ?? [];
    const found = arr.find((c) => (c.companyId ?? c.id) === companyId);
    console.log(`    name now = "${found?.companyName}" (from list)`);
  }
}

main().catch((e) => { console.error("\n✗", e.message); process.exit(1); });
