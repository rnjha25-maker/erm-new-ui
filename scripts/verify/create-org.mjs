/**
 * Real-API smoke test: create ONE organization against the live backend.
 *
 * It logs in, pulls a valid country + plan, builds a dummy org payload with a
 * unique (timestamped) name + valid GST/PAN/phone/email, and POSTs it to
 * /org/organization/create. Prints the new organizationId or the error.
 *
 * Usage (bash):
 *   ERM_EMAIL='you@example.com' ERM_PASSWORD='yourpassword' \
 *     node scripts/verify/create-org.mjs
 *
 * Optional overrides:
 *   ERM_BASE_URL   (default http://13.205.110.140:8080)
 *   ERM_DUP        set to "1" to re-send the SAME payload twice and show the
 *                  backend's duplicate response on the 2nd call.
 */

const BASE = (process.env.ERM_BASE_URL || "http://13.205.110.140:8080").replace(
  /\/+$/,
  "",
);
const EMAIL = process.env.ERM_EMAIL;
const PASSWORD = process.env.ERM_PASSWORD;
const TEST_DUP = process.env.ERM_DUP === "1";

if (!EMAIL || !PASSWORD) {
  console.error("Set ERM_EMAIL and ERM_PASSWORD env vars. Example:");
  console.error(
    "  ERM_EMAIL='you@example.com' ERM_PASSWORD='secret' node scripts/verify/create-org.mjs",
  );
  process.exit(1);
}

/** Read a single line from stdin (for the OTP prompt). */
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

/** Unwrap the backend envelope { data, message, status }. */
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
  const keys = [
    "token",
    "authToken",
    "accessToken",
    "jwt",
    "jwtToken",
    "idToken",
  ];
  for (const k of keys)
    if (typeof data[k] === "string" && data[k]) return data[k];
  // shallow nested scan
  for (const v of Object.values(data)) {
    if (v && typeof v === "object") {
      const found = extractToken(v);
      if (found) return found;
    }
  }
  return null;
}

const digits = (n) =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
const upper = (n) =>
  Array.from({ length: n }, () =>
    String.fromCharCode(65 + Math.floor(Math.random() * 26)),
  ).join("");
// Valid-format GST: 2 digits + 5 letters + 4 digits + 1 letter + 1 alnum(1-9A-Z) + Z + 1 alnum.
const randGst = () =>
  `${digits(2)}${upper(5)}${digits(4)}${upper(1)}${upper(1)}Z${upper(1)}`;
const randPan = () => `${upper(5)}${digits(4)}${upper(1)}`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// A pool of realistic, meaningful companies with matching admin + address, so
// the created org looks like a real tenant instead of "Test Org 17944…".
const COMPANIES = [
  {
    name: "Meridian Logistics Pvt Ltd",
    domain: "meridianlogistics.com",
    first: "Arjun",
    last: "Mehta",
    loc: "Plot 42, MIDC Industrial Area, Andheri East",
    pin: "400093",
  },
  {
    name: "Aurora Health Systems",
    domain: "aurorahealth.in",
    first: "Neha",
    last: "Kapoor",
    loc: "14 Cyber Greens, DLF Phase 3",
    pin: "122002",
  },
  {
    name: "Brightpath Financial Services",
    domain: "brightpathfin.com",
    first: "Rohan",
    last: "Verma",
    loc: "7th Floor, Prestige Tower, MG Road",
    pin: "560001",
  },
  {
    name: "Greenfield Agro Industries",
    domain: "greenfieldagro.in",
    first: "Kavya",
    last: "Nair",
    loc: "Survey 88, Shamshabad Road",
    pin: "500409",
  },
  {
    name: "Vertex Manufacturing Co",
    domain: "vertexmfg.com",
    first: "Imran",
    last: "Sheikh",
    loc: "Unit 9, SIPCOT Industrial Park",
    pin: "602105",
  },
  {
    name: "Nimbus Cloud Technologies",
    domain: "nimbuscloud.io",
    first: "Ananya",
    last: "Rao",
    loc: "Tower B, Mindspace, Hitec City",
    pin: "500081",
  },
  {
    name: "Harbour Retail Group",
    domain: "harbourretail.com",
    first: "Vikram",
    last: "Singh",
    loc: "22 Marine Drive Commercial Complex",
    pin: "400020",
  },
  {
    name: "Summit Energy Solutions",
    domain: "summitenergy.in",
    first: "Priya",
    last: "Desai",
    loc: "Block C, GIFT City, Gandhinagar",
    pin: "382355",
  },
];

