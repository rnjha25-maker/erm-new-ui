/**
 * Assistant phrasebook — the one place the assistant's own words live, in each
 * supported language.
 *
 * Scope note: this translates what the *assistant says* — greetings, labels,
 * suggestion chips, and the sentence around an answer. It deliberately does
 * NOT translate the data (risk titles, people's names, statuses): those are
 * real records entered by users, and machine-paraphrasing them would be wrong.
 * So a French user sees a French sentence wrapping an English risk title,
 * which is the honest result for a demo with no translation backend.
 *
 * The four languages match BRD §4.5 (English, Hindi, German, French). Each
 * carries a BCP-47 `speech` code used to set SpeechRecognition.lang and the
 * read-aloud voice.
 *
 * Strings may contain `{var}` placeholders filled by `t(lang, key, vars)`.
 * Any key missing from a non-English language falls back to English, so a gap
 * degrades to a readable string rather than showing a raw key.
 */

export const LANGS = [
  { code: "en", label: "English", native: "English", speech: "en-US" },
  { code: "hi", label: "Hindi", native: "हिन्दी", speech: "hi-IN" },
  { code: "de", label: "German", native: "Deutsch", speech: "de-DE" },
  { code: "fr", label: "French", native: "Français", speech: "fr-FR" },
];

export const LANG_CODES = LANGS.map((l) => l.code);

/** BCP-47 code for a language, for the speech APIs. */
export function speechCode(lang) {
  return (LANGS.find((l) => l.code === lang) ?? LANGS[0]).speech;
}

/** Map a §4.5 profile language label ("Hindi") to a code ("hi"). */
export function codeForLabel(label) {
  return LANGS.find((l) => l.label === label)?.code ?? "en";
}

/* ------------------------------------------------------------- dictionary */

