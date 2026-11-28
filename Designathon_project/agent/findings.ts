import type {
  DiffEntry,
  Finding,
  FrictionEvent,
  Journey,
  Persona,
  Run,
  SeverityBreakdown,
  SeverityBucket,
} from "../lib/types";
import { dominantEvent, explainFinding, quoteFor } from "./narrator";

/* ============================================================================
   Findings: fingerprinting, the severity rubric, and cross-persona rollup.

   Severity is a published formula, not a judgement call. The five terms and
   their weights are rendered in the UI next to every finding so a UX lead can
   audit — or disagree with — the ranking.

     0.30  journey criticality      checkout outranks sign-up
     0.25  persona breadth          how many simulated users hit it
     0.20  abandonment impact       did it end, or nearly end, a journey
     0.15  rule severity            WCAG level, or the detector weight
     0.10  fix cheapness            cheap, high-impact fixes rank up
   ========================================================================== */

export const SEVERITY_WEIGHTS = {
  journeyCriticality: 0.30,
  personaBreadth: 0.25,
  abandonmentImpact: 0.20,
  wcagWeight: 0.15,
  fixEffortInv: 0.10,
} as const;

/**
 * Stable across app versions: rule + funnel stage + landmark region.
 *
 * The DOM selector is deliberately excluded so that re-written markup does not
 * read as "fixed, plus a new one". The region IS included for element-anchored
 * rules, because an unnamed control in the header and an unnamed control newly
 * added to the main content are genuinely different defects.
 */
export function fingerprintOf(
  journeyId: string,
  stageId: string,
  rule: string,
  region?: string | null,
): string {
  return region ? `${journeyId}|${stageId}|${rule}|${region}` : `${journeyId}|${stageId}|${rule}`;
}

function wcagTermFor(e: FrictionEvent): number {
  const byLevel: Record<string, number> = { A: 1.0, AA: 0.7, AAA: 0.4 };
  const fromWcag = e.wcag ? byLevel[e.wcag.level] ?? 0.4 : 0.35;
  // The detector weight leads: a missing label and a keyboard trap are both
  // WCAG level A, but only one of them ends the journey. The conformance
  // level nudges the score rather than setting it.
  return Math.round((e.weight * 0.78 + fromWcag * 0.22) * 100) / 100;
}

export function bucketFor(score: number): SeverityBucket {
  if (score >= 0.80) return "critical";
  if (score >= 0.68) return "high";
  if (score >= 0.52) return "medium";
  return "low";
}

export function scoreSeverity(args: {
  event: FrictionEvent;
  journey: Journey;
  personasHit: number;
  personasTotal: number;
  abandonmentImpact: number;
}): { score: number; breakdown: SeverityBreakdown } {
  const { event, journey, personasHit, personasTotal, abandonmentImpact } = args;

  const terms = {
    journeyCriticality: journey.criticality,
    personaBreadth: personasTotal > 0 ? personasHit / personasTotal : 0,
    abandonmentImpact,
    wcagWeight: wcagTermFor(event),
    fixEffortInv: 1 - event.fixEffort,
  };

  const total =
    terms.journeyCriticality * SEVERITY_WEIGHTS.journeyCriticality +
    terms.personaBreadth * SEVERITY_WEIGHTS.personaBreadth +
    terms.abandonmentImpact * SEVERITY_WEIGHTS.abandonmentImpact +
    terms.wcagWeight * SEVERITY_WEIGHTS.wcagWeight +
    terms.fixEffortInv * SEVERITY_WEIGHTS.fixEffortInv;

  const rounded = Math.round(total * 1000) / 1000;
  return {
    score: rounded,
    breakdown: {
      journeyCriticality: Math.round(terms.journeyCriticality * 100) / 100,
      personaBreadth: Math.round(terms.personaBreadth * 100) / 100,
      abandonmentImpact: Math.round(terms.abandonmentImpact * 100) / 100,
      wcagWeight: Math.round(terms.wcagWeight * 100) / 100,
      fixEffortInv: Math.round(terms.fixEffortInv * 100) / 100,
      total: rounded,
    },
  };
}

function titleFor(e: FrictionEvent): string {
  const titles: Record<string, string> = {
    "low-contrast": "Primary control fails contrast minimum",
    "missing-accessible-name": "Interactive control has no accessible name",
    "placeholder-as-label": "Field labelled only by placeholder",
    "tiny-target": "Tap target below the usable minimum",
    "focus-trap": "Keyboard focus trapped in dialog",
    "invisible-focus": "No visible focus indicator",
    "unclear-error": "Error message gives no corrective action",
    "jargon-above-level": "Specialist jargon in user-facing copy",
    "vocabulary-above-cefr": "Vocabulary above the reader level",
    "reading-level-too-high": "Reading level too high for the audience",
    "dead-end": "Screen offers no way forward",
    "hover-only-content": "Essential information only on hover",
    "unmarked-required": "Required fields not marked",
    "no-error-summary": "Form errors not summarised or announced",
    "ambiguous-cta": "Call to action does not state its outcome",
    "looks-disabled": "Enabled control styled as disabled",
    "too-many-steps": "Journey requires more steps than necessary",
    "patience-exhausted": "Persona abandoned the journey",
  };
  return titles[e.rule] ?? e.rule.replace(/^axe:/, "Accessibility: ").replace(/-/g, " ");
}

/* ------------------------------------------------------------------ rollup */

