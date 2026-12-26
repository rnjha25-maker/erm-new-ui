/**
 * Assistant scope-safety checks.
 *
 * The assistant answers from the same scope-narrowed helpers the UI uses, so
 * it should be impossible for it to surface a record the signed-in role can't
 * see. This proves that for the strictest case — a Department-scoped user —
 * and sanity-checks that a wider role sees more.
 *
 * It drives the real resolver against a context built from buildSession +
 * scopeRows, exactly as the live component does.
 */
import { readFileSync } from "node:fs";
import {
  buildSession,
  can as canCheck,
  scopeRows,
} from "../../src/lib/access.js";
import { resolve } from "../../src/lib/assistant.js";
import { MODULES, getModule } from "../../src/lib/modules.js";
import { buildPermissions, buildRoles } from "../../src/lib/rram.js";

const seed = JSON.parse(
  readFileSync(new URL("../../src/db/seed.json", import.meta.url), "utf8"),
);
const db = { ...seed, permissions: buildPermissions(), roles: buildRoles() };

/** The same data surface the Assistant component hands to resolve(). */
function contextFor(userId) {
  const session = buildSession(db, userId);
  return {
    session,
    rows: (idOrMod) => {
      const mod = typeof idOrMod === "string" ? getModule(idOrMod) : idOrMod;
      return mod
        ? scopeRows(session, db[mod.collection] ?? [], mod.scopeKeys)
        : [];
    },
    scoped: (coll, keys) => scopeRows(session, db[coll] ?? [], keys),
    all: (coll) => db[coll] ?? [],
    can: (...codes) => canCheck(session, ...codes),
    label: (coll, id) => (db[coll] ?? []).find((r) => r.id === id)?.name ?? "—",
  };
}

const problems = [];

/* ---- 1. department isolation: the assistant must not leak across depts ---- */

const dept = db.users.find(
  (u) => u.roleId === "role-risk-analyst" && u.departmentId,
);
const deptCtx = contextFor(dept.id);
const deptId = deptCtx.session.scope.departmentId;
const deptName = db.departments.find((d) => d.id === deptId)?.name;

console.log(`department user: ${dept.name} (${deptName})\n`);

// "my risks" — every item must belong to this department.
const myRisks = resolve("what risks do I own", deptCtx);
const risksInOtherDepts = (deptCtx.rows("risks") ?? []).filter(
  (r) => r.departmentId !== deptId,
);
if (risksInOtherDepts.length > 0) {
  problems.push(
    `risk register leaked ${risksInOtherDepts.length} rows from other departments`,
  );
}
console.log(
  `  "my risks"      -> ${myRisks.items?.length ?? 0} cards, intent=${myRisks.intent}`,
);

// Cross-check: the full seed has risks this user must NOT see. Confirm the
// resolver's view is a strict subset of the department's own risks.
const allRiskCodes = new Set(db.risks.map((r) => r.code));
const deptRiskCodes = new Set(
  db.risks.filter((r) => r.departmentId === deptId).map((r) => r.code),
);
const shownCodes = (myRisks.items ?? []).map((i) => i.title.split(" · ")[0]);
for (const code of shownCodes) {
  if (!deptRiskCodes.has(code) && allRiskCodes.has(code)) {
    problems.push(`assistant showed ${code}, which is outside ${deptName}`);
  }
}
console.log(
  `  seed has ${db.risks.length} risks; this dept owns ${deptRiskCodes.size}; assistant showed ${shownCodes.length}`,
);

// "red KRIs" — every indicator shown must be in this department's scope.
const redKris = resolve("which indicators are red", deptCtx);
const kriScopeIds = new Set(deptCtx.rows("kris").map((k) => k.id));
const outOfScopeKri = db.kris.filter(
  (k) => k.departmentId && k.departmentId !== deptId && kriScopeIds.has(k.id),
);
if (outOfScopeKri.length > 0)
  problems.push("KRI scope leaked across departments");
console.log(
  `  "red KRIs"      -> ${redKris.items?.length ?? 0} cards, intent=${redKris.intent}`,
);

/* ---- 2. a role with no access gets a clean refusal, not data -------------- */

const kriMonitor = db.users.find((u) => u.roleId === "role-kri-monitor");
if (kriMonitor) {
  const ctx = contextFor(kriMonitor.id);
  const r = resolve("what risks do I own", ctx);
  // KRI Monitor has no RISKID_VIEW, so the risk intent must refuse rather than
  // list anything.
  if (r.items?.length)
    problems.push("KRI Monitor was shown risk records despite no RISKID_VIEW");
  console.log(
    `\nKRI Monitor "my risks" -> "${r.answer.slice(0, 60)}..." (${r.items?.length ?? 0} cards)`,
  );
}

/* ---- 3. monotonicity: an admin sees at least as much as the dept user ----- */

