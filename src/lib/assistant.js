/**
 * The ERM assistant's brain — a pure, client-side intent resolver.
 *
 * There is no LLM. The user types (or speaks) a question, this matches it to
 * one of a fixed set of intents, and answers from the local database. The
 * assistant is **scope-safe by construction**: every piece of data it reads
 * comes through the same `rows` / `scoped` / `can` helpers the rest of the app
 * uses, so a Department Head's assistant can only ever surface that
 * department's records — the §4.4 isolation rule is inherited, not
 * re-implemented here.
 *
 * It is also **multilingual**. Matching and phrasing are separate concerns:
 *   - MATCHERS carry per-language keyword sets, so a question asked in Hindi,
 *     German or French routes to the right intent.
 *   - every reply string comes from the i18n phrasebook (lib/i18n.js) keyed by
 *     `ctx.lang`, so the answer is written in the chosen language.
 * Data content (risk titles, people's names, statuses) is never translated —
 * it's real record text, so a non-English sentence wraps the original title.
 *
 * `resolve(question, ctx)` returns { intent, answer, items?, navigateTo?,
 * suggestions? }. `ctx` is the injected data surface, so this file stays
 * React-free and testable:
 *   { session, lang, rows(id), scoped(coll, keys), all(coll), can(code),
 *     label(coll, id) }
 */

import { t } from "./i18n";
import { MATURITY_DIMENSIONS } from "./options";
import { inherent, kriStatus, maturityScore, readingsFor } from "./risk";

/* ------------------------------------------------------------- scope helpers */

const COMPANY_KEYS = { groupKey: "groupId", companyKey: "companyId" };

const myScopeRisks = (ctx) => (ctx.can("RISKID_VIEW") ? ctx.rows("risks") : []);

function ownedRisks(ctx) {
  const me = ctx.session.userId;
  return myScopeRisks(ctx).filter(
    (r) => r.ownerId === me || r.coordinatorId === me,
  );
}

/* ---------------------------------------------------------------- matching */

/**
 * Keyword sets per intent, per language. A question matches an intent when it
 * contains any of that intent's words in any language — users mix languages,
 * and matching across all of them is more forgiving than guessing one.
 *
 * Order of the INTENT_ORDER array below is the resolution priority: more
 * specific intents (high-risks before my-risks) sit earlier.
 */
const KEYWORDS = {
  help: {
    en: ["hi", "hey", "hello", "help", "what can you"],
    hi: ["नमस्ते", "नमस्कार", "मदद", "सहायता", "हाय"],
    de: ["hallo", "hilfe", "hi", "was kannst du"],
    fr: ["bonjour", "salut", "aide", "aidez"],
  },
  "my-approvals": {
    en: ["approv", "waiting", "pending", "sign off", "sign-off", "my queue"],
    hi: ["अनुमोदन", "मंज़ूरी", "मंजूरी", "प्रतीक्षा", "स्वीकृति"],
    de: ["freigabe", "genehmig", "wartet", "warteschlange", "zustimmung"],
    fr: ["approbation", "approuver", "attente", "validation", "en attente"],
  },
  "kri-status": {
    en: ["kri", "indicator", "threshold", "red", "amber", "breach"],
    hi: ["संकेतक", "सूचक", "केआरआई", "लाल", "सीमा"],
    de: ["kri", "indikator", "schwellen", "rot", "bernstein", "grenzwert"],
    fr: ["kri", "indicateur", "seuil", "rouge", "alerte"],
  },
  treatments: {
    en: ["treatment", "mitigat", "remediat", "action plan", "progress"],
    hi: ["उपचार", "योजना", "समाधान", "प्रगति", "कार्य योजना"],
    de: ["maßnahme", "massnahme", "behandlung", "fortschritt", "aktionsplan"],
    fr: [
      "traitement",
      "plan d'action",
      "atténuation",
      "remédiation",
      "avancement",
    ],
  },
  "high-risks": {
    en: ["high", "critical", "worst", "top", "severe", "biggest"],
    hi: ["उच्च", "गंभीर", "सबसे बड़ा", "सबसे गंभीर", "शीर्ष"],
    de: ["hoch", "kritisch", "schlimmste", "größte", "schwer"],
    fr: ["élevé", "eleve", "critique", "pire", "grave", "plus grand"],
  },
  "my-risks": {
    en: ["risk", "my risk", "i own", "mine"],
    hi: ["जोखिम", "मेरे जोखिम", "मेरा जोखिम"],
    de: ["risiko", "risiken", "meine risiken"],
    fr: ["risque", "risques", "mes risques"],
  },
  maturity: {
    en: ["maturity", "rims", "how mature", "capability"],
    hi: ["परिपक्वता", "परिपक्व", "क्षमता"],
    de: ["reifegrad", "reife", "fähigkeit"],
    fr: ["maturité", "maturite", "capacité"],
  },
  overdue: {
    en: ["overdue", "late", "past due", "slipping", "behind", "sla"],
    hi: ["विलंबित", "देरी", "समय सीमा", "पिछड़"],
    de: ["überfällig", "ueberfaellig", "verspätet", "frist", "rückstand"],
    fr: ["en retard", "retard", "échéance", "dépassé", "sla"],
  },
  "my-access": {
    en: [
      "what can i",
      "my role",
      "my access",
      "my permission",
      "my rights",
      "who am i",
      "allowed to",
      "my scope",
    ],
    hi: [
      "मैं क्या",
      "मेरी भूमिका",
      "मेरी पहुँच",
      "मेरा अधिकार",
      "मैं कौन",
      "मेरा क्षेत्र",
    ],
    de: [
      "was kann ich",
      "meine rolle",
      "mein zugriff",
      "meine rechte",
      "wer bin ich",
      "mein bereich",
    ],
    fr: [
      "que puis-je",
      "mon rôle",
      "mon role",
      "mon accès",
      "mes droits",
      "qui suis-je",
      "mon périmètre",
    ],
  },
  navigate: {
    en: [
      "where",
      "open",
      "go to",
      "take me",
      "show me the",
      "find the",
      "navigate",
    ],
    hi: ["कहाँ", "खोल", "ले चल", "दिखा", "जाओ"],
    de: ["wo", "öffne", "oeffne", "zeig", "bring mich", "gehe zu", "navigier"],
    fr: ["où", "ou est", "ouvre", "emmène", "montre", "aller à", "naviguer"],
  },
  summary: {
    en: [
      "summary",
      "overview",
      "how many",
      "count",
      "status",
      "dashboard",
      "posture",
    ],
    hi: ["सारांश", "अवलोकन", "कितने", "गणना", "स्थिति", "डैशबोर्ड"],
    de: [
      "zusammenfassung",
      "überblick",
      "wie viele",
      "anzahl",
      "status",
      "dashboard",
    ],
    fr: [
      "résumé",
      "resume",
      "aperçu",
      "combien",
      "nombre",
      "statut",
      "tableau de bord",
    ],
  },
  lookup: {
    en: [
      "who",
      "owner",
      "owns",
      "head",
      "manager",
      "runs",
      "lead",
      "in charge",
      "responsible",
      "contact",
      "details of",
      "tell me about",
      "whose",
    ],
    hi: [
      "कौन",
      "मालिक",
      "स्वामी",
      "प्रमुख",
      "मुखिया",
      "प्रभारी",
      "जिम्मेदार",
      "संपर्क",
      "विवरण",
    ],
    de: [
      "wer",
      "eigentümer",
      "besitzer",
      "leiter",
      "leiterin",
      "chef",
      "verantwortlich",
      "zuständig",
      "kontakt",
      "details",
    ],
    fr: [
      "qui",
      "propriétaire",
      "proprietaire",
      "responsable",
      "chef",
      "dirige",
      "en charge",
      "contact",
      "détails",
      "details",
    ],
  },
};