const STRINGS = {
  en: {
    title: "ERM assistant",
    scopedTo: "Answers scoped to {scope}",
    placeholder: "Ask about your risks, approvals, KRIs…",
    thinking: "Thinking…",
    listening: "Listening…",
    send: "Send",
    micOn: "Stop listening",
    micOff: "Ask by voice",
    speakOn: "Turn off read aloud",
    speakOff: "Read answers aloud",
    reset: "Reset conversation",
    close: "Close",
    language: "Language",
    takeMeThere: "Take me there →",

    // Greeting + fixed replies
    greeting:
      "Hi {name}. Ask me about your risks, approvals, indicators or treatment plans — I only show what your role can see. Try one of these:",
    denied: "{reason} It's outside what your role can see.",
    fallback:
      "I'm not sure about that one. I can help with your risks, approvals, indicators, treatment plans and where things live. Try:",

    // Answer templates
    riskNoneScope: "There are no risks in your scope yet.",
    risksOwned: "{n} risk{s} you own:",
    risksScope: "{n} risk{s} in your scope:",
    highNone: "No high or critical risks in your scope — good news.",
    highSome: "{n} high or critical risk{s} in your scope, worst first:",
    apprNone: "Nothing is waiting on your decision right now.",
    apprSome: "You have {n} item{s} awaiting your approval{overdue}.",
    apprOverdue: ", {n} already past SLA",
    apprNoAccess: "You don't have access to the approval workflow.",
    kriNone: "There are no indicators in your scope.",
    kriAllGreen: "All {n} of your indicators are green.",
    kriBreaches: "{n} of your {total} indicators {verb} outside the green band:",
    kriNoAccess: "You don't have access to KRIs.",
    treatNone: "There are no treatment plans in your scope.",
    treatSummary:
      "Of the {n} treatment plan{s} {label}, {done} complete, {overdue} overdue.",
    treatOwn: "you own",
    treatScope: "in your scope",
    treatNoAccess: "You don't have access to treatment plans.",
    overdueNone: "Nothing is overdue in your scope.",
    overdueSome: "{n} overdue item{s} in your scope:",
    maturityNone: "No maturity assessments in your scope.",
    maturity:
      'Your latest assessment, "{name}", scores {score} of 5 — {level}. Target is {target} of 5.',
    maturityNoAccess: "You don't have access to maturity assessments.",
    access:
      "You're signed in as {name}, a {role}. Your scope is {scope} — {boundary}. {abilities}",
    accessCan: "You can {list}.",
    accessView: "Your role is view-only within that scope.",
    navNotFound:
      "I can take you to any screen your role can reach. Which one — risks, approvals, indicators, the dashboard, reports?",
    navGo: "Opening {label}.",
    summary: "In your scope ({scope}): {list}.",
    summaryThin: "Your role has a focused view; try asking what you can do.",

    // Suggestion chips
    riskNoAccess: "You don't have access to the risk register.",
    navRisks: "the risk register",
    navApprovals: "the approval inbox",
    navKris: "the indicators",
    navTreatments: "treatment plans",
    navDashboard: "the dashboard",
    navReports: "reports & export",
    navMaturity: "maturity assessments",
    navAccess: "the access hierarchy",
    roleOwner: "owner",
    roleHead: "head",
    lookupOwner: "The {role} of {name} is {person}.",
    lookupNoOwner: "{name} has no {role} assigned yet.",
    lookupNotFound: "I couldn't find that in what your role can see. I can tell you who owns a company or heads a location, department, segment or vertical — or who owns a risk, treatment plan or indicator. Try naming one:",
    roleHolders: "The {role} is {names}.",
    roleNobody: "No one is assigned the {role} role in what you can see.",
    roleOutOfScope: "The {role} is a platform-level role I can't name from your scope. Your administrator can tell you.",
    sWhoOwns: "Who owns {name}?",
    sWhoHeads: "Who heads {name}?",
    sMyRisks: "What risks do I own?",
    sHighRisks: "Show my high and critical risks",
    sApprovals: "What's waiting for my approval?",
    sKris: "Which indicators are red?",
    sTreatments: "How are my treatment plans going?",
    sOverdue: "What's overdue?",
    sAccess: "What can I do here?",
  },

  hi: {
    title: "ईआरएम सहायक",
    scopedTo: "{scope} के अनुसार उत्तर",
    placeholder: "अपने जोखिम, अनुमोदन या KRI के बारे में पूछें…",
    thinking: "सोच रहा हूँ…",
    listening: "सुन रहा हूँ…",
    send: "भेजें",
    micOn: "सुनना बंद करें",
    micOff: "बोलकर पूछें",
    speakOn: "पढ़कर सुनाना बंद करें",
    speakOff: "उत्तर पढ़कर सुनाएँ",
    reset: "बातचीत रीसेट करें",
    close: "बंद करें",
    language: "भाषा",
    takeMeThere: "वहाँ ले चलें →",

    greeting:
      "नमस्ते {name}। अपने जोखिम, अनुमोदन, संकेतक या उपचार योजनाओं के बारे में पूछें — मैं केवल वही दिखाता हूँ जो आपकी भूमिका देख सकती है। इनमें से कोई आज़माएँ:",
    denied: "{reason} यह आपकी भूमिका की पहुँच से बाहर है।",
    fallback:
      "यह मुझे ठीक से समझ नहीं आया। मैं आपके जोखिम, अनुमोदन, संकेतक, उपचार योजनाओं और स्क्रीन खोजने में मदद कर सकता हूँ। आज़माएँ:",

    riskNoneScope: "आपके क्षेत्र में अभी कोई जोखिम नहीं है।",
    risksOwned: "आपके स्वामित्व वाले {n} जोखिम:",
    risksScope: "आपके क्षेत्र में {n} जोखिम:",
    highNone: "आपके क्षेत्र में कोई उच्च या गंभीर जोखिम नहीं — अच्छी खबर।",
    highSome: "आपके क्षेत्र में {n} उच्च या गंभीर जोखिम, सबसे गंभीर पहले:",
    apprNone: "अभी आपके निर्णय की प्रतीक्षा में कुछ नहीं है।",
    apprSome: "आपके अनुमोदन की प्रतीक्षा में {n} आइटम हैं{overdue}।",
    apprOverdue: ", {n} पहले ही SLA से आगे",
    apprNoAccess: "आपके पास अनुमोदन वर्कफ़्लो की पहुँच नहीं है।",
    kriNone: "आपके क्षेत्र में कोई संकेतक नहीं है।",
    kriAllGreen: "आपके सभी {n} संकेतक हरे हैं।",
    kriBreaches: "आपके {total} में से {n} संकेतक हरे दायरे से बाहर हैं:",
    kriNoAccess: "आपके पास KRI की पहुँच नहीं है।",
    treatNone: "आपके क्षेत्र में कोई उपचार योजना नहीं है।",
    treatSummary:
      "{label} {n} उपचार योजनाओं में से, {done} पूर्ण, {overdue} विलंबित।",
    treatOwn: "आपके स्वामित्व की",
    treatScope: "आपके क्षेत्र की",
    treatNoAccess: "आपके पास उपचार योजनाओं की पहुँच नहीं है।",
    overdueNone: "आपके क्षेत्र में कुछ भी विलंबित नहीं है।",
    overdueSome: "आपके क्षेत्र में {n} विलंबित आइटम:",
    maturityNone: "आपके क्षेत्र में कोई परिपक्वता मूल्यांकन नहीं है।",
    maturity:
      'आपका नवीनतम मूल्यांकन, "{name}", 5 में से {score} — {level}। लक्ष्य 5 में से {target} है।',
    maturityNoAccess: "आपके पास परिपक्वता मूल्यांकन की पहुँच नहीं है।",
    access:
      "आप {name} के रूप में साइन इन हैं, एक {role}। आपका क्षेत्र {scope} है — {boundary}। {abilities}",
    accessCan: "आप {list} कर सकते हैं।",
    accessView: "आपकी भूमिका उस क्षेत्र में केवल देखने की है।",
    navNotFound:
      "मैं आपको किसी भी स्क्रीन पर ले जा सकता हूँ जिसे आपकी भूमिका देख सकती है। कौन सी — जोखिम, अनुमोदन, संकेतक, डैशबोर्ड, रिपोर्ट?",
    navGo: "{label} खोल रहा हूँ।",
    summary: "आपके क्षेत्र ({scope}) में: {list}।",
    summaryThin: "आपकी भूमिका का दृश्य सीमित है; पूछें कि आप क्या कर सकते हैं।",

    riskNoAccess: "आपके पास जोखिम रजिस्टर की पहुँच नहीं है।",
    navRisks: "जोखिम रजिस्टर",
    navApprovals: "अनुमोदन इनबॉक्स",
    navKris: "संकेतक",
    navTreatments: "उपचार योजनाएँ",
    navDashboard: "डैशबोर्ड",
    navReports: "रिपोर्ट और निर्यात",
    navMaturity: "परिपक्वता मूल्यांकन",
    navAccess: "एक्सेस पदानुक्रम",
    roleOwner: "मालिक",
    roleHead: "प्रमुख",
    lookupOwner: "{name} के {role} {person} हैं।",
    lookupNoOwner: "{name} के लिए अभी कोई {role} नियुक्त नहीं है।",
    lookupNotFound: "यह आपकी भूमिका की दृश्यता में नहीं मिला। मैं बता सकता हूँ कि किसी कंपनी का मालिक कौन है या किसी स्थान, विभाग, खंड या वर्टिकल का प्रमुख कौन है — या किसी जोखिम, उपचार योजना या संकेतक का स्वामी कौन है। किसी एक का नाम लें:",
    roleHolders: "{role} {names} हैं।",
    roleNobody: "आपकी दृश्यता में किसी को {role} भूमिका नहीं दी गई है।",
    roleOutOfScope: "{role} एक प्लेटफ़ॉर्म-स्तरीय भूमिका है जिसे मैं आपके क्षेत्र से नहीं बता सकता। आपका प्रशासक बता सकता है।",
    sWhoOwns: "{name} का मालिक कौन है?",
    sWhoHeads: "{name} का प्रमुख कौन है?",
    sMyRisks: "मेरे कौन से जोखिम हैं?",
    sHighRisks: "मेरे उच्च और गंभीर जोखिम दिखाएँ",
    sApprovals: "मेरे अनुमोदन की प्रतीक्षा में क्या है?",
    sKris: "कौन से संकेतक लाल हैं?",
    sTreatments: "मेरी उपचार योजनाएँ कैसी चल रही हैं?",
    sOverdue: "क्या विलंबित है?",
    sAccess: "मैं यहाँ क्या कर सकता हूँ?",
  },

  de: {
    title: "ERM-Assistent",
    scopedTo: "Antworten im Bereich {scope}",
    placeholder: "Fragen Sie nach Ihren Risiken, Freigaben, KRIs…",
    thinking: "Denke nach…",
    listening: "Höre zu…",
    send: "Senden",
    micOn: "Zuhören beenden",
    micOff: "Per Sprache fragen",
    speakOn: "Vorlesen ausschalten",
    speakOff: "Antworten vorlesen",
    reset: "Unterhaltung zurücksetzen",
    close: "Schließen",
    language: "Sprache",
    takeMeThere: "Dorthin wechseln →",

    greeting:
      "Hallo {name}. Fragen Sie nach Ihren Risiken, Freigaben, Indikatoren oder Maßnahmenplänen — ich zeige nur, was Ihre Rolle sehen darf. Versuchen Sie eines davon:",
    denied: "{reason} Das liegt außerhalb dessen, was Ihre Rolle sehen kann.",
    fallback:
      "Das habe ich nicht ganz verstanden. Ich helfe bei Risiken, Freigaben, Indikatoren, Maßnahmenplänen und der Navigation. Versuchen Sie:",

    riskNoneScope: "In Ihrem Bereich gibt es noch keine Risiken.",
    risksOwned: "{n} Risiko{s}, die Sie besitzen:",
    risksScope: "{n} Risiko{s} in Ihrem Bereich:",
    highNone: "Keine hohen oder kritischen Risiken in Ihrem Bereich — gute Nachrichten.",
    highSome: "{n} hohe oder kritische Risiko{s} in Ihrem Bereich, schlimmste zuerst:",
    apprNone: "Derzeit wartet nichts auf Ihre Entscheidung.",
    apprSome: "Sie haben {n} Element{s} zur Freigabe{overdue}.",
    apprOverdue: ", {n} bereits über der Frist",
    apprNoAccess: "Sie haben keinen Zugriff auf den Freigabe-Workflow.",
    kriNone: "In Ihrem Bereich gibt es keine Indikatoren.",
    kriAllGreen: "Alle {n} Ihrer Indikatoren sind grün.",
    kriBreaches: "{n} von {total} Indikatoren liegen außerhalb des grünen Bereichs:",
    kriNoAccess: "Sie haben keinen Zugriff auf KRIs.",
    treatNone: "In Ihrem Bereich gibt es keine Maßnahmenpläne.",
    treatSummary:
      "Von den {n} Maßnahmenplänen {label} sind {done} abgeschlossen, {overdue} überfällig.",
    treatOwn: "die Sie besitzen",
    treatScope: "in Ihrem Bereich",
    treatNoAccess: "Sie haben keinen Zugriff auf Maßnahmenpläne.",
    overdueNone: "In Ihrem Bereich ist nichts überfällig.",
    overdueSome: "{n} überfällige Element{s} in Ihrem Bereich:",
    maturityNone: "Keine Reifegradbewertungen in Ihrem Bereich.",
    maturity:
      'Ihre neueste Bewertung "{name}" erreicht {score} von 5 — {level}. Ziel ist {target} von 5.',
    maturityNoAccess: "Sie haben keinen Zugriff auf Reifegradbewertungen.",
    access:
      "Sie sind als {name} angemeldet, ein {role}. Ihr Bereich ist {scope} — {boundary}. {abilities}",
    accessCan: "Sie können {list}.",
    accessView: "Ihre Rolle ist in diesem Bereich nur lesend.",
    navNotFound:
      "Ich bringe Sie zu jedem Bildschirm, den Ihre Rolle erreichen kann. Welcher — Risiken, Freigaben, Indikatoren, Dashboard, Berichte?",
    navGo: "Öffne {label}.",
    summary: "In Ihrem Bereich ({scope}): {list}.",
    summaryThin: "Ihre Rolle hat eine fokussierte Ansicht; fragen Sie, was Sie tun können.",

    riskNoAccess: "Sie haben keinen Zugriff auf das Risikoregister.",
    navRisks: "das Risikoregister",
    navApprovals: "den Freigabe-Eingang",
    navKris: "die Indikatoren",
    navTreatments: "Maßnahmenpläne",
    navDashboard: "das Dashboard",
    navReports: "Berichte & Export",
    navMaturity: "Reifegradbewertungen",
    navAccess: "die Zugriffshierarchie",
    roleOwner: "Eigentümer",
    roleHead: "Leiter",
    lookupOwner: "Der {role} von {name} ist {person}.",
    lookupNoOwner: "{name} hat noch keinen {role} zugewiesen.",
    lookupNotFound: "Das konnte ich in Ihrem Sichtbereich nicht finden. Ich kann sagen, wem eine Firma gehört oder wer einen Standort, eine Abteilung, ein Segment oder eine Vertikale leitet — oder wem ein Risiko, Maßnahmenplan oder Indikator gehört. Nennen Sie eines:",
    roleHolders: "Der {role} ist {names}.",
    roleNobody: "In Ihrem Sichtbereich ist niemandem die Rolle {role} zugewiesen.",
    roleOutOfScope: "Der {role} ist eine plattformweite Rolle, die ich aus Ihrem Bereich nicht nennen kann. Ihr Administrator kann es Ihnen sagen.",
    sWhoOwns: "Wem gehört {name}?",
    sWhoHeads: "Wer leitet {name}?",
    sMyRisks: "Welche Risiken besitze ich?",
    sHighRisks: "Zeige meine hohen und kritischen Risiken",
    sApprovals: "Was wartet auf meine Freigabe?",
    sKris: "Welche Indikatoren sind rot?",
    sTreatments: "Wie laufen meine Maßnahmenpläne?",
    sOverdue: "Was ist überfällig?",
    sAccess: "Was kann ich hier tun?",
  },

  fr: {
    title: "Assistant ERM",
    scopedTo: "Réponses limitées à {scope}",
    placeholder: "Posez une question sur vos risques, approbations, KRI…",
    thinking: "Réflexion…",
    listening: "À l'écoute…",
    send: "Envoyer",
    micOn: "Arrêter l'écoute",
    micOff: "Demander à la voix",
    speakOn: "Désactiver la lecture",
    speakOff: "Lire les réponses à voix haute",
    reset: "Réinitialiser la conversation",
    close: "Fermer",
    language: "Langue",
    takeMeThere: "M'y emmener →",

    greeting:
      "Bonjour {name}. Posez une question sur vos risques, approbations, indicateurs ou plans de traitement — je ne montre que ce que votre rôle peut voir. Essayez l'un de ceux-ci :",
    denied: "{reason} C'est en dehors de ce que votre rôle peut voir.",
    fallback:
      "Je ne suis pas sûr de comprendre. Je peux aider avec vos risques, approbations, indicateurs, plans de traitement et la navigation. Essayez :",

    riskNoneScope: "Il n'y a encore aucun risque dans votre périmètre.",
    risksOwned: "{n} risque{s} que vous détenez :",
    risksScope: "{n} risque{s} dans votre périmètre :",
    highNone: "Aucun risque élevé ou critique dans votre périmètre — bonne nouvelle.",
    highSome: "{n} risque{s} élevé ou critique dans votre périmètre, le pire d'abord :",
    apprNone: "Rien n'attend votre décision pour le moment.",
    apprSome: "Vous avez {n} élément{s} en attente d'approbation{overdue}.",
    apprOverdue: ", {n} déjà hors délai",
    apprNoAccess: "Vous n'avez pas accès au flux d'approbation.",
    kriNone: "Il n'y a aucun indicateur dans votre périmètre.",
    kriAllGreen: "Vos {n} indicateurs sont tous verts.",
    kriBreaches: "{n} de vos {total} indicateurs sont hors de la zone verte :",
    kriNoAccess: "Vous n'avez pas accès aux KRI.",
    treatNone: "Il n'y a aucun plan de traitement dans votre périmètre.",
    treatSummary:
      "Sur les {n} plans de traitement {label}, {done} terminé, {overdue} en retard.",
    treatOwn: "que vous détenez",
    treatScope: "dans votre périmètre",
    treatNoAccess: "Vous n'avez pas accès aux plans de traitement.",
    overdueNone: "Rien n'est en retard dans votre périmètre.",
    overdueSome: "{n} élément{s} en retard dans votre périmètre :",
    maturityNone: "Aucune évaluation de maturité dans votre périmètre.",
    maturity:
      'Votre dernière évaluation, « {name} », obtient {score} sur 5 — {level}. L\'objectif est {target} sur 5.',
    maturityNoAccess: "Vous n'avez pas accès aux évaluations de maturité.",
    access:
      "Vous êtes connecté en tant que {name}, un {role}. Votre périmètre est {scope} — {boundary}. {abilities}",
    accessCan: "Vous pouvez {list}.",
    accessView: "Votre rôle est en lecture seule dans ce périmètre.",
    navNotFound:
      "Je peux vous emmener vers n'importe quel écran accessible à votre rôle. Lequel — risques, approbations, indicateurs, tableau de bord, rapports ?",
    navGo: "Ouverture de {label}.",
    summary: "Dans votre périmètre ({scope}) : {list}.",
    summaryThin: "Votre rôle a une vue ciblée ; demandez ce que vous pouvez faire.",

    riskNoAccess: "Vous n'avez pas accès au registre des risques.",
    navRisks: "le registre des risques",
    navApprovals: "la boîte d'approbation",
    navKris: "les indicateurs",
    navTreatments: "les plans de traitement",
    navDashboard: "le tableau de bord",
    navReports: "rapports et export",
    navMaturity: "les évaluations de maturité",
    navAccess: "la hiérarchie d'accès",
    roleOwner: "propriétaire",
    roleHead: "responsable",
    lookupOwner: "Le {role} de {name} est {person}.",
    lookupNoOwner: "{name} n'a pas encore de {role} attribué.",
    lookupNotFound: "Je n'ai pas trouvé cela dans ce que votre rôle peut voir. Je peux dire à qui appartient une entreprise ou qui dirige un site, un département, un segment ou une verticale — ou à qui appartient un risque, un plan de traitement ou un indicateur. Nommez-en un :",
    roleHolders: "Le {role} est {names}.",
    roleNobody: "Personne n'a le rôle {role} dans ce que vous pouvez voir.",
    roleOutOfScope: "Le {role} est un rôle au niveau de la plateforme que je ne peux pas nommer depuis votre périmètre. Votre administrateur peut vous le dire.",
    sWhoOwns: "À qui appartient {name} ?",
    sWhoHeads: "Qui dirige {name} ?",
    sMyRisks: "Quels risques je détiens ?",
    sHighRisks: "Montre mes risques élevés et critiques",
    sApprovals: "Qu'est-ce qui attend mon approbation ?",
    sKris: "Quels indicateurs sont rouges ?",
    sTreatments: "Comment avancent mes plans de traitement ?",
    sOverdue: "Qu'est-ce qui est en retard ?",
    sAccess: "Que puis-je faire ici ?",
  },
};

/* -------------------------------------------------------------- interpolate */

/**
 * Look up `key` in `lang`, fall back to English, then interpolate `{var}`
 * placeholders. An unknown key returns the key itself so a gap is visible in
 * testing rather than silently blank.
 */
export function t(lang, key, vars = {}) {
  const table = STRINGS[lang] ?? STRINGS.en;
  const template = table[key] ?? STRINGS.en[key] ?? key;

  return template.replace(/\{(\w+)\}/g, (_, name) =>
    name in vars ? String(vars[name]) : "",
  );
}

/** Every suggestion-chip string for a language, keyed by chip id. */
export function chip(lang, id) {
  return t(lang, id);
}

export const STRING_KEYS = Object.keys(STRINGS.en);