interface Occurrence {
  event: FrictionEvent;
  run: Run;
  stepN: number;
  stageId: string;
}

/**
 * Aggregates every friction event across a set of runs into deduplicated,
 * prioritised findings. Runs passed in must share a journey and app version.
 */
export function aggregateFindings(
  runs: Run[],
  journey: Journey,
  personaById: Record<string, Persona>,
  personasTotal: number,
): Finding[] {
  const groups = new Map<string, Occurrence[]>();

  for (const run of runs) {
    for (const step of run.steps) {
      for (const event of step.frictionEvents) {
        const el =
          event.elementIndex !== null ? step.snapshot.elements[event.elementIndex] : null;
        const fp = fingerprintOf(run.journeyId, step.stageId, event.rule, el?.region ?? null);
        if (!groups.has(fp)) groups.set(fp, []);
        groups.get(fp)!.push({ event, run, stepN: step.n, stageId: step.stageId });
      }
    }
  }

  const findings: Finding[] = [];

  for (const [fingerprint, occs] of groups) {
    const first = occs[0];
    const personaIds = [...new Set(occs.map((o) => o.run.personaId))];
    const personas = personaIds.map((id) => personaById[id]).filter(Boolean);

    // Did this finding sit at, or immediately before, an abandonment?
    // Co-occurring with an abandonment is not the same as causing one. Full
    // credit goes only to the event that dominated the screen where the
    // persona actually gave up.
    let abandonmentImpact = 0;
    let causedAbandonment = false;
    for (const o of occs) {
      if (o.run.outcome === "completed" || o.run.abandonedAtStep === null) continue;
      const delta = o.run.abandonedAtStep - o.stepN;
      if (delta < 0 || delta > 2) continue;
      const finalStep = o.run.steps.find((s) => s.n === o.run.abandonedAtStep);
      const dominant = finalStep ? dominantEvent(finalStep.frictionEvents) : null;
      const isDominant = dominant?.rule === o.event.rule;

      const credit = delta === 0 ? (isDominant ? 1 : 0.45) : delta === 1 ? 0.3 : 0.15;
      if (credit > abandonmentImpact) abandonmentImpact = credit;
      if (delta === 0 && isDominant) causedAbandonment = true;
    }

    const { score, breakdown } = scoreSeverity({
      event: first.event,
      journey,
      personasHit: personaIds.length,
      personasTotal,
      abandonmentImpact,
    });

    const quotes = personaIds.slice(0, 4).map((pid) => {
      const o = occs.find((x) => x.run.personaId === pid)!;
      const step = o.run.steps.find((s) => s.n === o.stepN);
      return {
        personaId: pid,
        quote: personaById[pid]
          ? quoteFor(personaById[pid], o.event, step!.cognition)
          : "",
      };
    });

    findings.push({
      id: `f_${fingerprint.replace(/[|]/g, "_")}`,
      fingerprint,
      rule: first.event.rule,
      category: first.event.category,
      provenance: "deterministic",
      title: titleFor(first.event),
      explanation: explainFinding(first.event, personas, causedAbandonment),
      suggestedFix: first.event.fix,
      personaIds,
      personaQuotes: quotes,
      journeyId: first.run.journeyId,
      appVersion: first.run.appVersion,
      firstStepN: Math.min(...occs.map((o) => o.stepN)),
      stageId: first.stageId,
      severity: bucketFor(score),
      severityScore: score,
      severityBreakdown: breakdown,
      evidence: {
        selector: first.event.selector,
        measured: first.event.measured,
        threshold: first.event.threshold,
        unit: first.event.unit,
        screenshot:
          first.run.steps.find((s) => s.n === first.stepN)?.snapshot.screenshot ?? null,
        bbox:
          first.event.elementIndex !== null
            ? first.run.steps.find((s) => s.n === first.stepN)?.snapshot.elements[
                first.event.elementIndex
              ]?.bbox ?? null
            : null,
      },
      wcag: first.event.wcag,
      occurrences: occs.length,
      causedAbandonment,
    });
  }

  return findings.sort((a, b) => b.severityScore - a.severityScore);
}

/* -------------------------------------------------------------------- diff */

export function diffFindings(
  v1: Finding[],
  v2: Finding[],
  /** Stages any v1 persona actually reached. A finding on a stage v1 never
      got to is newly *observed*, not a regression — v1 simply failed earlier. */
  v1ReachedStages?: Set<string>,
): DiffEntry[] {
  const byFp1 = new Map(v1.map((f) => [f.fingerprint, f]));
  const byFp2 = new Map(v2.map((f) => [f.fingerprint, f]));
  const out: DiffEntry[] = [];

  for (const [fp, f] of byFp1) {
    const after = byFp2.get(fp);
    out.push({
      fingerprint: fp,
      status: after ? "persisting" : "fixed",
      finding: after ?? f,
      v1Severity: f.severity,
      v2Severity: after?.severity ?? null,
    });
  }
  for (const [fp, f] of byFp2) {
    if (byFp1.has(fp)) continue;
    const reached = !v1ReachedStages || v1ReachedStages.has(f.stageId);
    out.push({
      fingerprint: fp,
      status: reached ? "new" : "unreached",
      finding: f,
      v1Severity: null,
      v2Severity: f.severity,
    });
  }

  const rank = { new: 0, persisting: 1, unreached: 2, fixed: 3 };
  return out.sort(
    (a, b) => rank[a.status] - rank[b.status] || b.finding.severityScore - a.finding.severityScore,
  );
}