/**
 * Priority order — first match wins, so specific beats general.
 *
 * `lookup` sits after my-access (so "who am i" stays a permissions question)
 * but before navigate/summary (so "who is the head of Operations" is answered
 * with a name rather than treated as navigation).
 */
const INTENT_ORDER = [
  "help",
  "my-approvals",
  "kri-status",
  "treatments",
  "high-risks",
  "my-risks",
  "maturity",
  "overdue",
  "my-access",
  "lookup",
  "navigate",
  "summary",
];

/**
 * True when the normalised question contains any keyword, in any language.
 *
 * Short keywords (≤ 3 chars, e.g. "hi", "wo", "ou", "kri") match only as
 * whole words, so a greeting word can't fire from inside another word — "hi"
 * must not match "...ich hier..." and route a real question to the greeting.
 * Longer keywords match as substrings, which is what makes stemming-free
 * matching forgiving ("approv" catches "approval", "approvals", "approved").
 */
function matches(intentId, q) {
  const sets = KEYWORDS[intentId];
  if (!sets) return false;

  const words = q.split(/\s+/);
  for (const code of Object.keys(sets)) {
    for (const kw of sets[code]) {
      const whole = kw.length <= 3 && !kw.includes(" ");
      if (whole ? words.includes(kw) : q.includes(kw)) return true;
    }
  }
  return false;
}

/* ----------------------------------------------------------------- handlers */

