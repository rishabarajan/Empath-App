import { chromium, type Browser } from "playwright";
import fs from "node:fs";
import path from "node:path";
import type { AgentEvent, DiscoveredJourney, FrictionEvent, Journey, Run, StepRecord } from "../lib/types";
import { PERSONAS, PERSONA_BY_ID, getPersona } from "../data/personas";
import { getExternalTarget, getJourneyOf } from "../data/externalTargets";
import { stageForPage, successReached } from "./genericChecks";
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
   Run orchestrator for EXTERNAL targets — currently just the built-in
   example (demoblaze). A "bring your own site" submission flow was started
   and is paused/deferred; this function already takes target/journey/baseUrl
   directly rather than only resolving from the static registry, so wiring a
   user-submitted target back in later is additive, not a rewrite.

   Success/funnel-stage detection reads the live page via genericChecks.ts
   (URL substring and/or visible-text marker per stage) rather than the
   URL-only matching our own demo store uses — a lot of real sites don't
   change URL for every step (modals, SPA state). Every important action may
   also go through a native alert()/confirm()/prompt(); the dialog handler in
   agent/browser.ts handles that for every page the agent drives.

   Everything else — snapshot capture, the 16 friction/a11y detectors, the
   cognitive model, the heuristic policy, narration and severity scoring —
   is the same generic engine the internal demo store uses.
   ========================================================================== */

const MAX_STEPS = 24;
const OUT_ROOT = path.join(process.cwd(), "public", "runs");

function emit(ev: AgentEvent) {
  process.stdout.write(JSON.stringify(ev) + "\n");
}

function log(message: string) {
  emit({ type: "log", message });
}

const runIdFor = (targetId: string, j: string, p: string) => `external__${targetId}__${j}__${p}`;

/**
 * A Journey-shaped adapter so the generic engine (policy/cognition/detectors/
 * findings) can be reused unchanged. `id` is deliberately "checkout" — the
 * heuristic policy's keyword list for that id ("add to cart", "place order",
 * "purchase", "cart", ...) covers most commerce/signup vocabulary generally,
 * and reusing it beats inventing a parallel keyword table per target.
 * `pathContains` is each stage's real `urlContains` where the stage has one
 * (so the policy's href-based destination scoring still works), and a
 * sentinel that can never match a real path otherwise — those stages are
 * identified by visible text instead, which the policy doesn't need to know.
 */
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

export async function runExternalOne(
  browser: Browser,
  targetId: string,
  baseUrl: string,
  journey: DiscoveredJourney,
  personaId: string,
  aiMode = false,
): Promise<Run> {
  const persona = getPersona(personaId);
  const adapter = journeyAdapter(journey);
  const lastStage = journey.stages[journey.stages.length - 1];

  const runId = runIdFor(targetId, journey.id, persona.id);
  const outDir = path.join(OUT_ROOT, runId);
  const shotsDir = path.join(outDir, "screens");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(shotsDir, { recursive: true });

  emit({ type: "run:start", runId, personaId: persona.id, journeyId: journey.id, appVersion: "external" });

  const page = await openPage(browser, persona);
  const start = `${baseUrl}${journey.startPath}`;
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
    const stageId = await stageForPage(journey.stages, page);

    if (lastStage && (await successReached(lastStage, page))) {
      const events = detectFriction(snapshot, persona, adapter);
      const { timing, cognition } = evaluateStep({
        snap: snapshot, persona, target: null, cursor, events,
        patienceBefore: patience, consecutiveConfusion,
        isNewScreen: snapshot.path !== lastPath,
      });
      const action = {
        type: "done" as const, elementIndex: null, targetLabel: "",
        rationale: "Goal state reached.",
      };
      const doneStep: StepRecord = {
        n, stageId: lastStage.id, snapshot, action, timing, cognition, frictionEvents: events,
        thought: `${persona.voice.quotes.success} (${cognition.patiencePct}% patience left)`,
        feeling: "pleased", confidence: 0.95,
      };
      if (aiMode) {
        doneStep.aiInsight =
          (await aiObserve({ persona, journey: adapter, snapshot, events, screenshotPath: abs })) ?? undefined;
      }
      steps.push(doneStep);
      outcome = "completed";
      emit({ type: "step", runId, step: steps[steps.length - 1] });
      break;
    }

    const events: FrictionEvent[] = detectFriction(snapshot, persona, adapter);
    const action = chooseAction(snapshot, persona, adapter, state);
    const target_ = action.elementIndex !== null ? snapshot.elements[action.elementIndex] : null;

    const isNewScreen = snapshot.path !== lastPath;
    const { timing, cognition } = evaluateStep({
      snap: snapshot, persona, target: target_, cursor, events,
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
        (await aiObserve({ persona, journey: adapter, snapshot, events, screenshotPath: abs })) ?? undefined;
    }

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
      const failKey = stateKey(snapshot.path, target_?.selector ?? "");
      state.recentSelectors.push(failKey);
      if (state.recentSelectors.slice(-3).every((s) => s === failKey)) {
        outcome = "stuck"; abandonedAtStep = n; break;
      }
      continue;
    }

    if (target_) {
      cursor = { x: target_.bbox.x + target_.bbox.width / 2, y: target_.bbox.y + target_.bbox.height / 2 };
      const key = stateKey(snapshot.path, target_.selector);
      state.recentSelectors.push(key);
      if (action.type === "type") state.filledSelectors.add(key);
    }
  }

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
    appVersion: "external",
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

  run.findings = aggregateFindings([run], adapter, PERSONA_BY_ID, 1);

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

interface JourneyFile {
  targetId: string;
  baseUrl: string;
  journey: DiscoveredJourney;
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

  // Either a built-in target by id (manual testing, --target=demoblaze), or
  // an arbitrary one resolved from a JSON file (written by /api/runCustom
  // for a user-submitted site — avoids threading a whole journey object
  // through shell-escaped CLI args).
  const journeyFilePath = arg("journeyFile");
  let targetId: string;
  let baseUrl: string;
  let journeys: DiscoveredJourney[];

  if (journeyFilePath) {
    const file = JSON.parse(fs.readFileSync(journeyFilePath, "utf8")) as JourneyFile;
    targetId = file.targetId;
    baseUrl = file.baseUrl;
    journeys = [file.journey];
  } else {
    const target = getExternalTarget(arg("target") ?? "demoblaze");
    targetId = target.id;
    baseUrl = target.baseUrl;
    journeys = all ? target.journeys : [getJourneyOf(target, arg("journey") ?? target.journeys[0].id)];
  }

  const personas = all ? PERSONAS : [getPersona(arg("persona") ?? "harold")];

  const browser = await chromium.launch({ headless: !headed });
  let completed = 0, abandoned = 0, stuck = 0;

  try {
    for (const journey of journeys) {
      for (const persona of personas) {
        try {
          const r = await runExternalOne(browser, targetId, baseUrl, journey, persona.id, aiMode);
          if (r.outcome === "completed") completed++;
          else if (r.outcome === "abandoned") abandoned++;
          else stuck++;
          log(`${r.id}: ${r.outcome} in ${r.summary.totalSteps} steps, ${r.summary.patienceRemainingPct}% patience left, ${r.findings.length} findings`);
        } catch (err: any) {
          emit({ type: "error", message: `${targetId}/${journey.id}/${persona.id}: ${err?.message ?? err}` });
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
