import type { DiscoveredJourney, ExternalTarget, Finding, Journey, Run } from "./types";
import { EXTERNAL_TARGETS } from "@/data/externalTargets";
import { PERSONA_BY_ID } from "@/data/personas";
import { aggregateFindings } from "@/agent/findings";
import { listRuns } from "./store";

/* ============================================================================
   Read-side for external-target runs. Kept deliberately separate from
   lib/store.ts's v1/v2 functions (findingsFor/allFindings/funnelFor/statsFor
   all key off AppVersion "v1"|"v2") rather than forcing "external" through
   that machinery — see HANDOFF.md section 5 / data/externalTargets.ts.
   ========================================================================== */

/** Same adapter agent/runExternal.ts builds, duplicated here (not imported
    from there) so this module never pulls in playwright/chromium. */
function journeyAdapter(j: DiscoveredJourney): Journey {
  const NEVER = "\u0000__never_matches__\u0000";
  return {
    id: "checkout",
    name: j.name,
    description: j.description,
    criticality: j.criticality,
    startPath: j.startPath,
    goal: j.goal,
    optimalSteps: j.optimalSteps,
    successPathContains: j.stages[j.stages.length - 1]?.urlContains ?? NEVER,
    stages: j.stages.map((s) => ({ id: s.id, label: s.label, pathContains: s.urlContains ?? NEVER })),
  };
}

export function externalRuns(runs = listRuns()): Run[] {
  return runs.filter((r) => r.appVersion === "external");
}

export interface ExternalJourneyResult {
  journey: DiscoveredJourney;
  runs: Run[];
  findings: Finding[];
}

export interface ExternalTargetResult {
  target: ExternalTarget;
  journeys: ExternalJourneyResult[];
}

export function externalResultsFor(targetId: string, runs = listRuns()): ExternalTargetResult | null {
  const target = EXTERNAL_TARGETS.find((t) => t.id === targetId);
  if (!target) return null;
  const scoped = externalRuns(runs);

  const journeys = target.journeys.map((journey) => {
    const jr = scoped.filter((r) => r.journeyId === journey.id);
    const personasInRun = new Set(jr.map((r) => r.personaId));
    const findings = jr.length
      ? aggregateFindings(jr, journeyAdapter(journey), PERSONA_BY_ID, personasInRun.size)
      : [];
    return { journey, runs: jr, findings };
  });

  return { target, journeys };
}

export function allExternalResults(runs = listRuns()): ExternalTargetResult[] {
  return EXTERNAL_TARGETS.map((t) => externalResultsFor(t.id, runs)).filter(
    (r): r is ExternalTargetResult => r !== null,
  );
}