const HANDLERS = {
  help: (ctx) => ({
    answer: t(ctx.lang, "greeting", { name: firstName(ctx) }),
    suggestions: starterSuggestions(ctx),
  }),

  "my-approvals": (ctx) => {
    if (!ctx.can("WORKFLOW_VIEW"))
      return denied(ctx, t(ctx.lang, "apprNoAccess"));

    const me = ctx.session.userId;
    const mine = ctx
      .scoped("approvals", COMPANY_KEYS)
      .filter(
        (a) =>
          a.approverId === me &&
          (a.status === "Pending" || a.status === "Overdue"),
      );
    const overdue = mine.filter((a) => a.status === "Overdue");

    if (mine.length === 0) {
      return {
        answer: t(ctx.lang, "apprNone"),
        suggestions: nextSuggestions("my-approvals", ctx),
      };
    }
    return {
      answer: t(ctx.lang, "apprSome", {
        n: mine.length,
        s: plural(ctx.lang, mine.length),
        overdue: overdue.length
          ? t(ctx.lang, "apprOverdue", { n: overdue.length })
          : "",
      }),
      items: mine.map((a) => ({
        title: `${a.module} — ${a.stage}`,
        meta: `${a.status}${a.dueOn ? ` · ${a.dueOn}` : ""}`,
        tone: a.status === "Overdue" ? "warn" : "info",
        view: "approvals",
      })),
      navigateTo: "approvals",
      suggestions: nextSuggestions("my-approvals", ctx),
    };
  },

  "kri-status": (ctx) => {
    if (!ctx.can("KRI_VIEW")) return denied(ctx, t(ctx.lang, "kriNoAccess"));

    const kris = ctx.rows("kris");
    const readings = ctx.all("kriReadings");
    const graded = kris.map((kri) => {
      const latest = readingsFor(readings, kri.id)[0];
      return { kri, latest, ...kriStatus(kri, latest?.actual) };
    });
    const breaches = graded.filter(
      (g) => g.status === "Red" || g.status === "Amber",
    );

    if (kris.length === 0) {
      return {
        answer: t(ctx.lang, "kriNone"),
        suggestions: nextSuggestions("kri-status", ctx),
      };
    }
    if (breaches.length === 0) {
      return {
        answer: t(ctx.lang, "kriAllGreen", { n: kris.length }),
        navigateTo: "kriReadings",
        suggestions: nextSuggestions("kri-status", ctx),
      };
    }
    return {
      answer: t(ctx.lang, "kriBreaches", {
        n: breaches.length,
        total: kris.length,
        verb: breaches.length === 1 ? "is" : "are",
      }),
      items: breaches.map((g) => ({
        title: g.kri.name,
        meta: `${g.status}${g.latest ? ` · ${g.latest.actual}` : ""}`,
        tone: g.status === "Red" ? "warn" : "secondary",
        view: "kriReadings",
      })),
      navigateTo: "kriReadings",
      suggestions: nextSuggestions("kri-status", ctx),
    };
  },

  treatments: (ctx) => {
    if (!ctx.can("TREAT_VIEW"))
      return denied(ctx, t(ctx.lang, "treatNoAccess"));

    const me = ctx.session.userId;
    const plans = ctx.rows("treatments");
    const mine = plans.filter((x) => x.ownerId === me);
    const list = mine.length > 0 ? mine : plans;

    if (list.length === 0) {
      return {
        answer: t(ctx.lang, "treatNone"),
        suggestions: nextSuggestions("treatments", ctx),
      };
    }

    const overdue = list.filter((x) => x.status === "Overdue");
    const done = list.filter((x) => x.status === "Completed");

    return {
      answer: t(ctx.lang, "treatSummary", {
        n: list.length,
        s: plural(ctx.lang, list.length),
        label: t(ctx.lang, mine.length > 0 ? "treatOwn" : "treatScope"),
        done: done.length,
        overdue: overdue.length,
      }),
      items: list.slice(0, 6).map((x) => ({
        title: x.name,
        meta: `${x.status} · ${Number(x.progress) || 0}%`,
        tone:
          x.status === "Overdue"
            ? "warn"
            : x.status === "Completed"
              ? "accent"
              : "info",
        view: "treatments",
      })),
      navigateTo: "treatments",
      suggestions: nextSuggestions("treatments", ctx),
    };
  },

  "high-risks": (ctx) => {
    if (!ctx.can("RISKID_VIEW"))
      return denied(ctx, t(ctx.lang, "riskNoAccess"));

    const risks = myScopeRisks(ctx)
      .map((r) => ({ r, sev: inherent(r) }))
      .filter((x) => x.sev.band === "High" || x.sev.band === "Critical")
      .sort((a, b) => b.sev.score - a.sev.score);

    if (risks.length === 0) {
      return {
        answer: t(ctx.lang, "highNone"),
        suggestions: nextSuggestions("high-risks", ctx),
      };
    }
    return {
      answer: t(ctx.lang, "highSome", {
        n: risks.length,
        s: plural(ctx.lang, risks.length),
      }),
      items: risks.slice(0, 6).map(({ r, sev }) => ({
        title: `${r.code} · ${r.title}`,
        meta: `${sev.band} (${sev.score}) · ${r.status}`,
        tone: sev.tone,
        view: "risks",
      })),
      navigateTo: "risks",
      suggestions: nextSuggestions("high-risks", ctx),
    };
  },

  "my-risks": (ctx) => {
    if (!ctx.can("RISKID_VIEW"))
      return denied(ctx, t(ctx.lang, "riskNoAccess"));

    const owned = ownedRisks(ctx);
    const all = myScopeRisks(ctx);
    const list = owned.length > 0 ? owned : all;

    if (list.length === 0) {
      return {
        answer: t(ctx.lang, "riskNoneScope"),
        navigateTo: "risks",
        suggestions: nextSuggestions("my-risks", ctx),
      };
    }
    return {
      answer: t(ctx.lang, owned.length > 0 ? "risksOwned" : "risksScope", {
        n: list.length,
        s: plural(ctx.lang, list.length),
      }),
      items: list.slice(0, 6).map((r) => {
        const sev = inherent(r);
        return {
          title: `${r.code} · ${r.title}`,
          meta: `${sev.band} (${sev.score}) · ${r.status}`,
          tone: sev.tone,
          view: "risks",
        };
      }),
      navigateTo: "risks",
      suggestions: nextSuggestions("my-risks", ctx),
    };
  },

  maturity: (ctx) => {
    if (!ctx.can("MATURITY_VIEW"))
      return denied(ctx, t(ctx.lang, "maturityNoAccess"));
    const list = ctx.rows("maturityAssessments");
    if (list.length === 0) {
      return {
        answer: t(ctx.lang, "maturityNone"),
        suggestions: nextSuggestions("maturity", ctx),
      };
    }
    const latest = list[0];
    const m = maturityScore(latest, MATURITY_DIMENSIONS);
    return {
      answer: t(ctx.lang, "maturity", {
        name: latest.name,
        score: m.display,
        level: m.level,
        target: latest.targetLevel,
      }),
      items: [
        {
          title: latest.name,
          meta: `${m.display}/5 · ${m.level}`,
          tone: m.tone,
          view: "maturityAssessments",
        },
      ],
      navigateTo: "maturityAssessments",
      suggestions: nextSuggestions("maturity", ctx),
    };
  },

  overdue: (ctx) => {
    const items = [];
    if (ctx.can("TREAT_VIEW"))
      for (const x of ctx
        .rows("treatments")
        .filter((r) => r.status === "Overdue"))
        items.push({
          title: x.name,
          meta: "Treatment · overdue",
          tone: "warn",
          view: "treatments",
        });
    if (ctx.can("WORKFLOW_VIEW"))
      for (const a of ctx
        .scoped("approvals", COMPANY_KEYS)
        .filter((r) => r.status === "Overdue"))
        items.push({
          title: `${a.module} — ${a.stage}`,
          meta: "Approval · overdue",
          tone: "warn",
          view: "approvals",
        });
    if (ctx.can("REVIEW_VIEW"))
      for (const r of ctx
        .rows("riskReviews")
        .filter((x) => x.status === "Overdue"))
        items.push({
          title: r.code,
          meta: "Review · overdue",
          tone: "warn",
          view: "riskReviews",
        });

    if (items.length === 0) {
      return {
        answer: t(ctx.lang, "overdueNone"),
        suggestions: nextSuggestions("overdue", ctx),
      };
    }
    return {
      answer: t(ctx.lang, "overdueSome", {
        n: items.length,
        s: plural(ctx.lang, items.length),
      }),
      items: items.slice(0, 8),
      suggestions: nextSuggestions("overdue", ctx),
    };
  },

  "my-access": (ctx) => {
    const s = ctx.session;
    const can = (code) => ctx.can(code);
    // Ability phrases are short enough to translate inline here rather than
    // bloat the phrasebook; each is gated on the real permission.
    const A = ABILITIES[ctx.lang] ?? ABILITIES.en;
    const abilities = [
      can("RISKID_CREATE") && A.createRisks,
      can("RISKID_EDIT") && A.editRisks,
      can("RISKASSESS_CREATE") && A.assess,
      can("TREAT_CREATE") && A.treat,
      can("WORKFLOW_APPROVE") && A.approve,
      can("KRI_CREATE") && A.kris,
      can("HIER_EDIT") && A.hierarchy,
      can("ACCESS_EDIT") && A.users,
    ].filter(Boolean);

    const abilityText = abilities.length
      ? t(ctx.lang, "accessCan", { list: listWords(ctx.lang, abilities) })
      : t(ctx.lang, "accessView");

    return {
      answer: t(ctx.lang, "access", {
        name: s.user.name,
        role: s.role?.name ?? "—",
        scope: s.scope.label,
        boundary: s.scope.boundary,
        abilities: abilityText,
      }),
      navigateTo: "access-hierarchy",
      suggestions: nextSuggestions("my-access", ctx),
    };
  },

  /**
   * Open-ended factual lookup — "who owns X", "who's the head of Y", "tell me
   * about Z". This is what stops a reasonable question falling through to the
   * generic "I'm not sure".
   *
   * It finds the entity the question names (across the collections the session
   * can see), or infers one from the user's own scope when no name is given,
   * then answers from the record: a company's owner is its Company Admin, a
   * location/department/segment/vertical's head is its headId, a risk's owner
   * is its ownerId, and so on. Everything is read through the scope-narrowed
   * helpers, so a department user still can't learn another department's head.
   */
  lookup: (ctx, q) => {
    // "who is the system admin / company admin / risk manager / auditor" — a
    // question about a *role*, not a named entity. Answered from the users the
    // session is allowed to see, so it never names people out of scope.
    const roleHit = findRole(q);
    if (roleHit) return answerRole(ctx, roleHit);

    const match = findEntity(ctx, q);

    if (!match) {
      // Nothing named and nothing to infer — explain what it can look up.
      return {
        answer: t(ctx.lang, "lookupNotFound"),
        suggestions: lookupSuggestions(ctx),
      };
    }

    const { kind, record } = match;
    const person = resolveOwner(ctx, kind, record);

    if (!person) {
      return {
        answer: t(ctx.lang, "lookupNoOwner", {
          role: ROLE_WORD(ctx.lang, kind),
          name: entityName(record),
        }),
        items: [entityCard(kind, record)].filter(Boolean),
        suggestions: lookupSuggestions(ctx),
      };
    }

    return {
      answer: t(ctx.lang, "lookupOwner", {
        role: ROLE_WORD(ctx.lang, kind),
        name: entityName(record),
        person: person.name,
      }),
      items: [
        {
          title: person.name,
          meta: [person.title, person.email].filter(Boolean).join(" · "),
          tone: "info",
          view: ctx.can("ACCESS_VIEW") ? "users" : null,
        },
        entityCard(kind, record),
      ].filter(Boolean),
      suggestions: lookupSuggestions(ctx),
    };
  },

  navigate: (ctx, q) => {
    const target = DESTINATIONS.find(
      (d) =>
        d.keys.some((k) => q.includes(k)) &&
        (!d.permission || ctx.can(d.permission)),
    );
    if (!target) {
      return {
        answer: t(ctx.lang, "navNotFound"),
        suggestions: nextSuggestions("navigate", ctx),
      };
    }
    return {
      answer: t(ctx.lang, "navGo", { label: t(ctx.lang, target.labelKey) }),
      navigateTo: target.view,
      suggestions: nextSuggestions("navigate", ctx),
    };
  },

  summary: (ctx) => {
    const U = UNITS[ctx.lang] ?? UNITS.en;
    const parts = [];
    if (ctx.can("RISKID_VIEW"))
      parts.push(`${myScopeRisks(ctx).length} ${U.risks}`);
    if (ctx.can("TREAT_VIEW"))
      parts.push(`${ctx.rows("treatments").length} ${U.treatments}`);
    if (ctx.can("KRI_VIEW")) parts.push(`${ctx.rows("kris").length} ${U.kris}`);
    if (ctx.can("WORKFLOW_VIEW"))
      parts.push(
        `${ctx.scoped("approvals", COMPANY_KEYS).filter((a) => a.status !== "Approved" && a.status !== "Rejected").length} ${U.approvals}`,
      );

    return {
      answer: parts.length
        ? t(ctx.lang, "summary", {
            scope: ctx.session.scope.label,
            list: listWords(ctx.lang, parts),
          })
        : t(ctx.lang, "summaryThin"),
      navigateTo: "dashboard",
      suggestions: nextSuggestions("summary", ctx),
    };
  },
};

