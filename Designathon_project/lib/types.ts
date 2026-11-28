/* ============================================================================
   Empath — shared data contract.
   Everything (agent, dashboard, exports) imports from this file.
   ========================================================================== */

export type AppVersion = "v1" | "v2" | "external";
export type Provenance = "deterministic" | "inferred";
export type SeverityBucket = "critical" | "high" | "medium" | "low";
export type FindingCategory = "accessibility" | "friction" | "content" | "flow";
export type RunOutcome = "completed" | "abandoned" | "stuck";
export type TriageStatus = "new" | "accepted" | "rejected";
export type ColorVision = "typical" | "protanopia" | "deuteranopia";
export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

/* ---------------------------------------------------------------- personas */

/** All 0..1 — 1 = unimpaired. Drives the cognitive model penalty terms. */
export interface PersonaAbilities {
  vision: number;
  motor: number;
  cognition: number;
  literacy: number;
  techSavvy: number;
}

export interface PersonaBehavior {
  /** Total patience for the journey, in effort milliseconds. */
  patienceBudgetMs: number;
  /** Working-memory capacity in load units; exceeded => confusion event. */
  cognitiveCapacity: number;
  readingWpm: number;
  /** 0..1 — how much hesitation an unclear step provokes. */
  riskAversion: number;
  /** Multiplies patience spend once frustrated. */
  frustrationMultiplier: number;
  /** Consecutive confusion events tolerated before giving up. */
  giveUpThreshold: number;
}

export interface PersonaPerception {
  fontScale: number;
  blurPx: number;
  contrastMultiplier: number;
  viewport: { width: number; height: number };
  deviceScaleFactor: number;
  isMobile: boolean;
  locale: string;
  cefrLevel: CefrLevel;
  keyboardOnly: boolean;
  screenReader: boolean;
  colorVision: ColorVision;
  /** CSS class applied by the Empathy Lens in the dashboard. */
  lensClass: string;
}

export interface PersonaVoice {
  tone: string;
  quotes: { confused: string; blocked: string; slow: string; success: string };
}

export interface Persona {
  id: string;
  name: string;
  initials: string;
  age: number;
  archetype: string;
  tagline: string;
  accent: string;
  goals: string[];
  abilities: PersonaAbilities;
  behavior: PersonaBehavior;
  perception: PersonaPerception;
  voice: PersonaVoice;
}

/* ---------------------------------------------------------------- journeys */

export interface Journey {
  id: string;
  name: string;
  description: string;
  /** 0..1 — business criticality, feeds severity scoring. */
  criticality: number;
  startPath: string;
  goal: string;
  /** Step count a well-designed version of this flow would need. */
  optimalSteps: number;
  /** Journey is complete when the URL path contains this. */
  successPathContains: string;
  /** Named funnel stages for the abandonment heatmap. */
  stages: { id: string; label: string; pathContains: string }[];
}

/* --------------------------------------------------------------- snapshots */

export interface BBox { x: number; y: number; width: number; height: number }

export interface ElementSnapshot {
  index: number;
  selector: string;
  tag: string;
  role: string;
  accessibleName: string;
  text: string;
  href: string | null;
  region: string;
  bbox: BBox;
  visible: boolean;
  isInteractive: boolean;
  focusable: boolean;
  tabIndex: number;
  disabled: boolean;
  ariaHidden: boolean;
  hasLabel: boolean;
  placeholder: string | null;
  required: boolean;
  requiredMarked: boolean;
  fontSizePx: number;
  isLargeText: boolean;
  fgColor: string;
  bgColor: string;
  contrastRatio: number | null;
  /** Essential content exposed only via title/hover. */
  hoverOnlyText: string | null;
  looksDisabled: boolean;
}

export interface TextStats {
  wordCount: number;
  sentenceCount: number;
  fleschKincaidGrade: number;
  avgWordLength: number;
  hardWords: string[];
  jargonTerms: string[];
}

export interface AxeViolation {
  id: string;
  impact: string;
  help: string;
  helpUrl: string;
  wcagTags: string[];
  nodes: { target: string; html: string }[];
}

export interface PageSnapshot {
  url: string;
  path: string;
  title: string;
  screenshot: string;
  elements: ElementSnapshot[];
  textStats: TextStats;
  interactiveCount: number;
  axeViolations: AxeViolation[];
  /** Element indices in real tab order, captured by actually tabbing. */
  focusOrder: number[];
  focusTrapDetected: boolean;
  invisibleFocusIndices: number[];
  headingOutline: { level: number; text: string }[];
  hasErrorText: boolean;
  hasErrorSummary: boolean;
  errorTexts: string[];
  /** Input element ids targeted by more than one <label for=...>. */
  duplicateLabelTargets: string[];
}

/* ------------------------------------------------------------- cognition */

export interface StepTiming {
  readMs: number;
  decideMs: number;
  actMs: number;
  totalMs: number;
  /** Fitts index of difficulty, in bits. */
  fittsBits: number;
  /** Hick choice entropy, in bits. */
  hickBits: number;
  travelPx: number;
  targetWidthPx: number;
  effectiveWidthPx: number;
}

export interface CognitiveState {
  load: number;
  capacity: number;
  overloadBy: number;
  confused: boolean;
  consecutiveConfusion: number;
  patienceBefore: number;
  patienceAfter: number;
  patiencePct: number;
  loadBreakdown: {
    elements: number;
    textDensity: number;
    readingGrade: number;
    novelTerms: number;
    branches: number;
  };
}

