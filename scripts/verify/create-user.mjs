/**
 * Real-API smoke test: create ONE user and assign the Company Admin role.
 *
 * Flow: login (OTP) → fetch roles, find "Company Admin" → resolve an
 * org/company/branch/department chain → build a CreateUserRequest with that
 * roleId → POST /user-setup/users/save. Prints the new userId or the error.
 *
 * Usage:
 *   ERM_EMAIL='..' ERM_PASSWORD='..' ERM_OTP='1234' \
 *     ERM_ORG_ID=103110 ERM_COMPANY_ID=103113 node scripts/verify/create-user.mjs
 *
 * ERM_ORG_ID / ERM_COMPANY_ID / ERM_BRANCH_ID / ERM_DEPT_ID are optional; the
 * script resolves sensible ones from the org if omitted.
 */

const BASE = (process.env.ERM_BASE_URL || "http://13.205.110.140:8080").replace(/\/+$/, "");
const EMAIL = process.env.ERM_EMAIL;
const PASSWORD = process.env.ERM_PASSWORD;
const ORG_ID = Number(process.env.ERM_ORG_ID || 103110);
const COMPANY_ID = Number(process.env.ERM_COMPANY_ID || 103113);
let BRANCH_ID = Number(process.env.ERM_BRANCH_ID || 0);
let DEPT_ID = Number(process.env.ERM_DEPT_ID || 0);

if (!EMAIL || !PASSWORD) { console.error("Set ERM_EMAIL, ERM_PASSWORD, ERM_OTP."); process.exit(1); }

async function call(path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json, */*" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  let env; try { env = await res.json(); } catch { throw new Error(`HTTP ${res.status} for ${path} (non-JSON)`); }
  if (env && typeof env === "object" && "status" in env) {
    if (env.status === "SUCCESS") return env.data;
    throw new Error(env.message || `Request failed: ${path}`);
  }
  if (res.ok) return env;
  throw new Error(`HTTP ${res.status} for ${path}`);
}
function tok(d){ if(!d) return null; for(const k of ["token","authToken","accessToken","jwt","jwtToken","idToken"]) if(typeof d[k]==="string"&&d[k]) return d[k]; for(const v of Object.values(d)) if(v&&typeof v==="object"){const f=tok(v); if(f) return f;} return null; }
const arrOf = (data, key) => (Array.isArray(data) ? data : data?.[key] ?? []);
const digits = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");

async function main() {
  console.log(`Backend: ${BASE}  org:${ORG_ID} company:${COMPANY_ID}`);

  let token = null;
  if (!process.env.ERM_OTP) token = tok(await call("/authenticate/login", { method: "POST", body: { username: EMAIL, password: PASSWORD } }));
  if (!token) token = tok(await call("/authenticate/verify-otp", { method: "POST", body: { username: EMAIL, email: EMAIL, otp: String(process.env.ERM_OTP).trim() } }));
  if (!token) throw new Error("No token");
  console.log("Logged in.");

  // 1) Roles → find Company Admin.
  const rolesData = await call("/org/role/all", { token });
  const roles = arrOf(rolesData, "roles");
  const COMPANY_ADMIN_RE = /company[_\s-]?admin/i;
  const role =
    roles.find((r) => COMPANY_ADMIN_RE.test(r.roleName ?? r.name ?? "")) ||
    roles.find((r) => COMPANY_ADMIN_RE.test(r.roleTypeCode ?? r.roleCode ?? ""));
  if (!role) {
    console.error("Could not find a Company Admin role. Available roles:");
    console.error(roles.map((r) => `  ${r.roleId ?? r.id} — ${r.roleName ?? r.name}`).join("\n"));
    process.exit(1);
  }
  const roleId = role.roleId ?? role.id;
  console.log(`Company Admin role → roleId ${roleId} (${role.roleName ?? role.name})`);

  // 2) Geography.
  const countries = await call("/org/country/all", { token });
  const country = (Array.isArray(countries) ? countries : countries?.data ?? [])[0];
  const state = (await call(`/org/state/all/${country.id}`, { token }))[0];
  const city = (await call(`/org/city/all/${state.id}`, { token }))[0];

  // 3) Branch + Department (resolve from the company/org if not provided).
  if (!BRANCH_ID) {
    const branches = arrOf(await call(`/org/branch/get-all-branches-by-company-id/${COMPANY_ID}`, { token }), "branches");
    BRANCH_ID = branches[0]?.branchId || 0;
  }
  if (!DEPT_ID) {
    const deps = arrOf(await call(`/org/department/all-by-organization-id/${ORG_ID}`, { token }), "departments");
    DEPT_ID = deps[0]?.departmentId || 0;
  }
  console.log(`Scope → org ${ORG_ID}, company ${COMPANY_ID}, branch ${BRANCH_ID}, dept ${DEPT_ID}`);

  // 4) Build the CreateUserRequest.
  const stamp = String(Date.now()).slice(-5);
  const payload = {
    userId: 0,
    firstName: "Rahul",
    middleName: "",
    lastName: `Sharma ${stamp}`,
    email: `rahul.sharma.${stamp}@summitenergy.in`,
    phone: `+9198${digits(8)}`,
    address: "Bandra Kurla Complex, Mumbai, Maharashtra",
    countryId: country.id,
    stateId: state.id,
    cityId: city.id,
    organizationId: ORG_ID,
    // Backend's misspelled company key — this is the live contract.
    componyId: COMPANY_ID,
    branchId: BRANCH_ID,
    departmentId: DEPT_ID,
    roleIds: [Number(roleId)],
    status: "ACTIVE",
    profileImageUrl: null,
  };
  console.log("\nPayload:");
  console.log(JSON.stringify(payload, null, 2));

  console.log("\nCreating user…");
  const created = await call("/user-setup/users/save", { method: "POST", body: payload, token });
  const userId = created?.userId ?? created?.id ?? "(id not in response)";
  console.log(`✓ Created. userId = ${userId}`);
  console.log("Response data:", JSON.stringify(created, null, 2));
}
main().catch((e) => { console.error("\n✗ Failed:", e.message); process.exit(1); });