/* ----------------------------------------------------- small inline phrases */

/** "What can I do" ability clauses. Short, so kept here not in the phrasebook. */
const ABILITIES = {
  en: {
    createRisks: "create risks",
    editRisks: "edit risks",
    assess: "assess risks",
    treat: "plan treatments",
    approve: "approve submissions",
    kris: "manage KRIs",
    hierarchy: "edit the org hierarchy",
    users: "manage users and roles",
  },
  hi: {
    createRisks: "जोखिम बनाना",
    editRisks: "जोखिम संपादित करना",
    assess: "जोखिम आकलन",
    treat: "उपचार योजना बनाना",
    approve: "अनुमोदन करना",
    kris: "KRI प्रबंधित करना",
    hierarchy: "संगठन पदानुक्रम संपादित करना",
    users: "उपयोगकर्ता और भूमिकाएँ प्रबंधित करना",
  },
  de: {
    createRisks: "Risiken erstellen",
    editRisks: "Risiken bearbeiten",
    assess: "Risiken bewerten",
    treat: "Maßnahmen planen",
    approve: "Einreichungen freigeben",
    kris: "KRIs verwalten",
    hierarchy: "die Hierarchie bearbeiten",
    users: "Benutzer und Rollen verwalten",
  },
  fr: {
    createRisks: "créer des risques",
    editRisks: "modifier des risques",
    assess: "évaluer les risques",
    treat: "planifier des traitements",
    approve: "approuver des soumissions",
    kris: "gérer les KRI",
    hierarchy: "modifier la hiérarchie",
    users: "gérer les utilisateurs et rôles",
  },
};