function buildPayload({ countryId, stateId, cityId, planId }) {
  // ERM_FIXED=1 → STABLE values (same every run) so a repeat hit is a true
  // duplicate. Default → a real-world company picked from the pool, with a
  // short unique suffix on the name/email so clean creates don't collide.
  const fixed = process.env.ERM_FIXED === "1";

  if (fixed) {
    return baseOrg({
      countryId,
      stateId,
      cityId,
      planId,
      name: "Meridian Logistics Pvt Ltd",
      pin: "400093",
      loc: "Plot 42, MIDC Industrial Area, Andheri East",
      first: "Arjun",
      middle: "",
      last: "Mehta",
      email: "arjun.mehta@meridianlogistics.com",
      phone: "9820012345",
      alt: "9820067890",
      gst: "27ABCDE1234F1Z5",
      pan: "ABCDE1234F",
    });
  }

  const c = pick(COMPANIES);
  const suffix = String(Date.now()).slice(-5); // short, keeps it unique
  return baseOrg({
    countryId,
    stateId,
    cityId,
    planId,
    name: `${c.name} ${suffix}`,
    pin: c.pin,
    loc: c.loc,
    first: c.first,
    middle: "",
    last: c.last,
    email: `${c.first}.${c.last}.${suffix}@${c.domain}`.toLowerCase(),
    phone: `9${digits(9)}`,
    alt: `8${digits(9)}`,
    gst: randGst(),
    pan: randPan(),
  });
}

/** Assemble the official createOrganization body from meaningful parts. */
function baseOrg({
  countryId,
  stateId,
  cityId,
  planId,
  name,
  pin,
  loc,
  first,
  middle,
  last,
  email,
  phone,
  alt,
  gst,
  pan,
}) {
  return {
    organizationId: 0,
    name,
    pinCode: pin,
    businessLocation: loc,
    countryId,
    stateId,
    cityId,
    description: `${name} — enterprise risk management tenant.`,
    adminFirstName: first,
    adminMiddleName: middle,
    adminLastName: last,
    email,
    phone,
    alternatePhone: alt,
    adminPoc: true,
    planId,
    status: "ACTIVE",
    gstNo: gst,
    panNo: pan,
    noOfBasicUsers: 50,
    noOfAdvancedUsers: 10,
    adminCount: 2,
    companyCount: 2,
    orgImgUrl: "",
    logo: "",
    docId: "",
    profileImageUrl: "",
    licenseEndDate: new Date(Date.now() + 365 * 864e5)
      .toISOString()
      .slice(0, 10),
    gracePeriodDays: 15,
    autoRenew: true,
  };
}

async function main() {
  console.log(`Backend: ${BASE}`);
  console.log(`Login as: ${EMAIL}`);

  // If an OTP is already in hand, skip the login call (which would send a NEW
  // OTP and invalidate the one the user has). Go straight to verify-otp.
  let token = null;
  if (!process.env.ERM_OTP) {
    const loginData = await call("/authenticate/login", {
      method: "POST",
      body: { username: EMAIL, password: PASSWORD },
    });
    token = extractToken(loginData);
  }

  // OTP flow: login returns no token, just "OTP sent." Read the code the user
  // received and verify it. Pass it via ERM_OTP, or we prompt on stdin.
  if (!token) {
    const otp =
      process.env.ERM_OTP ||
      (await promptStdin("Enter the OTP you received: "));
    if (!otp) {
      console.error(
        "No OTP provided. Re-run with ERM_OTP=<code> or type it when prompted.",
      );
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

  const countries = await call("/org/country/all", { token });
  const country = (
    Array.isArray(countries) ? countries : (countries?.data ?? [])
  )[0];
  if (!country) throw new Error("No countries returned.");
  const states = await call(`/org/state/all/${country.id}`, { token });
  const state = (Array.isArray(states) ? states : [])[0];
  if (!state) throw new Error(`No states for country ${country.id}.`);
  const cities = await call(`/org/city/all/${state.id}`, { token });
  const city = (Array.isArray(cities) ? cities : [])[0];
  if (!city) throw new Error(`No cities for state ${state.id}.`);

  const plans = await call("/org/plan/get-allPlans", { token });
  const plan = (Array.isArray(plans) ? plans : (plans?.plans ?? []))[0];
  const planId = plan?.planId ?? plan?.id ?? 0;

  console.log(
    `Geo: ${country.countryName} / ${state.stateName} / ${city.cityName}  (ids ${country.id}/${state.id}/${city.id}), planId ${planId}`,
  );

  const payload = buildPayload({
    countryId: country.id,
    stateId: state.id,
    cityId: city.id,
    planId,
  });
  console.log("\nPayload:");
  console.log(JSON.stringify(payload, null, 2));

  console.log("\nCreating organization…");
  const created = await call("/org/organization/create", {
    method: "POST",
    body: payload,
    token,
  });
  const orgId =
    created?.organizationId ?? created?.id ?? "(id not in response)";
  console.log(`✓ Created. organizationId = ${orgId}`);
  console.log("Response data:", JSON.stringify(created, null, 2));

  if (TEST_DUP) {
    console.log(
      "\nERM_DUP=1 → re-sending the SAME payload to test duplicate handling…",
    );
    try {
      await call("/org/organization/create", {
        method: "POST",
        body: payload,
        token,
      });
      console.log(
        "⚠ Second create did NOT error — backend allowed a duplicate.",
      );
    } catch (err) {
      console.log(`✓ Duplicate rejected by backend: ${err.message}`);
    }
  }
}

main().catch((err) => {
  console.error("\n✗ Failed:", err.message);
  process.exit(1);
});
