import { chromium, type Browser } from "playwright";
import fs from "node:fs";
import path from "node:path";
import type {
  AgentEvent,
  AppVersion,
  FrictionEvent,
  Journey,
  Persona,
  Run,
  StepRecord,
} from "../lib/types";
import { PERSONAS, PERSONA_BY_ID, getPersona } from "../data/personas";
import { JOURNEYS, getJourney, stageForPath } from "../data/journeys";
import { captureSnapshot } from "./snapshot";
import { detectFriction } from "./detectors";
import { evaluateStep } from "./cognition";
import { chooseAction, stateKey, type PolicyState } from "./policy";
import { confidenceFor, feelingFor, narrateStep } from "./narrator";
import { aggregateFindings } from "./findings";
import { execute, openPage } from "./browser";
import { aiObserve } from "./aiNarrator";
import { llmConfig } from "./llm";

/* ============================================================================
   Run orchestrator.

   One run = one persona attempting one journey against one app version.
   Emits newline-delimited JSON on stdout so the dashboard can stream progress,
   and writes the full record to public/runs/<id>/run.json.
   ========================================================================== */

const BASE_URL = process.env.EMPATH_BASE_URL ?? "http://localhost:3000";
const MAX_STEPS = 24;
const OUT_ROOT = path.join(process.cwd(), "public", "runs");

function emit(ev: AgentEvent) {
  process.stdout.write(JSON.stringify(ev) + "\n");
}

function log(message: string) {
  emit({ type: "log", message });
}

const runIdFor = (v: string, j: string, p: string) => `${v}__${j}__${p}`;

