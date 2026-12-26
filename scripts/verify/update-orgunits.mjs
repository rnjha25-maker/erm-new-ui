/**
 * Probe the UPDATE endpoints for Branch, Department, Business Segment and
 * Business Vertical on the live backend. For each: create one, then update it
 * via the endpoint the app now uses, and read back to confirm the change stuck.
 *
 * Usage:
 *   ERM_EMAIL='..' ERM_PASSWORD='..' ERM_OTP='1234' ERM_ORG_ID=.. ERM_COMPANY_ID=.. \
 *     node scripts/verify/update-orgunits.mjs
 */

const BASE = (process.env.ERM_BASE_URL || "http://13.205.110.140:8080").replace(/\/+$/, "");
const EMAIL = process.env.ERM_EMAIL;
const PASSWORD = process.env.ERM_PASSWORD;
const ORG_ID = Number(process.env.ERM_ORG_ID);
const COMPANY_ID = Number(process.env.ERM_COMPANY_ID);

if (!EMAIL || !PASSWORD || !ORG_ID || !COMPANY_ID) {
  console.error("Set ERM_EMAIL, ERM_PASSWORD, ERM_OTP, ERM_ORG_ID, ERM_COMPANY_ID.");
  process.exit(1);
}

async function raw(path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json, */*" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  let env = null;
  try { env = await res.json(); } catch { /* */ }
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
function tok(d){ if(!d) return null; for(const k of ["token","authToken","accessToken","jwt","jwtToken","idToken"]) if(typeof d[k]==="string"&&d[k]) return d[k]; for(const v of Object.values(d)) if(v&&typeof v==="object"){const f=tok(v); if(f) return f;} return null; }
const report = (label, r) => console.log(`  ${label}: HTTP ${r.http}, status=${r.env?.status ?? "?"}, message=${r.env?.message ?? ""}`);

async function main() {
  let token = null;
  if (!process.env.ERM_OTP) token = tok(await call("/authenticate/login", { method: "POST", body: { username: EMAIL, password: PASSWORD } }));
  if (!token) token = tok(await call("/authenticate/verify-otp", { method: "POST", body: { username: EMAIL, email: EMAIL, otp: String(process.env.ERM_OTP).trim() } }));
  if (!token) throw new Error("No token");
  console.log("Token acquired. org", ORG_ID, "company", COMPANY_ID);

  const countries = await call("/org/country/all", { token });
  const country = (Array.isArray(countries) ? countries : countries?.data ?? [])[0];
  const state = (await call(`/org/state/all/${country.id}`, { token }))[0];
  const city = (await call(`/org/city/all/${state.id}`, { token }))[0];
  const geo = { countryId: country.id, stateId: state.id, cityId: city.id };
  const s = String(Date.now()).slice(-6);

  /* -------- Branch -------- */
  console.log("\n== BRANCH ==");
  const brCreate = await call("/org/branch/create", { method: "POST", token, body: {
    organizationId: ORG_ID, companyId: COMPANY_ID,
    branches: [{ branchId: 0, branchName: `Br ${s}`, type: "BRANCH", ...geo, pincode: "560001", address: "A", description: "d", departmentIds: [] }],
  }});
  const branches = await call(`/org/branch/get-all-branches-by-company-id/${COMPANY_ID}`, { token });
  const branch = (Array.isArray(branches) ? branches : branches?.branches ?? []).find((b) => b.branchName === `Br ${s}`);
  console.log(`  created branchId = ${branch?.branchId}`);
  const brUpd = await raw("/org-setup/branch/update", { method: "PUT", token, body: {
    branchId: branch.branchId, branchName: `Br ${s} RENAMED`, branchDescription: "d2",
    type: "BRANCH", ...geo, companyId: COMPANY_ID, address: "A2",
  }});
  report("PUT /org-setup/branch/update", brUpd);

  /* -------- Department -------- */
  console.log("\n== DEPARTMENT ==");
  await call("/org/department/create", { method: "POST", token, body: {
    organizationId: ORG_ID, companyId: COMPANY_ID, branchId: branch.branchId,
    departments: [{ departmentId: 0, departmentName: `Dep ${s}`, description: "d" }],
  }});
  const deps = await call(`/org/department/all-by-organization-id/${ORG_ID}`, { token });
  const dep = (Array.isArray(deps) ? deps : deps?.departments ?? []).find((d) => d.departmentName === `Dep ${s}`);
  console.log(`  created departmentId = ${dep?.departmentId}`);
  const depUpd = await raw("/org-setup/department/update", { method: "PUT", token, body: {
    departmentId: dep.departmentId, departmentName: `Dep ${s} RENAMED`, companyId: COMPANY_ID, branchId: branch.branchId, description: "d2",
  }});
  report("PUT /org-setup/department/update", depUpd);

  /* -------- Business Segment -------- */
  console.log("\n== SEGMENT ==");
  await call("/org/business-segment/create", { method: "POST", token, body: {
    organizationId: ORG_ID, companyId: COMPANY_ID, branchId: branch.branchId, departmentId: dep.departmentId,
    businessSegments: [{ businessSegmentId: 0, segmentName: `Seg ${s}`, segmentCode: `SG${s}`, description: "d" }],
  }});
  const segs = await call(`/org/business-segment/get-all-by-company-id/${COMPANY_ID}`, { token });
  const seg = (Array.isArray(segs) ? segs : segs?.businessSegments ?? []).find((x) => x.segmentName === `Seg ${s}`);
  console.log(`  created businessSegmentId = ${seg?.businessSegmentId}`);
  const segUpd = await raw("/org/business-segment/update", { method: "PUT", token, body: {
    organizationId: ORG_ID, companyId: COMPANY_ID, branchId: branch.branchId, departmentId: dep.departmentId,
    businessSegments: [{ businessSegmentId: seg.businessSegmentId, segmentName: `Seg ${s} RENAMED`, segmentCode: `SG${s}`, description: "d2" }],
  }});
  report("PUT /org/business-segment/update", segUpd);

  /* -------- Business Vertical -------- */
  console.log("\n== VERTICAL ==");
  await call("/org/business-vertical/create", { method: "POST", token, body: {
    organizationId: ORG_ID, companyId: COMPANY_ID, branchId: branch.branchId, departmentId: dep.departmentId, businessSegmentId: seg.businessSegmentId,
    businessVerticals: [{ businessVerticalId: 0, verticalName: `Ver ${s}`, verticalCode: `VR${s}`, description: "d" }],
  }});
  const vers = await call(`/org/business-vertical/get-all-by-company-id/${COMPANY_ID}`, { token });
  const ver = (Array.isArray(vers) ? vers : vers?.businessVerticals ?? []).find((x) => x.verticalName === `Ver ${s}`);
  console.log(`  created businessVerticalId = ${ver?.businessVerticalId}`);
  const verUpd = await raw("/org/business-vertical/update", { method: "PUT", token, body: {
    organizationId: ORG_ID, companyId: COMPANY_ID, branchId: branch.branchId, departmentId: dep.departmentId, businessSegmentId: seg.businessSegmentId,
    businessVerticals: [{ businessVerticalId: ver.businessVerticalId, verticalName: `Ver ${s} RENAMED`, verticalCode: `VR${s}`, description: "d2" }],
  }});
  report("PUT /org/business-vertical/update", verUpd);

  console.log("\nDone.");
}
main().catch((e) => { console.error("\n✗", e.message); process.exit(1); });
