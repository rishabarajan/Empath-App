import type { Journey } from "@/lib/types";

/* ============================================================================
   Journey definitions. Paths are version-agnostic: the agent substitutes
   /demo/v1 or /demo/v2 at run time.
   ========================================================================== */

export const JOURNEYS: Journey[] = [
  {
    id: "checkout",
    name: "Buy a product",
    description:
      "Land on the store, open a product, add it to the basket and complete payment.",
    criticality: 1.0,
    startPath: "/",
    goal: "Reach the order confirmation screen with the item purchased.",
    optimalSteps: 4,
    successPathContains: "/confirmation",
    stages: [
      { id: "browse", label: "Browse", pathContains: "/" },
      { id: "product", label: "Product", pathContains: "/product" },
      { id: "cart", label: "Basket", pathContains: "/cart" },
      { id: "details", label: "Details", pathContains: "/checkout/details" },
      { id: "shipping", label: "Shipping", pathContains: "/checkout/shipping" },
      { id: "payment", label: "Payment", pathContains: "/checkout/payment" },
      { id: "review", label: "Review", pathContains: "/checkout/review" },
      { id: "confirmation", label: "Confirmed", pathContains: "/confirmation" },
    ],
  },
  {
    id: "signup",
    name: "Create an account",
    description: "Register a new account from the sign-up form and reach the welcome screen.",
    criticality: 0.75,
    startPath: "/signup",
    goal: "Reach the welcome screen with an account created.",
    optimalSteps: 3,
    successPathContains: "/welcome",
    stages: [
      { id: "form", label: "Sign-up form", pathContains: "/signup" },
      { id: "verify", label: "Verify", pathContains: "/verify" },
      { id: "welcome", label: "Welcome", pathContains: "/welcome" },
    ],
  },
  {
    id: "find-returns",
    name: "Find the return policy",
    description:
      "A content/findability journey, not a transactional one: starting from the homepage, " +
      "locate and read how returns work.",
    criticality: 0.6,
    startPath: "/",
    goal: "Reach the Shipping & Returns page and find the returns policy.",
    optimalSteps: 2,
    successPathContains: "/shipping-returns",
    stages: [
      { id: "browse", label: "Browse", pathContains: "/" },
      { id: "help", label: "Help", pathContains: "/help" },
      { id: "shipping-returns", label: "Shipping & Returns", pathContains: "/shipping-returns" },
    ],
  },
];

export const JOURNEY_BY_ID: Record<string, Journey> = Object.fromEntries(
  JOURNEYS.map((j) => [j.id, j]),
);

export function getJourney(id: string): Journey {
  const j = JOURNEY_BY_ID[id];
  if (!j) throw new Error(`Unknown journey: ${id}`);
  return j;
}

/** Which funnel stage a URL path belongs to. Most specific match wins. */
export function stageForPath(journey: Journey, path: string): string {
  let best = journey.stages[0]?.id ?? "unknown";
  let bestLen = -1;
  for (const s of journey.stages) {
    if (path.includes(s.pathContains) && s.pathContains.length > bestLen) {
      best = s.id;
      bestLen = s.pathContains.length;
    }
  }
  return best;
}
