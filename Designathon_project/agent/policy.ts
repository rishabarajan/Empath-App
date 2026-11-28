import type { AgentAction, ElementSnapshot, Journey, PageSnapshot, Persona } from "../lib/types";

/* ============================================================================
   Action selection.

   The default engine is heuristic and deterministic: it scores every visible
   control for how likely it is to advance the stated goal, fills required
   inputs before submitting, and refuses to repeat an action that did nothing.

   `policy.ts` is the single seam where a language model plugs in. With
   ANTHROPIC_API_KEY set, chooseAction defers to the model and the rest of the
   pipeline is unchanged — see selectWithClaude below.
   ========================================================================== */

const INTENT: Record<string, string[]> = {
  checkout: [
    "place order", "purchase", "pay", "checkout", "remit", "finalise", "finalize",
    "add to basket", "add to cart", "provision to basket",
    "continue to payment", "continue", "proceed", "next", "review",
    // Listed after "add to cart"/"add to basket" so those still win on the
    // product page; this only picks up a standalone nav link like "Cart".
    "cart", "basket",
  ],
  signup: ["create account", "sign up", "register", "submit", "continue", "next"],
  "find-returns": [
    "shipping & returns", "shipping and returns", "return policy", "returns",
    "help centre", "help", "faq", "support",
  ],
};

/** Plausible values keyed by what the field appears to be asking for. */
const FIELD_VALUES: { match: RegExp; value: string }[] = [
  { match: /e-?mail/i, value: "test.user@example.com" },
  { match: /password|credential/i, value: "correcthorsebattery" },
  { match: /full ?name|^name$/i, value: "Test User" },
  { match: /address/i, value: "12 Example Street, London, E1 6AN" },
  { match: /card|pan|number/i, value: "4242424242424242" },
  { match: /exp/i, value: "12/29" },
  { match: /cvv|cvc|security/i, value: "123" },
  { match: /post|zip/i, value: "E1 6AN" },
  { match: /phone|tel/i, value: "07700900123" },
];

export function valueFor(el: ElementSnapshot): string {
  const key = `${el.accessibleName} ${el.placeholder ?? ""} ${el.selector}`;
  for (const { match, value } of FIELD_VALUES) if (match.test(key)) return value;
  return "Test input";
}

export function isTextInput(el: ElementSnapshot) {
  return el.visible && !el.disabled && ["textbox", "combobox"].includes(el.role);
}

/** How strongly a control looks like it advances this journey. */
function scoreForward(el: ElementSnapshot, journey: Journey, snap: PageSnapshot): number {
  if (!el.visible || el.disabled || el.ariaHidden) return -1;
  if (!["button", "link"].includes(el.role)) return -1;

  const name = el.accessibleName.trim().toLowerCase();
  const href = (el.href ?? "").toLowerCase();
  let score = 0;

  const keywords = INTENT[journey.id] ?? [];
  for (let i = 0; i < keywords.length; i++) {
    if (name.includes(keywords[i])) {
      score += 100 - i * 3;
      break;
    }
  }

  // Destination-based scoring: a link that moves deeper into the funnel wins.
  const stageRank = journey.stages.findIndex((s) => snap.path.includes(s.pathContains));
  if (href) {
    const targetRank = journey.stages.findIndex((s) => s.pathContains !== "/" && href.includes(s.pathContains));
    if (targetRank > stageRank) score += 60 + targetRank * 4;
    if (/\/product\//.test(href) && snap.path.match(/\/demo\/v[12]\/?$/)) score += 85;
    // demoblaze's per-product URL shape (prod.html?idp_=N) — same idea as the
    // rule above, for a target whose product links don't live under /product/.
    if (/\bidp_=\d+/.test(href)) score += 85;
    if (/signup/.test(href) && journey.id === "signup") score += 70;
  }

  // Submit buttons inside a form are the natural next move.
  if (el.tag === "button" && el.role === "button" && !href) score += 22;
  // Larger controls read as primary.
  score += Math.min(14, el.bbox.width / 22);
  // Navigation chrome and escape hatches are not progress.
  if (/^(shop|account|back|cancel|close|basket|search|discount|have a discount)/.test(name)) score -= 70;
  // Catalogue pagination, exactly — our own store never labels a
  // forward-progress control just "Next"/"Previous", so this is safe.
  if (/^(next|previous)$/.test(name)) score -= 70;
  if (href && /\/demo\/v[12]\/?$/.test(href)) score -= 55;

  return score;
}

export interface PolicyState {
  /** Keys are `path|selector` — the same "Continue" button on three
      different screens is three different controls, not one being hammered. */
  recentSelectors: string[];
  filledSelectors: Set<string>;
}

export const stateKey = (path: string, selector: string) => `${path}|${selector}`;

export function chooseAction(
  snap: PageSnapshot,
  persona: Persona,
  journey: Journey,
  state: PolicyState,
): AgentAction {
  // 1. Fill any visible, empty, REQUIRED text input before trying to submit.
  // Optional on-page extras (a review box, a search field, a promo code) are
  // deliberately not swept up here — they're not on the path to any goal, so
  // a persona ignores them exactly as a real user skimming for the next step
  // would, and forward-action scoring below gets to make the actual choice.
  const emptyInputs = snap.elements
    .filter(isTextInput)
    .filter((el) => el.required)
    .filter((el) => !state.filledSelectors.has(stateKey(snap.path, el.selector)))
    .filter((el) => !/promo|discount|search/i.test(`${el.accessibleName} ${el.selector}`));

  if (emptyInputs.length > 0) {
    const el = emptyInputs[0];
    const value = valueFor(el);
    return {
      type: "type",
      elementIndex: el.index,
      targetLabel: el.accessibleName || el.placeholder || el.selector,
      value,
      rationale: `Field "${el.accessibleName || el.placeholder || "unlabelled"}" is empty and required to progress.`,
    };
  }

  // 2. Otherwise pick the highest-scoring forward control.
  const ranked = snap.elements
    .map((el) => ({ el, score: scoreForward(el, journey, snap) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);

  // Avoid hammering a control that has already failed to change the page.
  const fresh = ranked.filter(
    (r) =>
      state.recentSelectors.filter((s) => s === stateKey(snap.path, r.el.selector)).length < 2,
  );
  const pick = (fresh[0] ?? ranked[0])?.el;

  if (!pick) {
    return {
      type: "giveup",
      elementIndex: null,
      targetLabel: "",
      rationale: "No control on this screen appears to advance the goal.",
    };
  }

  return {
    type: "click",
    elementIndex: pick.index,
    targetLabel: pick.accessibleName || pick.role,
    rationale: `"${pick.accessibleName || pick.role}" is the strongest forward action towards: ${journey.goal}`,
  };
}

/* ----------------------------------------------------------------------------
   Optional LLM engine. Unused unless ANTHROPIC_API_KEY is present; the
   heuristic engine above is the product and runs fully offline.
---------------------------------------------------------------------------- */
export const llmAvailable = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function selectWithClaude(
  snap: PageSnapshot,
  persona: Persona,
  journey: Journey,
  state: PolicyState,
): Promise<AgentAction> {
  // Deliberately not wired to a network call in the offline build. The shape
  // of this function is the integration contract: same inputs, same output.
  return chooseAction(snap, persona, journey, state);
}
