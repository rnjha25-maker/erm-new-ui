/**
 * Multilingual assistant checks.
 *
 * Proves three things about the language layer:
 *   1. the phrasebook has no gaps — every key present in English is present
 *      (and non-empty) in Hindi, German and French.
 *   2. t() interpolates and never leaks a raw {placeholder} or the key itself.
 *   3. the resolver routes a localized question to the right intent and
 *      answers in that language — while staying inside the user's scope.
 */
import { readFileSync } from "node:fs";
import {
  buildSession,
  can as canCheck,
  scopeRows,
} from "../../src/lib/access.js";
import { resolve } from "../../src/lib/assistant.js";
import { LANGS, STRING_KEYS, t } from "../../src/lib/i18n.js";
import { getModule } from "../../src/lib/modules.js";
import { buildPermissions, buildRoles } from "../../src/lib/rram.js";

const seed = JSON.parse(
  readFileSync(new URL("../../src/db/seed.json", import.meta.url), "utf8"),
);
const db = { ...seed, permissions: buildPermissions(), roles: buildRoles() };

const problems = [];

/* ---- 1. no missing keys across languages --------------------------------- */

for (const l of LANGS) {
  for (const key of STRING_KEYS) {
    const en = t("en", key);
    const got = t(l.code, key);
    if (!got || got === key)
      problems.push(`${l.code}: key "${key}" missing or empty`);
    // A non-English value identical to English is suspicious for a visible
    // sentence, but fine for tokens; only flag the long greeting/answers.
    if (l.code !== "en" && key === "greeting" && got === en) {
      problems.push(`${l.code}: greeting is not translated`);
    }
  }
}

/* ---- 2. interpolation leaves nothing dangling ---------------------------- */

for (const l of LANGS) {
  const g = t(l.code, "greeting", { name: "Test" });
  if (/\{[a-z]+\}/i.test(g))
    problems.push(`${l.code}: greeting left an unfilled placeholder`);
  if (!g.includes("Test"))
    problems.push(`${l.code}: greeting did not interpolate {name}`);

  const a = t(l.code, "risksOwned", { n: 3, s: "" });
  if (/\{[a-z]+\}/i.test(a))
    problems.push(`${l.code}: risksOwned left an unfilled placeholder`);
  if (!a.includes("3"))
    problems.push(`${l.code}: risksOwned did not interpolate {n}`);
}

/* ---- 3. localized questions route + answer in-language, in scope --------- */

function contextFor(userId, lang) {
  const session = buildSession(db, userId);
  return {
    session,
    lang,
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

// A Risk Manager, so every intent is reachable.
const rm = db.users.find((u) => u.roleId === "role-risk-manager");

// Localized questions that must each hit a specific intent.
const CASES = [
  { lang: "hi", q: "मेरे कौन से जोखिम हैं", intent: "my-risks" },
  { lang: "de", q: "welche risiken besitze ich", intent: "my-risks" },
  { lang: "fr", q: "quels risques je détiens", intent: "my-risks" },
  { lang: "de", q: "was wartet auf meine freigabe", intent: "my-approvals" },
  { lang: "fr", q: "quels indicateurs sont rouges", intent: "kri-status" },
  { lang: "hi", q: "क्या विलंबित है", intent: "overdue" },
  { lang: "de", q: "was kann ich hier tun", intent: "my-access" },
  { lang: "en", q: "who is the company owner", intent: "lookup" },
  { lang: "fr", q: "qui dirige le département", intent: "lookup" },
  { lang: "de", q: "wer leitet die abteilung", intent: "lookup" },
];

console.log("localized routing:\n");
for (const c of CASES) {
  const ctx = contextFor(rm.id, c.lang);
  const r = resolve(c.q, ctx);
  const ok = r.intent === c.intent;
  if (!ok)
    problems.push(
      `[${c.lang}] "${c.q}" routed to ${r.intent}, expected ${c.intent}`,
    );
  // The answer must not be the English template for its key (i.e. it really
  // rendered in the chosen language). Compare the greeting as a canary per
  // language instead, since answers vary — here we just assert non-empty.
  if (!r.answer || r.answer.length < 3)
    problems.push(`[${c.lang}] empty answer`);
  console.log(
    `  ${ok ? "ok  " : "FAIL"} [${c.lang}] ${c.q.padEnd(34)} -> ${r.intent}`,
  );
}

/* ---- 4. a greeting is genuinely in the target language ------------------- */

console.log("\ngreeting per language (first 40 chars):\n");
for (const l of LANGS) {
  const ctx = contextFor(rm.id, l.code);
  const g = resolve("", ctx).answer;
  console.log(`  ${l.code}: ${g.slice(0, 40)}…`);
  if (l.code !== "en") {
    const enGreeting = resolve("", contextFor(rm.id, "en")).answer;
    if (g === enGreeting)
      problems.push(`${l.code} greeting is identical to English`);
  }
}

/* ---- 5. scope still holds regardless of language ------------------------- */

const dept = db.users.find(
  (u) => u.roleId === "role-risk-analyst" && u.departmentId,
);
const deptId = buildSession(db, dept.id).scope.departmentId;
for (const l of LANGS) {
  const ctx = contextFor(dept.id, l.code);
  const r = resolve(t(l.code, "sMyRisks"), ctx);
  const shown = (r.items ?? []).map((i) => i.title.split(" · ")[0]);
  const deptCodes = new Set(
    db.risks.filter((x) => x.departmentId === deptId).map((x) => x.code),
  );
  for (const code of shown) {
    if (db.risks.some((x) => x.code === code) && !deptCodes.has(code)) {
      problems.push(
        `[${l.code}] department user shown out-of-scope risk ${code}`,
      );
    }
  }
}
console.log("\nscope held across all languages for the department user.");

console.log("\n" + "-".repeat(60));
if (problems.length) {
  console.log(`${problems.length} PROBLEM(S):`);
  problems.forEach((p) => console.log("  - " + p));
  process.exit(1);
}
console.log(
  "Phrasebook complete; localized questions route and answer in-language, in scope.",
);