/* ------------------------------------------------------------------ steps */

export type ActionType =
  | "navigate" | "click" | "type" | "press" | "scroll"
  | "tab" | "back" | "giveup" | "done";

export interface AgentAction {
  type: ActionType;
  elementIndex: number | null;
  targetLabel: string;
  value?: string;
  rationale: string;
}

export interface FrictionEvent {
  rule: string;
  category: FindingCategory;
  message: string;
  elementIndex: number | null;
  selector: string | null;
  measured: number | string | null;
  threshold: number | string | null;
  unit: string | null;
  wcag: { criterion: string; level: "A" | "AA" | "AAA" } | null;
  /** Base severity contribution before persona/journey weighting. */
  weight: number;
  fixEffort: number;
  fix: string;
}

export interface StepRecord {
  n: number;
  stageId: string;
  snapshot: PageSnapshot;
  action: AgentAction;
  timing: StepTiming;
  cognition: CognitiveState;
  frictionEvents: FrictionEvent[];
  /** Narrated inner monologue, in the persona voice. */
  thought: string;
  feeling: "calm" | "focused" | "hesitant" | "confused" | "frustrated" | "defeated" | "pleased";
  confidence: number;
  /** Optional: a real vision-model observation, present only when a run was
      started with Gen AI mode on AND a model key was configured. Additive to
      `thought` (which is always deterministic) — absent otherwise. */
  aiInsight?: string;
}

/* --------------------------------------------------------------- findings */

export interface SeverityBreakdown {
  journeyCriticality: number;
  personaBreadth: number;
  abandonmentImpact: number;
  wcagWeight: number;
  fixEffortInv: number;
  total: number;
}

export interface Finding {
  id: string;
  fingerprint: string;
  rule: string;
  category: FindingCategory;
  provenance: Provenance;
  title: string;
  explanation: string;
  suggestedFix: string;
  personaIds: string[];
  personaQuotes: { personaId: string; quote: string }[];
  journeyId: string;
  appVersion: AppVersion;
  firstStepN: number;
  stageId: string;
  severity: SeverityBucket;
  severityScore: number;
  severityBreakdown: SeverityBreakdown;
  evidence: {
    selector: string | null;
    measured: number | string | null;
    threshold: number | string | null;
    unit: string | null;
    screenshot: string | null;
    bbox: BBox | null;
  };
  wcag: { criterion: string; level: "A" | "AA" | "AAA" } | null;
  occurrences: number;
  causedAbandonment: boolean;
}

/* -------------------------------------------------------------------- run */

export interface RunSummary {
  totalSteps: number;
  optimalSteps: number;
  stepOverhead: number;
  totalEffortMs: number;
  patienceRemainingPct: number;
  confusionEvents: number;
  frictionCount: number;
  a11yCount: number;
  maxLoadRatio: number;
}

export interface Run {
  id: string;
  createdAt: string;
  personaId: string;
  journeyId: string;
  appVersion: AppVersion;
  outcome: RunOutcome;
  abandonedAtStep: number | null;
  abandonedAtStage: string | null;
  steps: StepRecord[];
  findings: Finding[];
  summary: RunSummary;
  engine: "heuristic" | "claude";
}

/* ----------------------------------------------------------------- triage */

export interface TriageDecision {
  fingerprint: string;
  status: TriageStatus;
  severityOverride: SeverityBucket | null;
  note: string;
  reviewer: string;
  decidedAt: string;
}

export type TriageStore = Record<string, TriageDecision>;

/* ------------------------------------------------------------ comparison */

export type DiffStatus = "fixed" | "persisting" | "new" | "unreached";

export interface DiffEntry {
  fingerprint: string;
  status: DiffStatus;
  finding: Finding;
  v1Severity: SeverityBucket | null;
  v2Severity: SeverityBucket | null;
}

/* --------------------------------------------------------- external targets */

export interface JourneyStageMarker {
  id: string;
  label: string;
  /** Matched against page.url(), lowercased. */
  urlContains?: string;
  /** Matched against the page's visible body text (innerText — CSS-hidden
      content, e.g. a closed modal, is naturally excluded). */
  textContains?: string;
}

export interface DiscoveredJourney {
  id: string;
  name: string;
  description: string;
  /** 0..1 — business criticality, feeds the severity formula. */
  criticality: number;
  /** Appended to the target's baseUrl. */
  startPath: string;
  goal: string;
  optimalSteps: number;
  /** Last stage is the success/goal state. */
  stages: JourneyStageMarker[];
  /** True once a success stage was actually confirmed (by discovery, or
      trusted outright for an uploaded file / the built-in example). False
      means discovery ran out of steps/links and the last stage is a
      best-effort guess — surfaced to the user before they run the full test. */
  confirmed: boolean;
}

export interface ExternalTarget {
  id: string;
  name: string;
  baseUrl: string;
  note?: string;
  /** "builtin" = shipped in data/externalTargets.ts; "user" = submitted via /external. */
  kind: "builtin" | "user";
  createdAt?: string;
  journeys: DiscoveredJourney[];
}

/* -------------------------------------------------------------- streaming */

export interface AgentEvent {
  type: "run:start" | "step" | "finding" | "run:end" | "log" | "error";
  runId?: string;
  personaId?: string;
  journeyId?: string;
  appVersion?: AppVersion;
  step?: StepRecord;
  finding?: Finding;
  run?: Run;
  message?: string;
}