export async function runOne(
  browser: Browser,
  persona: Persona,
  journey: Journey,
  version: AppVersion,
  aiMode = false,
): Promise<Run> {
  const runId = runIdFor(version, journey.id, persona.id);
  const outDir = path.join(OUT_ROOT, runId);
  const shotsDir = path.join(outDir, "screens");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(shotsDir, { recursive: true });

  emit({ type: "run:start", runId, personaId: persona.id, journeyId: journey.id, appVersion: version });

  const page = await openPage(browser, persona);
  const start = `${BASE_URL}/demo/${version}${journey.startPath === "/" ? "" : journey.startPath}`;
  await page.goto(start, { waitUntil: "domcontentloaded" });

  const steps: StepRecord[] = [];
  const state: PolicyState = { recentSelectors: [], filledSelectors: new Set() };
  let patience = persona.behavior.patienceBudgetMs;
  let consecutiveConfusion = 0;
  let cursor = {
    x: persona.perception.viewport.width / 2,
    y: Math.min(120, persona.perception.viewport.height / 3),
  };
  let lastPath = "";
  let outcome: Run["outcome"] = "stuck";
  let abandonedAtStep: number | null = null;

  for (let n = 1; n <= MAX_STEPS; n++) {
    const rel = `/runs/${runId}/screens/step-${n}.png`;
    const abs = path.join(shotsDir, `step-${n}.png`);

    const snapshot = await captureSnapshot(page, persona, abs, rel);
    const stageId = stageForPath(journey, snapshot.path);

    // Goal reached?
    if (snapshot.path.includes(journey.successPathContains)) {
      const events = detectFriction(snapshot, persona, journey);
      const { timing, cognition } = evaluateStep({
        snap: snapshot, persona, target: null, cursor, events,
        patienceBefore: patience, consecutiveConfusion,
        isNewScreen: snapshot.path !== lastPath,
      });
      const action = {
        type: "done" as const, elementIndex: null, targetLabel: "",
        rationale: "Goal screen reached.",
      };
      const doneStep: StepRecord = {
        n, stageId, snapshot, action, timing, cognition, frictionEvents: events,
        thought: `${persona.voice.quotes.success} (${cognition.patiencePct}% patience left)`,
        feeling: "pleased", confidence: 0.95,
      };
      if (aiMode) {
        doneStep.aiInsight =
          (await aiObserve({ persona, journey, snapshot, events, screenshotPath: abs })) ?? undefined;
      }
      steps.push(doneStep);
      outcome = "completed";
      emit({ type: "step", runId, step: steps[steps.length - 1] });
      break;
    }

    const events: FrictionEvent[] = detectFriction(snapshot, persona, journey);
    const action = chooseAction(snapshot, persona, journey, state);
    const target = action.elementIndex !== null ? snapshot.elements[action.elementIndex] : null;

    const isNewScreen = snapshot.path !== lastPath;
    const { timing, cognition } = evaluateStep({
      snap: snapshot, persona, target, cursor, events,
      patienceBefore: patience, consecutiveConfusion, isNewScreen,
    });
    lastPath = snapshot.path;

    patience = cognition.patienceAfter;
    consecutiveConfusion = cognition.consecutiveConfusion;

    const step: StepRecord = {
      n, stageId, snapshot, action, timing, cognition, frictionEvents: events,
      thought: narrateStep({ persona, snap: snapshot, action, timing, cognition, events }),
      feeling: feelingFor(cognition, events),
      confidence: confidenceFor(cognition, events),
    };
    if (aiMode) {
      step.aiInsight =
        (await aiObserve({ persona, journey, snapshot, events, screenshotPath: abs })) ?? undefined;
    }

    // --- abandonment conditions -------------------------------------------
    if (patience <= 0) {
      step.frictionEvents.push({
        rule: "patience-exhausted",
        category: "flow",
        message: `${persona.name} exhausted a ${Math.round(persona.behavior.patienceBudgetMs / 1000)}s patience budget at the "${stageId}" stage and abandoned the journey.`,
        elementIndex: null,
        selector: snapshot.path,
        measured: `${steps.length + 1} steps`,
        threshold: `${journey.optimalSteps} steps`,
        unit: null,
        wcag: null,
        weight: 1.0,
        fixEffort: 0.5,
        fix: "Reduce the cumulative effort before this point: fewer screens, clearer labels, higher contrast on the primary action.",
      });
      step.thought = `${persona.voice.quotes.blocked} (patience exhausted at step ${n})`;
      step.feeling = "defeated";
      steps.push(step);
      emit({ type: "step", runId, step });
      outcome = "abandoned";
      abandonedAtStep = n;
      break;
    }

    if (consecutiveConfusion >= persona.behavior.giveUpThreshold) {
      step.thought = `${persona.voice.quotes.confused} (gave up after ${consecutiveConfusion} screens over capacity)`;
      step.feeling = "defeated";
      steps.push(step);
      emit({ type: "step", runId, step });
      outcome = "abandoned";
      abandonedAtStep = n;
      break;
    }

    steps.push(step);
    emit({ type: "step", runId, step });

    if (action.type === "giveup") { outcome = "stuck"; abandonedAtStep = n; break; }

    const ok = await execute(page, step);
    if (!ok) {
      log(`step ${n}: could not execute ${action.type} on "${action.targetLabel}"`);
      const failKey = stateKey(snapshot.path, target?.selector ?? "");
      state.recentSelectors.push(failKey);
      if (state.recentSelectors.slice(-3).every((s) => s === failKey)) {
        outcome = "stuck"; abandonedAtStep = n; break;
      }
      continue;
    }

    if (target) {
      cursor = { x: target.bbox.x + target.bbox.width / 2, y: target.bbox.y + target.bbox.height / 2 };
      const key = stateKey(snapshot.path, target.selector);
      state.recentSelectors.push(key);
      if (action.type === "type") state.filledSelectors.add(key);
    }
  }

  // --- run-level synthetic findings ----------------------------------------
  if (steps.length > journey.optimalSteps * 1.5 && steps.length > 0) {
    const last = steps[steps.length - 1];
    last.frictionEvents.push({
      rule: "too-many-steps",
      category: "flow",
      message: `This journey took ${steps.length} interactions where ${journey.optimalSteps} would do — ${Math.round((steps.length / journey.optimalSteps - 1) * 100)}% more than necessary.`,
      elementIndex: null,
      selector: null,
      measured: steps.length,
      threshold: journey.optimalSteps,
      unit: "steps",
      wcag: null,
      weight: 0.7,
      fixEffort: 0.6,
      fix: "Merge adjacent screens that collect related information. Each extra screen is another chance to lose the user.",
    });
  }

  const totalEffortMs = steps.reduce((s, x) => s + x.timing.totalMs, 0);
  const allEvents = steps.flatMap((s) => s.frictionEvents);

  const run: Run = {
    id: runId,
    createdAt: new Date().toISOString(),
    personaId: persona.id,
    journeyId: journey.id,
    appVersion: version,
    outcome,
    abandonedAtStep,
    abandonedAtStage: abandonedAtStep ? steps[abandonedAtStep - 1]?.stageId ?? null : null,
    steps,
    findings: [],
    summary: {
      totalSteps: steps.length,
      optimalSteps: journey.optimalSteps,
      stepOverhead: Math.round((steps.length / journey.optimalSteps - 1) * 100),
      totalEffortMs,
      patienceRemainingPct: steps[steps.length - 1]?.cognition.patiencePct ?? 0,
      confusionEvents: steps.filter((s) => s.cognition.confused).length,
      frictionCount: allEvents.filter((e) => e.category !== "accessibility").length,
      a11yCount: allEvents.filter((e) => e.category === "accessibility").length,
      maxLoadRatio:
        Math.round(Math.max(0, ...steps.map((s) => s.cognition.load / s.cognition.capacity)) * 100) / 100,
    },
    engine: "heuristic",
  };

  run.findings = aggregateFindings([run], journey, PERSONA_BY_ID, 1);

  fs.writeFileSync(path.join(outDir, "run.json"), JSON.stringify(run, null, 2));
  await page.context().close();

  emit({ type: "run:end", runId, run });
  return run;
}