/** Collection unit nouns for the summary line. */
const UNITS = {
  en: {
    risks: "risks",
    treatments: "treatment plans",
    kris: "indicators",
    approvals: "open approvals",
  },
  hi: {
    risks: "जोखिम",
    treatments: "उपचार योजनाएँ",
    kris: "संकेतक",
    approvals: "लंबित अनुमोदन",
  },
  de: {
    risks: "Risiken",
    treatments: "Maßnahmenpläne",
    kris: "Indikatoren",
    approvals: "offene Freigaben",
  },
  fr: {
    risks: "risques",
    treatments: "plans de traitement",
    kris: "indicateurs",
    approvals: "approbations en attente",
  },
};

/* ----------------------------------------------------- lookup machinery */

/**
 * The entity kinds the lookup intent understands, in search priority. Each
 * carries the scope keys to narrow its collection (so a department user only
 * searches their own department's rows), the field holding its owner/head,
 * and the words that name it in a question.
 */
const LOOKABLE = [
  {
    kind: "company",
    collection: "companies",
    scopeKeys: { groupKey: "groupId", companyKey: "id" },
    permission: "HIER_VIEW",
    nameKey: "name",
    words: {
      en: ["company"],
      hi: ["कंपनी"],
      de: ["firma", "unternehmen"],
      fr: ["entreprise", "société", "societe"],
    },
  },
  {
    kind: "location",
    collection: "locations",
    scopeKeys: {
      groupKey: "groupId",
      companyKey: "companyId",
      locationKey: "id",
    },
    permission: "HIER_VIEW",
    headKey: "headId",
    nameKey: "name",
    words: {
      en: ["location", "site", "plant", "office", "warehouse"],
      hi: ["स्थान", "कार्यालय", "संयंत्र"],
      de: ["standort", "werk", "büro"],
      fr: ["site", "emplacement", "usine", "bureau"],
    },
  },
  {
    kind: "department",
    collection: "departments",
    scopeKeys: {
      groupKey: "groupId",
      companyKey: "companyId",
      locationKey: "locationId",
      departmentKey: "id",
    },
    permission: "HIER_VIEW",
    headKey: "headId",
    nameKey: "name",
    words: {
      en: ["department", "dept", "team"],
      hi: ["विभाग"],
      de: ["abteilung"],
      fr: ["département", "departement", "service"],
    },
  },
  {
    kind: "segment",
    collection: "businessSegments",
    scopeKeys: {
      groupKey: "groupId",
      companyKey: "companyId",
      segmentKey: "id",
    },
    permission: "HIER_VIEW",
    headKey: "headId",
    nameKey: "name",
    words: { en: ["segment"], hi: ["खंड"], de: ["segment"], fr: ["segment"] },
  },
  {
    kind: "vertical",
    collection: "businessVerticals",
    scopeKeys: {
      groupKey: "groupId",
      companyKey: "companyId",
      segmentKey: "segmentId",
      verticalKey: "id",
    },
    permission: "HIER_VIEW",
    headKey: "headId",
    nameKey: "name",
    words: {
      en: ["vertical"],
      hi: ["वर्टिकल"],
      de: ["vertikale"],
      fr: ["verticale"],
    },
  },
  {
    kind: "risk",
    module: "risks",
    permission: "RISKID_VIEW",
    headKey: "ownerId",
    nameKey: "title",
    words: { en: ["risk"], hi: ["जोखिम"], de: ["risiko"], fr: ["risque"] },
  },
  {
    kind: "treatment",
    module: "treatments",
    permission: "TREAT_VIEW",
    headKey: "ownerId",
    nameKey: "name",
    words: {
      en: ["treatment", "plan"],
      hi: ["उपचार"],
      de: ["maßnahme"],
      fr: ["traitement"],
    },
  },
  {
    kind: "kri",
    module: "kris",
    permission: "KRI_VIEW",
    headKey: "ownerId",
    nameKey: "name",
    words: {
      en: ["kri", "indicator"],
      hi: ["संकेतक"],
      de: ["indikator"],
      fr: ["indicateur"],
    },
  },
];

