import fs from "node:fs";
import path from "node:path";
import type { AppVersion, Finding, Run, TriageStore } from "./types";
import { PERSONA_BY_ID, PERSONAS } from "@/data/personas";
import { getJourney } from "@/data/journeys";
import { aggregateFindings, diffFindings } from "@/agent/findings";

/* ============================================================================
   Filesystem-backed store. Runs are plain JSON on disk, which keeps them
   inspectable, diffable and committable as demo fixtures.
   ========================================================================== */

const RUNS_DIR = path.join(process.cwd(), "public", "runs");
const TRIAGE_FILE = path.join(process.cwd(), "data", "triage.json");

export function listRuns(): Run[] {
  if (!fs.existsSync(RUNS_DIR)) return [];
  const runs: Run[] = [];
  for (const dir of fs.readdirSync(RUNS_DIR)) {
    const file = path.join(RUNS_DIR, dir, "run.json");
    if (!fs.existsSync(file)) continue;
    try {
      runs.push(JSON.parse(fs.readFileSync(file, "utf8")) as Run);
    } catch {
      /* skip malformed run */
    }
  }
  return runs.sort((a, b) => a.id.localeCompare(b.id));
}

export function getRun(id: string): Run | null {
  const file = path.join(RUNS_DIR, id, "run.json");
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Run;
  } catch {
    return null;
  }
}

/** Findings rolled up across every persona for one journey + version. */
export function findingsFor(journeyId: string, version: AppVersion, runs = listRuns()): Finding[] {
  const scoped = runs.filter((r) => r.journeyId === journeyId && r.appVersion === version);
  if (scoped.length === 0) return [];
  const personasInRun = new Set(scoped.map((r) => r.personaId));
  return aggregateFindings(scoped, getJourney(journeyId), PERSONA_BY_ID, personasInRun.size);
}

/** Every finding across every journey for one version, highest severity first. */
export function allFindings(version: AppVersion, runs = listRuns()): Finding[] {
  const journeyIds = [...new Set(runs.filter((r) => r.appVersion === version).map((r) => r.journeyId))];
  return journeyIds
    .flatMap((j) => findingsFor(j, version, runs))
    .sort((a, b) => b.severityScore - a.severityScore);
}

export function versionDiff(journeyId: string, runs = listRuns()) {
  const reached = new Set<string>(
    runs
      .filter((r) => r.journeyId === journeyId && r.appVersion === "v1")
      .flatMap((r) => r.steps.map((s) => s.stageId)),
  );
  return diffFindings(
    findingsFor(journeyId, "v1", runs),
    findingsFor(journeyId, "v2", runs),
    reached,
  );
}

/* ------------------------------------------------------------------ triage */

export function readTriage(): TriageStore {
  if (!fs.existsSync(TRIAGE_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(TRIAGE_FILE, "utf8")) as TriageStore;
  } catch {
    return {};
  }
}

export function writeTriage(store: TriageStore) {
  fs.mkdirSync(path.dirname(TRIAGE_FILE), { recursive: true });
  fs.writeFileSync(TRIAGE_FILE, JSON.stringify(store, null, 2));
}

/* ------------------------------------------------------------- aggregates */

export interface FunnelCell {
  stageId: string;
  label: string;
  reached: number;
  abandoned: number;
  personasAbandoned: string[];
}

/** Per-stage reach and drop-off, for the abandonment heatmap. */
export function funnelFor(journeyId: string, version: AppVersion, runs = listRuns()): FunnelCell[] {
  const journey = getJourney(journeyId);
  const scoped = runs.filter((r) => r.journeyId === journeyId && r.appVersion === version);

  return journey.stages.map((stage) => {
    const reached = scoped.filter((r) => r.steps.some((s) => s.stageId === stage.id));
    const abandonedHere = scoped.filter(
      (r) => r.outcome !== "completed" && r.abandonedAtStage === stage.id,
    );
    return {
      stageId: stage.id,
      label: stage.label,
      reached: reached.length,
      abandoned: abandonedHere.length,
      personasAbandoned: abandonedHere.map((r) => r.personaId),
    };
  });
}

export interface VersionStats {
  runs: number;
  completed: number;
  abandoned: number;
  completionRate: number;
  findings: number;
  critical: number;
  high: number;
  avgPatienceLeft: number;
  avgSteps: number;
}

export function statsFor(version: AppVersion, runs = listRuns()): VersionStats {
  const scoped = runs.filter((r) => r.appVersion === version);
  const findings = allFindings(version, runs);
  const completed = scoped.filter((r) => r.outcome === "completed").length;
  return {
    runs: scoped.length,
    completed,
    abandoned: scoped.length - completed,
    completionRate: scoped.length ? Math.round((completed / scoped.length) * 100) : 0,
    findings: findings.length,
    critical: findings.filter((f) => f.severity === "critical").length,
    high: findings.filter((f) => f.severity === "high").length,
    avgPatienceLeft: scoped.length
      ? Math.round(scoped.reduce((s, r) => s + r.summary.patienceRemainingPct, 0) / scoped.length)
      : 0,
    avgSteps: scoped.length
      ? Math.round((scoped.reduce((s, r) => s + r.summary.totalSteps, 0) / scoped.length) * 10) / 10
      : 0,
  };
}

export const personas = PERSONAS;
export const personaById = PERSONA_BY_ID;
