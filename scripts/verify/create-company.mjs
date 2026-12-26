/**
 * Real-API smoke test: create ONE company UNDER an existing organization.
 *
 * Logs in (OTP), resolves a valid country→state→city, builds a meaningful
 * company payload, and POSTs it to /org/company/create with the given
 * organizationId. Prints the new companyId or the backend error.
 *
 * Usage (bash):
 *   ERM_EMAIL='you@example.com' ERM_PASSWORD='secret' ERM_OTP='1234' \
 *     ERM_ORG_ID=103097 node scripts/verify/create-company.mjs
 *
 * Env:
 *   ERM_ORG_ID   organization to create the company under (default 103097)
 *   ERM_FIXED=1  stable values (same every run) → true duplicate test
 *   ERM_DUP=1    re-send the SAME payload twice to test duplicate handling
 *   ERM_BASE_URL (default http://13.205.110.140:8080)
 */

const BASE = (process.env.ERM_BASE_URL || "http://13.205.110.140:8080").replace(/\/+$/, "");
const EMAIL = process.env.ERM_EMAIL;
const PASSWORD = process.env.ERM_PASSWORD;
const ORG_ID = Number(process.env.ERM_ORG_ID || 103097);
const TEST_DUP = process.env.ERM_DUP === "1";

if (!EMAIL || !PASSWORD) {
  console.error("Set ERM_EMAIL and ERM_PASSWORD. Example:");
  console.error("  ERM_EMAIL='you@example.com' ERM_PASSWORD='secret' ERM_OTP='1234' ERM_ORG_ID=103097 node scripts/verify/create-company.mjs");
  process.exit(1);
}

function promptStdin(question) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    process.stdin.once("data", (d) => {
      process.stdin.pause();
      resolve(String(d).trim());
    });
  });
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
    throw new Error(`HTTP ${res.status} for ${path} (non-JSON response)`);
  }
  if (env && typeof env === "object" && "status" in env) {
    if (env.status === "SUCCESS") return env.data;
    throw new Error(env.message || `Request failed: ${path}`);
  }
  if (res.ok) return env;
  throw new Error(`HTTP ${res.status} for ${path}`);
}

function extractToken(data) {
  if (!data) return null;
  const keys = ["token", "authToken", "accessToken", "jwt", "jwtToken", "idToken"];
  for (const k of keys) if (typeof data[k] === "string" && data[k]) return data[k];
  for (const v of Object.values(data)) {
    if (v && typeof v === "object") {
      const found = extractToken(v);
      if (found) return found;
    }
  }
  return null;
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Meaningful companies (legal entities) to create under the org.
const COMPANIES = [
  { name: "Summit Energy — North Plant", site: "North Plant, GIFT City", pin: "382355", addr: "Block C, GIFT City, Gandhinagar, Gujarat" },
  { name: "Summit Energy — Solar Division", site: "Solar Division HQ", pin: "560066", addr: "Whitefield Tech Park, Bengaluru, Karnataka" },
  { name: "Summit Energy — Trading Co", site: "Trading Desk, BKC", pin: "400051", addr: "Bandra Kurla Complex, Mumbai, Maharashtra" },
  { name: "Summit Energy — Services Ltd", site: "Service Center East", pin: "700091", addr: "Salt Lake Sector V, Kolkata, West Bengal" },
];

function buildPayload({ orgId, countryId, stateId, cityId }) {
  const fixed = process.env.ERM_FIXED === "1";
  if (fixed) {
    return {
      companyId: 0,
      organizationId: orgId,
      companyName: "Summit Energy — North Plant",
      companySite: "North Plant, GIFT City",
      countryId, stateId, cityId,
      pincode: "382355",
      address: "Block C, GIFT City, Gandhinagar, Gujarat",
      companyLogoImageUrl: "",
    };
  }
  const c = pick(COMPANIES);
  const suffix = String(Date.now()).slice(-5);
  return {
    companyId: 0,
    organizationId: orgId,
    companyName: `${c.name} ${suffix}`,
    companySite: c.site,
    countryId, stateId, cityId,
    pincode: c.pin,
    address: c.addr,
    companyLogoImageUrl: "",
  };
}

async function main() {
  console.log(`Backend: ${BASE}`);
  console.log(`Org: ${ORG_ID}`);
  console.log(`Login as: ${EMAIL}`);

  let token = null;
  if (!process.env.ERM_OTP) {
    const loginData = await call("/authenticate/login", {
      method: "POST",
      body: { username: EMAIL, password: PASSWORD },
    });
    token = extractToken(loginData);
  }
  if (!token) {
    const otp = process.env.ERM_OTP || (await promptStdin("Enter the OTP you received: "));
    if (!otp) {
      console.error("No OTP provided.");
      process.exit(1);
    }
    const otpData = await call("/authenticate/verify-otp", {
      method: "POST",
      body: { username: EMAIL, email: EMAIL, otp: String(otp).trim() },
    });
    token = extractToken(otpData);
    if (!token) {
      console.error("OTP verification returned no token. Raw data:");
      console.error(JSON.stringify(otpData, null, 2));
      process.exit(1);
    }
  }
  console.log("Logged in, token acquired.");

  // Valid geography (reuse the org's chain — default to the first available).
  const countries = await call("/org/country/all", { token });
  const country = (Array.isArray(countries) ? countries : countries?.data ?? [])[0];
  const states = await call(`/org/state/all/${country.id}`, { token });
  const state = (Array.isArray(states) ? states : [])[0];
  const cities = await call(`/org/city/all/${state.id}`, { token });
  const city = (Array.isArray(cities) ? cities : [])[0];
  console.log(`Geo: ${country.countryName} / ${state.stateName} / ${city.cityName} (ids ${country.id}/${state.id}/${city.id})`);

  const payload = buildPayload({ orgId: ORG_ID, countryId: country.id, stateId: state.id, cityId: city.id });
  console.log("\nPayload:");
  console.log(JSON.stringify(payload, null, 2));

  console.log("\nCreating company…");
  const created = await call("/org/company/create", { method: "POST", body: payload, token });
  const companyId = created?.companyId ?? created?.id ?? "(id not in response)";
  console.log(`✓ Created. companyId = ${companyId}`);
  console.log("Response data:", JSON.stringify(created, null, 2));

  if (TEST_DUP) {
    console.log("\nERM_DUP=1 → re-sending the SAME payload to test duplicate handling…");
    try {
      await call("/org/company/create", { method: "POST", body: payload, token });
      console.log("⚠ Second create did NOT error — backend allowed a duplicate.");
    } catch (err) {
      console.log(`✓ Duplicate rejected by backend: ${err.message}`);
    }
  }
}

main().catch((err) => {
  console.error("\n✗ Failed:", err.message);
  process.exit(1);
});