/* ------------------------------------------------------------------- CLI */

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.split("=")[1];
}

/** Every demo route, relative to /demo/<version>/. */
const ALL_ROUTES = [
  "", "category/lighting", "search", "login", "account", "help",
  "shipping-returns", "about", "product/aurora-lamp", "cart",
  "checkout/details", "checkout/shipping", "checkout/payment", "checkout/review",
  "confirmation", "signup", "verify", "welcome",
];

/**
 * Pre-compiles every demo route via a plain HTTP fetch before the timed,
 * recorded agent loop starts. Against `next dev`, Turbopack compiles each
 * route on its FIRST visit, which can take seconds on a cold server — long
 * enough that a snapshot taken mid-compile can capture the previous page's
 * DOM under the new page's already-updated URL (see the comment in
 * agent/snapshot.ts). Warming every route up front, once, makes every run
 * after it immune to that regardless of machine speed.
 */
async function warmUp(versions: AppVersion[]) {
  log(`warming up ${ALL_ROUTES.length * versions.length} routes...`);
  for (const version of versions) {
    await Promise.all(
      ALL_ROUTES.map((r) =>
        fetch(`${BASE_URL}/demo/${version}${r ? "/" + r : ""}`, {
          signal: AbortSignal.timeout(30_000),
        }).catch(() => {}),
      ),
    );
  }
}

async function main() {
  const all = process.argv.includes("--all");
  const headed = process.argv.includes("--headed");
  const aiMode = process.argv.includes("--ai");

  if (aiMode) {
    log(
      llmConfig()
        ? "Gen AI vision critique: ON (key configured)"
        : "Gen AI vision critique requested (--ai) but EMPATH_LLM_API_KEY is not set — skipping, run continues normally",
    );
  }

  const personas = all
    ? PERSONAS
    : [getPersona(arg("persona") ?? "harold")];
  const journeys = all
    ? JOURNEYS
    : [getJourney(arg("journey") ?? "checkout")];
  const versions: AppVersion[] = all
    ? ["v1", "v2"]
    : [(arg("version") as AppVersion) ?? "v1"];

  await warmUp(versions);

  const browser = await chromium.launch({ headless: !headed });
  let completed = 0, abandoned = 0, stuck = 0;

  try {
    for (const version of versions) {
      for (const journey of journeys) {
        for (const persona of personas) {
          try {
            const r = await runOne(browser, persona, journey, version, aiMode);
            if (r.outcome === "completed") completed++;
            else if (r.outcome === "abandoned") abandoned++;
            else stuck++;
            log(`${r.id}: ${r.outcome} in ${r.summary.totalSteps} steps, ${r.summary.patienceRemainingPct}% patience left, ${r.findings.length} findings`);
          } catch (err: any) {
            emit({ type: "error", message: `${version}/${journey.id}/${persona.id}: ${err?.message ?? err}` });
          }
        }
      }
    }
  } finally {
    await browser.close();
  }

  log(`DONE  completed=${completed} abandoned=${abandoned} stuck=${stuck}`);
}

main().catch((e) => {
  emit({ type: "error", message: String(e?.stack ?? e) });
  process.exit(1);
});