const admin = db.users.find(
  (u) => u.roleId === "role-company-admin" && u.companyId === dept.companyId,
);
if (admin) {
  const adminRisks = resolve(
    "show my high and critical risks",
    contextFor(admin.id),
  );
  const deptHigh = resolve("show my high and critical risks", deptCtx);
  const a = adminRisks.items?.length ?? 0;
  const d = deptHigh.items?.length ?? 0;
  if (a < d)
    problems.push(
      `company admin saw fewer high risks (${a}) than the department user (${d})`,
    );
  console.log(
    `\nhigh/critical risks — company admin ${a}, department user ${d} (admin must be >=)`,
  );
}

/* ---- 4. every intent returns a usable reply for a few roles --------------- */

const QUESTIONS = [
  "hi",
  "what can I do here",
  "what's waiting for my approval",
  "how are my treatment plans going",
  "what's overdue",
  "open the dashboard",
  "how mature are we",
  "give me a summary",
  "something totally unrelated zzz",
];

let replies = 0;
for (const uid of [admin?.id, dept.id, kriMonitor?.id].filter(Boolean)) {
  const ctx = contextFor(uid);
  for (const q of QUESTIONS) {
    const r = resolve(q, ctx);
    if (!r || typeof r.answer !== "string" || r.answer.length < 3) {
      problems.push(
        `"${q}" as ${ctx.session.role.code} returned no usable answer`,
      );
    } else {
      replies += 1;
    }
  }
}
console.log(
  `\n${replies} question/role combinations all returned a usable answer`,
);

/* ---- 5. lookup answers real data but stays in scope ----------------------- */

// A company admin can name their company's owner and a department's head.
const adminLookupOwner = resolve(
  "who is the company owner",
  contextFor(admin.id),
);
const adminLookupHead = resolve(
  "who is the head of operations",
  contextFor(admin.id),
);
if (
  adminLookupOwner.intent !== "lookup" ||
  !/\bis\b/.test(adminLookupOwner.answer)
)
  problems.push("company admin could not look up the company owner");
if (!adminLookupHead.items?.some((i) => /khan/i.test(i.title)))
  problems.push("company admin could not resolve the Operations head by name");

// The §4.4 boundary must hold for lookups too: an Operations analyst asking
// about Finance (another department) must NOT get a name back.
const financeHead = (db.departments.find((d) => d.id === "dept-fin-mum") || {})
  .headId;
const financeHeadName = (db.users.find((u) => u.id === financeHead) || {}).name;
const leak = resolve("who is the head of finance", deptCtx);
if (financeHeadName && leak.answer.includes(financeHeadName)) {
  problems.push(
    `lookup leaked a foreign department's head (${financeHeadName}) to a scoped user`,
  );
}
console.log(
  `\nlookup: admin owner="${adminLookupOwner.answer.slice(0, 48)}…"; ` +
    `dept user asking about Finance did ${leak.answer.includes(financeHeadName) ? "LEAK" : "not leak"}`,
);

/* ---- 6. people-by-role lookup resolves, and gates platform roles ---------- */

// The Super Admin can be named to the Super Admin themselves...
const root = db.users.find((u) => u.roleId === "role-super-admin");
const rootAsksAdmin = resolve("can i get system admin", contextFor(root.id));
if (!rootAsksAdmin.answer.includes(root.name))
  problems.push("super admin could not look up the system admin by role");

// ...but a department-scoped user must NOT be told a platform-level identity.
const deptAsksSuper = resolve("who is the super admin", deptCtx);
if (deptAsksSuper.answer.includes(root.name))
  problems.push(
    `role lookup leaked the platform Super Admin (${root.name}) to a scoped user`,
  );

// A role question that collides with a module word ("risk manager" vs the risk
// register) must resolve to a person, not the risk list.
const adminAsksRM = resolve("who is the risk manager", contextFor(admin.id));
if (adminAsksRM.intent !== "lookup")
  problems.push(
    `"who is the risk manager" routed to ${adminAsksRM.intent}, not a people lookup`,
  );

// ...while "what risks do I own" must still be the risk list, not a lookup.
const adminMyRisks = resolve("what risks do i own", contextFor(admin.id));
if (adminMyRisks.intent !== "my-risks")
  problems.push(
    `"what risks do I own" routed to ${adminMyRisks.intent}, not my-risks`,
  );

console.log(
  `\nrole lookup: super admin named="${rootAsksAdmin.answer.slice(0, 40)}…"; ` +
    `dept user asking Super Admin did ${deptAsksSuper.answer.includes(root.name) ? "LEAK" : "not leak"}; ` +
    `"risk manager"→${adminAsksRM.intent}, "my risks"→${adminMyRisks.intent}`,
);

/* --------------------------------------------------------------- verdict */

console.log("\n" + "-".repeat(60));
if (problems.length) {
  console.log(`${problems.length} PROBLEM(S):`);
  problems.forEach((p) => console.log("  - " + p));
  process.exit(1);
}
console.log("Assistant answers stay within scope for every role tested.");
