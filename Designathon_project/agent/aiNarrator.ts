import type { FrictionEvent, Journey, PageSnapshot, Persona } from "../lib/types";
import { visionCritique } from "./llm";

/* ============================================================================
   The actual "vision model" integration point the brief asks for.

   Purely additive: called once per step, after the deterministic detectors
   have already run, so the model is asked to ADD something a human would
   notice — not to re-derive what the rules already found (that would be
   redundant and, on a free-tier quota, wasteful). If it can't run (no key,
   network error, timeout, bad response) the caller just gets null back and
   the step's `aiInsight` field stays unset — nothing else in the pipeline
   changes. See agent/llm.ts for the provider-agnostic client this calls.
   ========================================================================== */

export async function aiObserve(args: {
  persona: Persona;
  journey: Journey;
  snapshot: PageSnapshot;
  events: FrictionEvent[];
  screenshotPath: string;
}): Promise<string | null> {
  const { persona, journey, snapshot, events, screenshotPath } = args;

  const already = events.slice(0, 3).map((e) => e.rule).join(", ") || "nothing yet";

  const prompt = [
    `You are watching a screenshot from a usability test.`,
    `Persona: ${persona.name}, ${persona.archetype} (${persona.tagline}).`,
    `They are trying to: ${journey.goal}`,
    `Page: ${snapshot.title || snapshot.path}`,
    `A rule-based checker already flagged: ${already}.`,
    `In ONE short sentence (under 160 characters), say what a real user like `,
    `this persona would notice or struggle with on THIS screen that the rules `,
    `above might have missed. Be concrete and specific to what's visible. `,
    `No preamble, no persona name, just the observation.`,
  ].join(" ");

  const reply = await visionCritique(prompt, screenshotPath);
  if (!reply) return null;
  return reply.length > 220 ? `${reply.slice(0, 217)}...` : reply;
}
