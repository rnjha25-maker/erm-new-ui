/**
 * Duplicate test for Department, Business Segment and Business Vertical.
 *
 * For each entity: send the SAME fixed payload twice and report whether the
 * backend blocks the 2nd create or allows a duplicate (by counting records
 * with that name before/after).
 *
 * Usage:
 *   ERM_EMAIL='..' ERM_PASSWORD='..' ERM_OTP='1234' ERM_ORG_ID=103110 \
 *     ERM_COMPANY_ID=103113 ERM_BRANCH_ID=103123 node scripts/verify/dup-orgunits.mjs
 *
 * ERM_BRANCH_ID is optional; if omitted, the first branch of the company is used.
 */

const BASE = (process.env.ERM_BASE_URL || "http://13.205.110.140:8080").replace(/\/+$/, "");
const EMAIL = process.env.ERM_EMAIL;
const PASSWORD = process.env.ERM_PASSWORD;
const ORG_ID = Number(process.env.ERM_ORG_ID || 103110);
const COMPANY_ID = Number(process.env.ERM_COMPANY_ID || 103113);
let BRANCH_ID = Number(process.env.ERM_BRANCH_ID || 0);

if (!EMAIL || !PASSWORD) { console.error("Set ERM_EMAIL, ERM_PASSWORD, ERM_OTP."); process.exit(1); }

async function raw(path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json, */*" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  let env = null; try { env = await res.json(); } catch {}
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
const arrOf = (data, key) => (Array.isArray(data) ? data : data?.[key] ?? []);

/** Create the same payload twice; count records named `name` before/after. */
async function dupTest({ label, token, createPath, payloadFor, listPath, listKey, nameOf, name }) {
  console.log(`\n== ${label} ==`);
  const before = arrOf(await call(listPath, { token }), listKey).filter((x) => nameOf(x) === name).length;

  console.log(`  1st create…`);
  try { await call(createPath, { method: "POST", token, body: payloadFor() }); console.log("    SUCCESS"); }
  catch (e) { console.log(`    1st create failed: ${e.message}`); }

  console.log(`  2nd create (same data)…`);
  let secondOk = false;
  try { await call(createPath, { method: "POST", token, body: payloadFor() }); secondOk = true; console.log("    SUCCESS"); }
  catch (e) { console.log(`    REJECTED: ${e.message}`); }

  const after = arrOf(await call(listPath, { token }), listKey).filter((x) => nameOf(x) === name).length;
  console.log(`  "${name}" count: before=${before}, after=${after}  (delta ${after - before})`);
  if (secondOk && after > before + 1) console.log(`  ⚠ DUPLICATE ALLOWED — backend created two "${name}".`);
  else if (!secondOk) console.log(`  ✓ Duplicate blocked by the backend.`);
  else console.log(`  ✓ No duplicate (only one survived).`);
}

async function main() {
  let token = null;
  if (!process.env.ERM_OTP) token = tok(await call("/authenticate/login", { method: "POST", body: { username: EMAIL, password: PASSWORD } }));
  if (!token) token = tok(await call("/authenticate/verify-otp", { method: "POST", body: { username: EMAIL, email: EMAIL, otp: String(process.env.ERM_OTP).trim() } }));
  if (!token) throw new Error("No token");
  console.log("Token acquired. org", ORG_ID, "company", COMPANY_ID);

  if (!BRANCH_ID) {
    const branches = arrOf(await call(`/org/branch/get-all-branches-by-company-id/${COMPANY_ID}`, { token }), "branches");
    BRANCH_ID = branches[0]?.branchId || 0;
  }
  console.log("branch", BRANCH_ID);

  const DEP_NAME = "Duplicate Department Test";
  const SEG_NAME = "Duplicate Segment Test";
  const VER_NAME = "Duplicate Vertical Test";

  // Department
  await dupTest({
    label: "DEPARTMENT", token,
    createPath: "/org/department/create",
    payloadFor: () => ({ organizationId: ORG_ID, companyId: COMPANY_ID, branchId: BRANCH_ID,
      departments: [{ departmentId: 0, departmentName: DEP_NAME, description: "dup test" }] }),
    listPath: `/org/department/all-by-organization-id/${ORG_ID}`, listKey: "departments",
    nameOf: (x) => x.departmentName, name: DEP_NAME,
  });

  // Need a department id for segment/vertical top-level scope.
  const deps = arrOf(await call(`/org/department/all-by-organization-id/${ORG_ID}`, { token }), "departments");
  const depId = deps.find((d) => d.departmentName === DEP_NAME)?.departmentId || deps[0]?.departmentId;

  // Business Segment
  await dupTest({
    label: "BUSINESS SEGMENT", token,
    createPath: "/org/business-segment/create",
    payloadFor: () => ({ organizationId: ORG_ID, companyId: COMPANY_ID, branchId: BRANCH_ID, departmentId: depId,
      businessSegments: [{ businessSegmentId: 0, segmentName: SEG_NAME, segmentCode: "DUPSEG", description: "dup test" }] }),
    listPath: `/org/business-segment/get-all-by-company-id/${COMPANY_ID}`, listKey: "businessSegments",
    nameOf: (x) => x.segmentName ?? x.bizSegmentName ?? x.businessSegmentName, name: SEG_NAME,
  });

  const segs = arrOf(await call(`/org/business-segment/get-all-by-company-id/${COMPANY_ID}`, { token }), "businessSegments");
  const segId = segs.find((s) => (s.segmentName ?? s.bizSegmentName) === SEG_NAME)?.businessSegmentId || segs[0]?.businessSegmentId;

  // Business Vertical
  await dupTest({
    label: "BUSINESS VERTICAL", token,
    createPath: "/org/business-vertical/create",
    payloadFor: () => ({ organizationId: ORG_ID, companyId: COMPANY_ID, branchId: BRANCH_ID, departmentId: depId, businessSegmentId: segId,
      businessVerticals: [{ businessVerticalId: 0, verticalName: VER_NAME, verticalCode: "DUPVER", description: "dup test" }] }),
    listPath: `/org/business-vertical/get-all-by-company-id/${COMPANY_ID}`, listKey: "businessVerticals",
    nameOf: (x) => x.verticalName ?? x.bizVerticalName ?? x.businessVerticalName, name: VER_NAME,
  });

  console.log("\nDone.");
}
main().catch((e) => { console.error("\n✗", e.message); process.exit(1); });
