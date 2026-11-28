/* ============================================================================
   Lexicons backing the content detectors.

   CEFR approximation: a word is "hard" for a persona below C1 when it is not
   in the A1-B1 core list below and is longer than 6 characters. Crude, but
   deterministic, inspectable and defensible — which is the whole point.
   ========================================================================== */

/** Domain / business jargon that reliably confuses non-expert users. */
export const JARGON_TERMS = [
  "remit", "remittance", "disbursement", "tokenize", "tokenization",
  "provision", "provisioned", "reconcile", "reconciliation", "idempotent",
  "sku", "epa", "cvv", "cvc", "psd2", "3ds", "otp", "kyc",
  "authorisation", "authorization", "pre-authorisation", "preauth",
  "settlement", "chargeback", "fulfilment", "fulfillment", "logistics",
  "surcharge", "levy", "tariff", "accrue", "accrued",
  "credential", "credentials", "validate", "validation", "verification",
  "submit", "terminate", "deprecate", "configure", "parameters",
];

/** CTA labels that do not say what will happen. */
export const VAGUE_CTA_LABELS = [
  "continue", "submit", "ok", "next", "go", "proceed", "confirm",
  "done", "finish", "apply", "accept", "click here", "learn more",
  "start", "begin", "send", "save",
];

/** CTA labels that are specific about the outcome — used for fix suggestions. */
export const GOOD_CTA_EXAMPLES: Record<string, string> = {
  continue: "Continue to payment",
  submit: "Create my account",
  confirm: "Place order — £49.00",
  next: "Go to shipping",
  apply: "Apply discount code",
  ok: "Got it, close",
  pay: "Pay £49.00 now",
};

/** Error copy that states a condition but no remediation. */
export const ERROR_CODE_PATTERN = /\b(error|err|code|status)?\s*[:#]?\s*\b[45]\d{2}\b|\binvalid\b|\bfailed\b|\bunexpected\b/i;

/** Verbs that indicate the error tells the user what to do next. */
export const REMEDIATION_VERBS = [
  "enter", "choose", "select", "add", "remove", "check", "try",
  "use", "pick", "type", "include", "must be", "needs to", "should be",
];

/** A1-B1 core English. Anything outside this and longer than 6 chars is "hard". */
export const CEFR_CORE = new Set<string>(
  (
    "a about above across after again against all almost alone along already also always am among an and " +
    "another answer any anyone anything appear are area arm around arrive as ask at away baby back bad bag " +
    "ball bank be beautiful because become bed been before begin behind believe below best better between " +
    "big bill bird birth bit black blue board boat body book born both box boy bread break bring brother " +
    "brown build business busy but buy by call can cap car card care carry case cat catch cause cent centre " +
    "certain chair chance change cheap check child choose church city class clean clear close clothes cold " +
    "colour come common company compare complete computer condition consider contain continue control cook " +
    "copy correct cost could country course cover create cross cup cut dark date daughter day dead deal dear " +
    "decide deep degree depend describe design detail develop die difference different difficult dinner " +
    "direct discuss do doctor dog door down draw dress drink drive drop dry during each ear early earth east " +
    "easy eat education effect egg eight either else email end enough enter equal especially even evening " +
    "ever every example except exist expect experience explain eye face fact fall family far farm fast father " +
    "fear feel few field fight fill film final find fine finger finish fire first fish fit five fix floor fly " +
    "follow food foot for force forget form forward four free fresh friend from front full fun future game " +
    "garden general get girl give glass go gold good govern great green grey ground group grow guess hair " +
    "half hand happen happy hard has hat hate have he head health hear heart heat heavy hello help her here " +
    "high hill him his history hit hold holiday home hope horse hospital hot hotel hour house how however " +
    "human hundred husband i ice idea if important in include increase indeed inside instead interest into " +
    "introduce is island it its job join journey jump just keep key kill kind king kitchen know lady land " +
    "language large last late laugh law lay lead learn leave left leg less let letter level library lie life " +
    "light like line list listen little live local long look lose lot love low lunch machine main make man " +
    "many map mark market marry match matter may maybe me mean meat meet member memory mention message method " +
    "middle might mile milk mind mine minute miss mistake modern moment money month moon more morning most " +
    "mother mountain mouth move much music must my name narrow nation near necessary need neither never new " +
    "news next nice night nine no none nor north nose not note nothing notice now number object of off offer " +
    "office often oil old on once one only open opinion or order other our out outside over own page pain " +
    "paint paper parent park part party pass past pay people perfect perhaps period person phone photo pick " +
    "picture piece place plan plant play please point police poor popular position possible post power " +
    "practise prepare present press pretty price print probably problem produce product programme project " +
    "provide public pull push put quality question quick quiet quite radio rain raise rate rather reach read " +
    "ready real reason receive record red reduce remember remove rent repeat reply report rest result return " +
    "rich ride right ring rise river road rock room round row rule run sad safe sail salt same save say school " +
    "science sea season seat second see seem sell send sense sentence separate serious serve service set " +
    "seven several shall shape share she sheet ship shoe shop short should show shut sick side sign silver " +
    "similar simple since sing single sister sit six size skill skin sky sleep slow small smile snow so social " +
    "soft some son song soon sorry sort sound south space speak special speed spell spend sport spring stage " +
    "stand star start state station stay step still stone stop store story straight strange street strong " +
    "student study stuff subject such sudden sugar summer sun supply support suppose sure surprise sweet " +
    "swim system table take talk tall taste tax teach team tell ten term test than thank that the their them " +
    "then there these they thick thin thing think third this those though thought three through throw thus " +
    "ticket time tiny tired to today together tomorrow tonight too top total touch toward town trade train " +
    "travel tree trip trouble true trust try turn twice two type under understand unit until up upon use " +
    "usual value very view village visit voice wait walk wall want war warm wash watch water way we wear " +
    "weather week weight welcome well west wet what when where whether which while white who whole why wide " +
    "wife will win wind window wine winter wish with within without woman wonder wood word work world worry " +
    "worth would write wrong year yellow yes yesterday yet you young your"
  ).split(/\s+/),
);

const CEFR_RANK: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };

/** Words in `text` likely to be unknown to a reader at `level`. */
export function hardWordsFor(text: string, level: string): string[] {
  if ((CEFR_RANK[level] ?? 6) >= 5) return []; // C1+ readers cope
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []) {
    const w = raw.replace(/['-]+$/, "");
    if (seen.has(w)) continue;
    seen.add(w);
    const isJargon = JARGON_TERMS.includes(w);
    if (isJargon || (w.length > 6 && !CEFR_CORE.has(w))) out.push(w);
  }
  return out;
}

export function jargonIn(text: string): string[] {
  const lower = text.toLowerCase();
  return JARGON_TERMS.filter((t) => new RegExp(`\\b${t}\\b`, "i").test(lower));
}

/** Rough syllable count, for Flesch-Kincaid. */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  const m = w
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    .replace(/^y/, "")
    .match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

/** Flesch-Kincaid grade level. */
export function fleschKincaidGrade(text: string): number {
  const words = text.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
  const sentences = Math.max(1, (text.match(/[.!?]+/g) ?? []).length);
  if (words.length === 0) return 0;
  const syl = words.reduce((s, w) => s + syllables(w), 0);
  const grade = 0.39 * (words.length / sentences) + 11.8 * (syl / words.length) - 15.59;
  return Math.max(0, Math.round(grade * 10) / 10);
}
