import type { DiscoveredJourney, ExternalTarget } from "../lib/types";

/* ============================================================================
   Built-in external target(s) — real, live, third-party sites the agent can
   also drive, as a pinned example of the same mechanism a user exercises
   through /external's "bring your own site" form. Not folded into the v1/v2
   compare machinery: that system assumes exactly two versions of the SAME
   app being A/B'd, and an external site has no "before/after" of our own.
   See HANDOFF.md section 5 and README.md's "External targets" section for
   the full reasoning.

   Every journey here (built-in or user-submitted — see lib/userTargets.ts)
   shares one shape: an ordered list of stages, each identified by a URL
   substring and/or a visible-text snippet, checked generically by
   agent/genericChecks.ts. No CSS selectors, no per-target special-casing.
   ========================================================================== */

export const EXTERNAL_TARGETS: ExternalTarget[] = [
  {
    id: "demoblaze",
    name: "Demoblaze",
    baseUrl: "https://www.demoblaze.com",
    kind: "builtin",
    note:
      "A public site built for test-automation practice — free to hit, no login wall for " +
      "browsing, no real purchase ever completes. A pinned example: nobody can accuse us of " +
      "rigging the fixtures here, and submitting it yourself through the form above would " +
      "produce the same journey this one was hand-verified against.",
    journeys: [
      {
        id: "purchase",
        name: "Buy a product",
        description:
          "Land on the catalogue, open a product, add it to the cart and place an order " +
          "through the checkout modal.",
        criticality: 1.0,
        startPath: "/index.html",
        goal: "Submit the order form in the Purchase modal and see the confirmation.",
        optimalSteps: 5,
        confirmed: true,
        stages: [
          { id: "browse", label: "Catalogue", urlContains: "index.html" },
          { id: "product", label: "Product", urlContains: "prod.html" },
          { id: "cart", label: "Cart", urlContains: "cart.html" },
          // Only appears in visible text once the order modal is actually
          // open (innerText excludes the CSS-hidden modal until then).
          { id: "order-form", label: "Order form", textContains: "credit card" },
          { id: "confirmed", label: "Confirmed", textContains: "thank you for your purchase" },
        ],
      },
    ],
  },
];

export function getExternalTarget(id: string): ExternalTarget {
  const t = EXTERNAL_TARGETS.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown external target: ${id}`);
  return t;
}

export function getJourneyOf(target: ExternalTarget, id: string): DiscoveredJourney {
  const j = target.journeys.find((x) => x.id === id);
  if (!j) throw new Error(`Unknown journey: ${id} (target ${target.id})`);
  return j;
}

/** Find a journey by its stored runId's journeyId, across the built-in targets only
    (used by the replay page as a fallback after checking user targets). */
export function findBuiltinJourney(journeyId: string): DiscoveredJourney | null {
  for (const t of EXTERNAL_TARGETS) {
    const j = t.journeys.find((x) => x.id === journeyId);
    if (j) return j;
  }
  return null;
}
