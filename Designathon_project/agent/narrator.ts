import type {
  AgentAction,
  CognitiveState,
  FrictionEvent,
  PageSnapshot,
  Persona,
  StepRecord,
  StepTiming,
} from "../lib/types";

/* ============================================================================
   Narration.

   Turns measured signals into readable prose in the persona voice. Every
   sentence is seeded by a number the engine actually computed, so the replay
   commentary is traceable back to evidence rather than invented.
   ========================================================================== */

const RULE_PRIORITY = [
  "dead-end", "focus-trap", "unclear-error", "looks-disabled",
  "missing-accessible-name", "no-error-summary", "low-contrast",
  "tiny-target", "hover-only-content", "placeholder-as-label",
  "ambiguous-cta", "jargon-above-level", "vocabulary-above-cefr",
  "unmarked-required", "invisible-focus", "reading-level-too-high",
];

export function dominantEvent(events: FrictionEvent[]): FrictionEvent | null {
  if (events.length === 0) return null;
  const ranked = [...events].sort((a, b) => {
    const ai = RULE_PRIORITY.indexOf(a.rule);
    const bi = RULE_PRIORITY.indexOf(b.rule);
    const an = ai === -1 ? 99 : ai;
    const bn = bi === -1 ? 99 : bi;
    if (an !== bn) return an - bn;
    return b.weight - a.weight;
  });
  return ranked[0];
}

export function feelingFor(cog: CognitiveState, events: FrictionEvent[]): StepRecord["feeling"] {
  if (cog.patiencePct <= 0) return "defeated";
  if (cog.patiencePct < 22) return "frustrated";
  if (cog.confused) return "confused";
  if (events.some((e) => ["unclear-error", "dead-end", "focus-trap"].includes(e.rule))) return "frustrated";
  if (events.length >= 3) return "hesitant";
  if (cog.patiencePct > 75) return "focused";
  return "calm";
}

export function confidenceFor(cog: CognitiveState, events: FrictionEvent[]): number {
  let c = 0.9;
  c -= Math.min(0.5, cog.overloadBy * 0.07);
  c -= Math.min(0.35, events.length * 0.05);
  if (events.some((e) => e.rule === "ambiguous-cta")) c -= 0.12;
  if (events.some((e) => e.rule === "unclear-error")) c -= 0.2;
  return Math.max(0.05, Math.round(c * 100) / 100);
}

/** The persona inner monologue for one step. */
export function narrateStep(args: {
  persona: Persona;
  snap: PageSnapshot;
  action: AgentAction;
  timing: StepTiming;
  cognition: CognitiveState;
  events: FrictionEvent[];
}): string {
  const { persona, snap, action, timing, cognition, events } = args;
  const dom = dominantEvent(events);
  const secs = (timing.totalMs / 1000).toFixed(1);
  const parts: string[] = [];

  // What the persona is doing and how long it cost them.
  if (action.type === "type") {
    parts.push(`Filling in "${action.targetLabel}".`);
  } else if (action.type === "click") {
    parts.push(`Going for "${action.targetLabel}".`);
  } else if (action.type === "giveup") {
    parts.push(`Nothing here moves me forward.`);
  }

  // The dominant obstacle, described with its measurement.
  if (dom) {
    switch (dom.rule) {
      case "low-contrast":
        parts.push(
          `The control sits at ${dom.measured}:1 contrast — ${persona.perception.contrastMultiplier < 1 ? `about ${(Number(dom.measured) * persona.perception.contrastMultiplier).toFixed(1)}:1 as I see it. ` : ""}I have to hunt for it.`,
        );
        break;
      case "tiny-target":
        parts.push(`The target is only ${dom.measured}px; I need about ${dom.threshold}px. ${timing.actMs}ms just to land on it.`);
        break;
      case "unclear-error":
        parts.push(`It says "${String(dom.measured).slice(0, 55)}". That tells me nothing I can act on.`);
        break;
      case "missing-accessible-name": {
        const role = snap.elements[dom.elementIndex ?? 0]?.role ?? "control";
        parts.push(
          persona.perception.screenReader
            ? `My screen reader announces this as an unnamed ${role}. I cannot tell what it does without activating it.`
            : `This ${role} is just an icon with no label. I am guessing at what it does.`,
        );
        break;
      }
      case "focus-trap":
        parts.push(`Tab keeps cycling inside this dialog and never reaches a way out.`);
        break;
      case "looks-disabled":
        parts.push(`This button looks switched off. I assume the page is blocked.`);
        break;
      case "placeholder-as-label":
        parts.push(`The label vanished as soon as I started typing. I am no longer sure what this field wanted.`);
        break;
      case "hover-only-content":
        parts.push(`The delivery timing is hidden behind a hover. On this device I simply cannot reach it.`);
        break;
      case "ambiguous-cta":
        parts.push(`"${dom.measured}" does not tell me whether I am about to be charged.`);
        break;
      case "jargon-above-level":
        parts.push(`Words like "${String(dom.measured).split(",")[0]}" stop me. I have to work out what is being asked.`);
        break;
      case "vocabulary-above-cefr":
        parts.push(`${dom.measured} words here are above my reading level. I am re-reading.`);
        break;
      case "no-error-summary":
        parts.push(`Something failed but nothing was announced. I only noticed because the page did not move.`);
        break;
      case "dead-end":
        parts.push(`There is no labelled way forward from this screen.`);
        break;
      default:
        parts.push(dom.message);
    }
  }

  // Cognitive and patience state.
  if (cognition.confused) {
    parts.push(
      `This screen is carrying ${cognition.load} units of load against the ${cognition.capacity} I can hold — ${cognition.overloadBy} over.`,
    );
  }
  parts.push(`${secs}s spent; ${cognition.patiencePct}% patience left.`);

  return parts.join(" ");
}

/** A short quotable line, used on finding cards. */
export function quoteFor(persona: Persona, event: FrictionEvent, cog: CognitiveState): string {
  if (cog.patiencePct <= 0) return persona.voice.quotes.blocked;
  switch (event.rule) {
    case "dead-end":
    case "focus-trap":
    case "unclear-error":
    case "looks-disabled":
      return persona.voice.quotes.blocked;
    case "tiny-target":
    case "reading-level-too-high":
      return persona.voice.quotes.slow;
    default:
      return persona.voice.quotes.confused;
  }
}

/** Why this matters, written for the UX lead reading the report. */
export function explainFinding(
  event: FrictionEvent,
  personas: Persona[],
  causedAbandonment: boolean,
): string {
  const who = personas.map((p) => p.name.split(" ")[0]).join(", ");
  const scope =
    personas.length === 1
      ? `Hit by ${who} only, which makes it a targeted accessibility gap rather than a universal one.`
      : `Hit by ${personas.length} of the simulated personas (${who}), so it is a broad problem rather than an edge case.`;
  const consequence = causedAbandonment
    ? " This is the step at which a persona ran out of patience and abandoned the journey."
    : "";
  return `${event.message} ${scope}${consequence}`;
}
