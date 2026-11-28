import type {
  CognitiveState,
  ElementSnapshot,
  FrictionEvent,
  PageSnapshot,
  Persona,
  StepTiming,
} from "../lib/types";

/* ============================================================================
   The cognitive model.

   Three established HCI laws plus a working-memory budget. All of it is
   arithmetic over measured page properties — no language model is consulted,
   so a run is fully reproducible.

     Fitts   MT = a + b * log2(2D / W)      motor acquisition time
     Hick    RT = b * log2(n + 1)           decision time over n choices
     Reading t  = words / wpm               comprehension time

   Persona ability scores shift the constants, which is what makes the same
   screen cost Alex 2 seconds and Harold 14.
   ========================================================================== */

const FITTS_A = 180;   // ms — reaction/initiation constant
const FITTS_B = 155;   // ms per bit of index of difficulty
const HICK_B  = 165;   // ms per bit of choice entropy

/** Fitts: time to move to and acquire a target. */
export function acquisitionTime(
  target: ElementSnapshot | null,
  fromPoint: { x: number; y: number },
  persona: Persona,
): Pick<StepTiming, "actMs" | "fittsBits" | "travelPx" | "targetWidthPx" | "effectiveWidthPx"> {
  if (!target) {
    return { actMs: 220, fittsBits: 0, travelPx: 0, targetWidthPx: 0, effectiveWidthPx: 0 };
  }
  const cx = target.bbox.x + target.bbox.width / 2;
  const cy = target.bbox.y + target.bbox.height / 2;
  const distance = Math.max(12, Math.hypot(cx - fromPoint.x, cy - fromPoint.y));
  const rawWidth = Math.max(4, Math.min(target.bbox.width, target.bbox.height));

  // A tremor means the usable centre of the target is smaller than it looks;
  // reduced vision means part of the effort is finding it at all.
  const motorShrink = 0.35 + 0.65 * persona.abilities.motor;
  const visionShrink = 0.6 + 0.4 * persona.abilities.vision;
  const effectiveWidth = Math.max(3, rawWidth * motorShrink * visionShrink);

  const bits = Math.max(0, Math.log2((2 * distance) / effectiveWidth));
  const b = FITTS_B / Math.max(0.3, persona.abilities.motor);
  const actMs = Math.round(FITTS_A + b * bits);

  return {
    actMs,
    fittsBits: Math.round(bits * 100) / 100,
    travelPx: Math.round(distance),
    targetWidthPx: Math.round(rawWidth),
    effectiveWidthPx: Math.round(effectiveWidth),
  };
}

/** Hick: time to choose among the visible options. */
export function decisionTime(choiceCount: number, persona: Persona) {
  const bits = Math.log2(Math.max(1, choiceCount) + 1);
  const b = HICK_B / Math.max(0.4, persona.abilities.cognition);
  // Cautious people deliberate longer before committing.
  const caution = 1 + persona.behavior.riskAversion * 0.8;
  return { decideMs: Math.round(b * bits * caution), hickBits: Math.round(bits * 100) / 100 };
}

/** Reading/scanning time, with a penalty for vocabulary above the persona level. */
export function readingTime(snap: PageSnapshot, persona: Persona): number {
  // Confident users skim; cautious users read most of the screen.
  const scanFraction = 0.15 + 0.65 * persona.behavior.riskAversion;
  const words = snap.textStats.wordCount * scanFraction;
  const base = (words / Math.max(60, persona.behavior.readingWpm)) * 60000;

  // Each unfamiliar word costs a mental lookup.
  const lookupCost = persona.abilities.literacy < 0.7 ? 850 : 260;
  const vocab = Math.min(snap.textStats.hardWords.length, 12) * lookupCost * (1 - persona.abilities.literacy);

  // Screen readers are linear: everything before the target is traversed.
  const srPenalty = persona.perception.screenReader ? snap.interactiveCount * 420 : 0;

  return Math.round(base + vocab + srPenalty);
}