/** Scope-narrowed rows for a lookable kind, or [] when the session can't see it. */
function lookableRows(ctx, def) {
  if (def.permission && !ctx.can(def.permission)) return [];
  return def.module
    ? ctx.rows(def.module)
    : ctx.scoped(def.collection, def.scopeKeys);
}

/**
 * Find the entity a lookup question refers to.
 *
 * First, a name match: scan every row of every lookable collection for its
 * name appearing in the question, longest name first so "ABC Retail" beats
 * "ABC". Failing that, if the question mentions a *kind* ("company", "my
 * department"), infer the row from the user's own scope. Returns
 * { kind, record } or null.
 */
/**
 * Whole-token containment: the phrase must sit on word boundaries, so "IT"
 * matches "the IT department" but not "critical", while multi-word names like
 * "information technology" still match. Diacritics and hyphens count as part
 * of a token so risk codes and accented names survive.
 */
function containsPhrase(haystack, phrase) {
  if (!phrase) return false;
  const esc = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${esc}([^\\p{L}\\p{N}]|$)`, "u").test(
    haystack,
  );
}

function findEntity(ctx, q) {
  const candidates = [];

  for (const def of LOOKABLE) {
    for (const row of lookableRows(ctx, def)) {
      const name = String(row[def.nameKey] ?? "").toLowerCase();
      if (name && name.length >= 3 && containsPhrase(q, name)) {
        candidates.push({ def, row, len: name.length });
      }
      // Structured record codes (a risk's ABC-OPS-2026-001), matched as a
      // whole token. Short hierarchy codes like a department's "IT" are
      // skipped — they collide with ordinary words ("crIT ical").
      const code = String(row.code ?? "").toLowerCase();
      if (
        code &&
        (code.includes("-") || code.length >= 5) &&
        containsPhrase(q, code)
      ) {
        candidates.push({ def, row, len: code.length });
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.len - a.len);
    const best = candidates[0];
    return { kind: best.def.kind, record: best.row };
  }

  // No explicit name — infer from scope when the question names a kind.
  for (const def of LOOKABLE) {
    const words = [
      ...(def.words.en ?? []),
      ...(def.words.hi ?? []),
      ...(def.words.de ?? []),
      ...(def.words.fr ?? []),
    ];
    if (!words.some((w) => q.includes(w))) continue;

    const inferredId = ctx.session.scope[`${def.kind}Id`];
    if (!inferredId) {
      // "my company" with no company-level assignment: take the only one
      // visible, if unambiguous.
      const rows = lookableRows(ctx, def);
      if (rows.length === 1) return { kind: def.kind, record: rows[0] };
      continue;
    }
    const row = lookableRows(ctx, def).find((r) => r.id === inferredId);
    if (row) return { kind: def.kind, record: row };
  }

  return null;
}

/**
 * The person who owns/heads an entity.
 *
 * Companies have no `headId`; their natural owner is the Company Admin user
 * assigned to that company. Everything else carries an explicit owner/head id.
 * The user is looked up in the full user list (names are not scope-secret once
 * you can already see the entity they head).
 */
function resolveOwner(ctx, kind, record) {
  const users = ctx.all("users");

  if (kind === "company") {
    const admin = users.find(
      (u) => u.companyId === record.id && u.roleId === "role-company-admin",
    );
    return admin ?? null;
  }

  const def = LOOKABLE.find((d) => d.kind === kind);
  const id = def?.headKey ? record[def.headKey] : null;
  return id ? (users.find((u) => u.id === id) ?? null) : null;
}

function entityName(record) {
  return record.title ?? record.name ?? record.code ?? "—";
}

/** A result card pointing at the entity's own screen, when reachable. */
function entityCard(kind, record) {
  const view = {
    company: "companies",
    location: "locations",
    department: "departments",
    segment: "businessSegments",
    vertical: "businessVerticals",
    risk: "risks",
    treatment: "treatments",
    kri: "kris",
  }[kind];

  return {
    title: entityName(record),
    meta: record.code ?? kind,
    tone: "neutral",
    view,
  };
}

/** The role word for an entity kind ("owner", "head"), per language. */
function ROLE_WORD(lang, kind) {
  const key =
    kind === "company"
      ? "roleOwner"
      : kind === "risk" || kind === "treatment" || kind === "kri"
        ? "roleOwner"
        : "roleHead";
  return t(lang, key);
}

/** Lookup follow-up chips — concrete, answerable examples from scope. */
function lookupSuggestions(ctx) {
  const out = [];
  if (ctx.can("HIER_VIEW")) {
    const company = ctx.session.scope.company;
    if (company) out.push(t(ctx.lang, "sWhoOwns", { name: company.name }));
    const dept = ctx.session.scope.department;
    if (dept) out.push(t(ctx.lang, "sWhoHeads", { name: dept.name }));
  }
  out.push(t(ctx.lang, "sMyRisks"));
  out.push(t(ctx.lang, "sAccess"));
  return out.filter(Boolean).slice(0, 3);
}

/* --------------------------------------------- role (people-by-role) lookup */

/**
 * The system roles a "who is the …" question can name, with the phrases that
 * identify each across the four languages. Order is specific-first so
 * "company admin" wins over the bare word "admin", and "super admin" /
 * "group admin" beat it in turn. "admin" / "administrator" alone falls back to
 * the top administrative role the asker is likely to mean.
 */
const ROLES_FOR_LOOKUP = [
  {
    roleId: "role-super-admin",
    label: "Super Admin",
    phrases: [
      "super admin",
      "system admin",
      "systemadmin",
      "platform admin",
      "सुपर एडमिन",
      "सिस्टम एडमिन",
      "super-administrateur",
      "administrateur système",
      "systemadministrator",
    ],
  },
  {
    roleId: "role-group-admin",
    label: "Group Admin",
    phrases: [
      "group admin",
      "group administrator",
      "समूह एडमिन",
      "gruppenadministrator",
      "administrateur de groupe",
    ],
  },
  {
    roleId: "role-company-admin",
    label: "Company Admin",
    phrases: [
      "company admin",
      "company administrator",
      "कंपनी एडमिन",
      "firmenadministrator",
      "administrateur d'entreprise",
    ],
  },
  {
    roleId: "role-risk-manager",
    label: "Risk Manager",
    phrases: [
      "risk manager",
      "जोखिम प्रबंधक",
      "risikomanager",
      "gestionnaire de risques",
    ],
  },
  {
    roleId: "role-executive-cro",
    label: "Executive / CRO",
    phrases: [
      "cro",
      "chief risk officer",
      "executive",
      "मुख्य जोखिम अधिकारी",
      "risikovorstand",
      "directeur des risques",
    ],
  },
  {
    roleId: "role-auditor",
    label: "Auditor",
    phrases: ["auditor", "audit", "लेखा परीक्षक", "prüfer", "auditeur"],
  },
  {
    roleId: "role-location-head",
    label: "Location Head",
    phrases: [
      "location head",
      "site head",
      "स्थान प्रमुख",
      "standortleiter",
      "chef de site",
    ],
  },
  {
    roleId: "role-dept-head",
    label: "Department Head",
    phrases: [
      "department head",
      "dept head",
      "विभाग प्रमुख",
      "abteilungsleiter",
      "chef de département",
    ],
  },
  // Bare words last, so a more specific role above always wins.
  {
    roleId: "role-super-admin",
    label: "Super Admin",
    phrases: ["administrator", "admin", "एडमिन", "प्रशासक", "administrateur"],
  },
];

/** The role a question is asking about, longest matching phrase first. */
function findRole(q) {
  let best = null;
  for (const def of ROLES_FOR_LOOKUP) {
    for (const phrase of def.phrases) {
      if (q.includes(phrase) && (!best || phrase.length > best.len)) {
        best = { def, len: phrase.length };
      }
    }
  }
  return best ? best.def : null;
}

/**
 * Answer "who is the <role>" by listing the users holding that role that the
 * session is allowed to see.
 *
 * Visibility is the users module's own scope: a Company Admin sees their
 * company's users, a department user sees their department's — so this can
 * never name a person the asker couldn't already find on the Users screen.
 * The one deliberate exception is the Super Admin / Group Admin, who sit above
 * every company; those are only named to a session that can see the whole
 * group (ACCESS_VIEW at group scope or above), otherwise we say we can't share
 * it rather than leak a platform-level identity downward.
 */
function answerRole(ctx, roleDef) {
  const canSeeUsers = ctx.can("ACCESS_VIEW");
  const groupWide =
    ctx.session.scope?.type === "ALL" || ctx.session.scope?.type === "GROUP";
  const isPlatformRole =
    roleDef.roleId === "role-super-admin" ||
    roleDef.roleId === "role-group-admin";

  // A scoped user asking after a platform-level identity gets a polite no.
  if (isPlatformRole && !(canSeeUsers && groupWide)) {
    return {
      answer: t(ctx.lang, "roleOutOfScope", { role: roleDef.label }),
      suggestions: lookupSuggestions(ctx),
    };
  }

  const pool = canSeeUsers ? ctx.rows("users") : [];
  const holders = pool.filter((u) => u.roleId === roleDef.roleId);

  if (holders.length === 0) {
    return {
      answer: t(ctx.lang, "roleNobody", { role: roleDef.label }),
      suggestions: lookupSuggestions(ctx),
    };
  }

  const names = listWords(
    ctx.lang,
    holders.map((u) => u.name),
  );
  return {
    answer: t(ctx.lang, "roleHolders", {
      role: roleDef.label,
      n: holders.length,
      names,
    }),
    items: holders.slice(0, 6).map((u) => ({
      title: u.name,
      meta: [u.title, u.email].filter(Boolean).join(" · "),
      tone: "info",
      view: "users",
    })),
    navigateTo: "users",
    suggestions: lookupSuggestions(ctx),
  };
}

/** Screens the "where is X" intent can jump to; label comes from the phrasebook. */
const DESTINATIONS = [
  {
    keys: [
      "risk register",
      "risks",
      "register",
      "जोखिम",
      "risiko",
      "risiken",
      "risque",
    ],
    view: "risks",
    labelKey: "navRisks",
    permission: "RISKID_VIEW",
  },
  {
    keys: ["approval", "inbox", "queue", "अनुमोदन", "freigabe", "approbation"],
    view: "approvals",
    labelKey: "navApprovals",
    permission: "WORKFLOW_VIEW",
  },
  {
    keys: ["kri", "indicator", "संकेतक", "indikator", "indicateur"],
    view: "kris",
    labelKey: "navKris",
    permission: "KRI_VIEW",
  },
  {
    keys: ["treatment", "plan", "उपचार", "maßnahme", "traitement"],
    view: "treatments",
    labelKey: "navTreatments",
    permission: "TREAT_VIEW",
  },
  {
    keys: ["dashboard", "home", "डैशबोर्ड", "tableau"],
    view: "dashboard",
    labelKey: "navDashboard",
    permission: "DASH_VIEW",
  },
  {
    keys: ["report", "export", "रिपोर्ट", "bericht", "rapport"],
    view: "reports",
    labelKey: "navReports",
    permission: "REPORT_VIEW",
  },
  {
    keys: ["maturity", "परिपक्वता", "reifegrad", "maturité"],
    view: "maturityAssessments",
    labelKey: "navMaturity",
    permission: "MATURITY_VIEW",
  },
  {
    keys: [
      "hierarchy",
      "access",
      "scope",
      "पदानुक्रम",
      "hierarchie",
      "hiérarchie",
    ],
    view: "access-hierarchy",
    labelKey: "navAccess",
  },
];

/* ------------------------------------------------------------------ public */

/**
 * Resolve a question against the data surface, in the session's language.
 * Always returns a reply — the fallback hands back help rather than erroring,
 * so the chat never dead-ends.
 */
export function resolve(question, ctx) {
  const lang = ctx.lang ?? "en";
  const bound = { ...ctx, lang };
  const q = String(question ?? "")
    .trim()
    .toLowerCase();

  if (!q) return { intent: "help", ...HANDLERS.help(bound) };

  // Factual "who/which person" questions win early: if the sentence names a
  // role ("the risk manager", "system admin") or a specific entity, answer it
  // as a lookup even though a word like "risk" would otherwise route to the
  // risk register. "who am i" is excluded — that stays a permissions question.
  if (!matches("my-access", q) && (findRole(q) || findEntity(bound, q))) {
    return { intent: "lookup", ...HANDLERS.lookup(bound, q) };
  }

  for (const id of INTENT_ORDER) {
    if (matches(id, q)) return { intent: id, ...HANDLERS[id](bound, q) };
  }

  return {
    intent: "fallback",
    answer: t(lang, "fallback"),
    suggestions: starterSuggestions(bound),
  };
}

/* ----------------------------------------------------------------- helpers */

function firstName(ctx) {
  return (
    (ctx.session.user.name || "").split(" ")[0] || ctx.session.user.name || ""
  );
}

/** English pluraliser; the other languages fold the plural into the template. */
function plural(lang, n) {
  return lang === "en" && n !== 1 ? "s" : lang === "de" && n !== 1 ? "s" : "";
}

function listWords(lang, words) {
  if (words.length <= 1) return words.join("");
  const sep = { en: "and", hi: "और", de: "und", fr: "et" }[lang] ?? "and";
  return `${words.slice(0, -1).join(", ")} ${sep} ${words.at(-1)}`;
}

function denied(ctx, reason) {
  return {
    answer: t(ctx.lang, "denied", { reason }),
    suggestions: starterSuggestions(ctx),
  };
}

/**
 * Opening chips, filtered to what the session can do, each a localized
 * question string. The chip text IS a question the matcher understands, so
 * tapping a chip asks it.
 */
function starterSuggestions(ctx) {
  return [
    ctx.can("RISKID_VIEW") && t(ctx.lang, "sMyRisks"),
    ctx.can("RISKID_VIEW") && t(ctx.lang, "sHighRisks"),
    ctx.can("WORKFLOW_VIEW") && t(ctx.lang, "sApprovals"),
    ctx.can("KRI_VIEW") && t(ctx.lang, "sKris"),
    ctx.can("TREAT_VIEW") && t(ctx.lang, "sTreatments"),
    t(ctx.lang, "sAccess"),
  ]
    .filter(Boolean)
    .slice(0, 4);
}

/** Follow-up chips, related to the last intent, scope-filtered, no repeats. */
function nextSuggestions(current, ctx) {
  return [
    current !== "my-risks" && ctx.can("RISKID_VIEW") && t(ctx.lang, "sMyRisks"),
    current !== "high-risks" &&
      ctx.can("RISKID_VIEW") &&
      t(ctx.lang, "sHighRisks"),
    current !== "my-approvals" &&
      ctx.can("WORKFLOW_VIEW") &&
      t(ctx.lang, "sApprovals"),
    current !== "kri-status" && ctx.can("KRI_VIEW") && t(ctx.lang, "sKris"),
    current !== "treatments" &&
      ctx.can("TREAT_VIEW") &&
      t(ctx.lang, "sTreatments"),
    current !== "overdue" && t(ctx.lang, "sOverdue"),
    current !== "my-access" && t(ctx.lang, "sAccess"),
  ]
    .filter(Boolean)
    .slice(0, 3);
}