/** Working-memory load imposed by this screen. */
export function cognitiveLoad(snap: PageSnapshot, persona: Persona) {
  const forwardActions = snap.elements.filter(
    (e) => e.visible && e.isInteractive && ["button", "link"].includes(e.role),
  ).length;

  const breakdown = {
    elements: Math.round(snap.interactiveCount * 0.26 * 10) / 10,
    textDensity: Math.round((snap.textStats.wordCount / 55) * 10) / 10,
    readingGrade: Math.round(Math.max(0, snap.textStats.fleschKincaidGrade - 8) * 0.42 * 10) / 10,
    novelTerms:
      Math.round((snap.textStats.jargonTerms.length * 0.55 + Math.min(snap.textStats.hardWords.length, 10) * 0.22) * 10) / 10,
    branches: Math.round(forwardActions * 0.48 * 10) / 10,
  };

  const raw = Object.values(breakdown).reduce((a, b) => a + b, 0);
  // Unfamiliarity with software makes the same screen heavier.
  const load = Math.round(raw * (1 + (1 - persona.abilities.techSavvy) * 0.5) * 10) / 10;
  return { load, breakdown };
}

/** Extra patience burned by the friction actually present on this screen. */
export function frictionPenaltyMs(events: FrictionEvent[], persona: Persona): number {
  let penalty = 0;
  for (const e of events) {
    switch (e.rule) {
      case "unclear-error":
        penalty += 5200 * (0.5 + persona.behavior.riskAversion); break;
      case "dead-end":
        penalty += 9000; break;
      case "focus-trap":
        penalty += persona.perception.keyboardOnly ? 11000 : 900; break;
      case "looks-disabled":
        penalty += 4600 * (0.6 + persona.behavior.riskAversion); break;
      case "low-contrast":
        penalty += 1500 * (1 - persona.abilities.vision); break;
      case "missing-accessible-name":
        penalty += persona.perception.screenReader ? 3800 : 500; break;
      case "tiny-target":
        penalty += 1400 * (1 - persona.abilities.motor); break;
      case "placeholder-as-label":
        penalty += 900; break;
      case "ambiguous-cta":
        penalty += 1300 * persona.behavior.riskAversion; break;
      case "hover-only-content":
        penalty += persona.perception.isMobile || persona.perception.keyboardOnly ? 2600 : 400; break;
      case "no-error-summary":
        penalty += persona.perception.screenReader ? 6500 : 1200; break;
      default:
        penalty += 350 * e.weight;
    }
  }
  return Math.round(penalty);
}

export function evaluateStep(args: {
  snap: PageSnapshot;
  persona: Persona;
  target: ElementSnapshot | null;
  cursor: { x: number; y: number };
  events: FrictionEvent[];
  patienceBefore: number;
  consecutiveConfusion: number;
  isNewScreen: boolean;
}): { timing: StepTiming; cognition: CognitiveState } {
  const { snap, persona, target, cursor, events, patienceBefore, consecutiveConfusion, isNewScreen } = args;

  // A screen is read once. Subsequent actions on the same screen cost only
  // a short re-orientation glance, not another full read.
  const REORIENT = 0.18;
  const readMs = Math.round(readingTime(snap, persona) * (isNewScreen ? 1 : REORIENT));
  const { decideMs, hickBits } = decisionTime(snap.interactiveCount, persona);
  const act = acquisitionTime(target, cursor, persona);
  const penalty = frictionPenaltyMs(events, persona);

  const { load, breakdown } = cognitiveLoad(snap, persona);
  const capacity = persona.behavior.cognitiveCapacity;
  const overloadBy = Math.round(Math.max(0, load - capacity) * 10) / 10;
  const confused = overloadBy > 0;

  const totalMs = readMs + decideMs + act.actMs + penalty;
  // Frustration compounds: the same delay feels longer once things go wrong.
  const multiplier = confused ? persona.behavior.frustrationMultiplier : 1;
  const spend = Math.round(totalMs * multiplier);
  const patienceAfter = Math.max(0, patienceBefore - spend);

  return {
    timing: {
      readMs,
      decideMs,
      actMs: act.actMs,
      totalMs,
      fittsBits: act.fittsBits,
      hickBits,
      travelPx: act.travelPx,
      targetWidthPx: act.targetWidthPx,
      effectiveWidthPx: act.effectiveWidthPx,
    },
    cognition: {
      load,
      capacity,
      overloadBy,
      confused,
      // Confusion accrues once per screen. Filling three fields on one
      // confusing form is one confusing screen, not three.
      consecutiveConfusion: !isNewScreen
        ? consecutiveConfusion
        : confused
          ? consecutiveConfusion + 1
          : 0,
      patienceBefore,
      patienceAfter,
      patiencePct: Math.round((patienceAfter / persona.behavior.patienceBudgetMs) * 100),
      loadBreakdown: breakdown,
    },
  };
}
