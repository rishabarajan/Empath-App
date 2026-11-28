# Empath — AI Persona-Based UX Testing Agent

*Feels your app before your users do.*

Empath drives a real browser as five simulated users — a power user, a first-time mobile
visitor, a non-native English reader, an older adult with a hand tremor, and a screen-reader
user — and reports where each of them struggled, why, and what it would cost to fix.

---

## The thesis

The obvious way to build this is to screenshot a page, hand it to a vision model, and ask
"what's confusing here?", with the model's own opinion deciding severity and what to click next.
We deliberately did not make *that* the core engine.

**Empath is not an LLM wrapper. It is a cognitive model, with a real, optional Gen AI layer
on top — see "Where Gen AI fits" below.**

Each persona is simulated using computable HCI science:

| Model | Used for | Formula |
|---|---|---|
| **Fitts's law** | Time to move to and hit a control | `MT = a + b·log₂(2D / W)` |
| **Hick's law** | Time to choose among the options on screen | `RT = b·log₂(n + 1)` |
| **Reading model** | Comprehension time, with a lookup cost per unfamiliar word | `t = words / wpm` |
| **WCAG contrast** | Relative-luminance contrast ratio | `(L₁ + 0.05) / (L₂ + 0.05)` |
| **Flesch-Kincaid** | Reading grade of on-screen copy | standard |
| **Load vs capacity** | Working memory a screen demands vs what the persona has | weighted sum |

Ability scores are not decoration — they are inputs. A tremor shrinks the *effective* target
width in Fitts's law. Low literacy adds a mental-lookup cost per word above the persona's CEFR
level. A screen reader makes the page linear, so every control before the target is traversed.

Every step spends from a **patience budget**. When it reaches zero the persona **abandons**,
and we record exactly where. Abandonment is therefore *derived from a model*, not asserted by
a language model.

**This means runs are reproducible.** Same input, same report, every time — verified
byte-identical across repeated runs, *against our own demo store*. That claim is scoped
deliberately: it depends on the page under test being otherwise static between runs, which we
control for `/demo/v1` and `/demo/v2` but cannot promise for a live third-party site that can
change between the moment we wrote this and the moment you run it — see **External targets**
below.

### Where Gen AI fits — real, wired, off by default

The brief asks for browser automation **combined with an LLM or vision model**. We take that
seriously, but not at the cost of the thing that actually makes this reliable enough to demo:
determinism. So the integration is real, genuinely callable, and strictly *additive* — on by an
explicit flag, never load-bearing for the core pipeline.

**✨ Gen AI vision critique** (`agent/aiNarrator.ts` → `agent/llm.ts`): once enabled, after each
step's screenshot is captured, it is sent to a real vision model (provider-agnostic — defaults to
Google Gemini's free tier, see `.env.example`) alongside the persona's goal and a one-line summary
of what the deterministic detectors already found, and asked for one short sentence on what a real
user would notice that the rules might have missed. The reply is attached to that step as
`aiInsight` and rendered, clearly labeled "✨ AI:", next to (never instead of) the deterministic
narration — in `/live` while a run streams, and in `/replay/<runId>` for any stored run that has it.

- **Off by default.** No `EMPATH_LLM_API_KEY` set → zero network calls, zero behavior change —
  the committed seed runs below were generated this way, and still are.
- **Toggle it**: the simplified dashboard's one-button Test flow doesn't expose this (see
  "Simple by design" below) — run `npm run agent -- --ai ...` from the CLI, which logs whether a
  key is actually configured before it starts.
- **Fails safe, always.** Any missing key, network error, timeout (12s) or malformed response
  resolves to `null` — the run completes exactly as it would without the flag. Verified: running
  with `--ai` and no key, and with `--ai` and a deliberately invalid key, both produce
  byte-identical `run.json` summaries to the same run without `--ai` at all (see "Verifying it
  for yourself" below).
- Severity, findings, replay, triage, export — none of it reads `aiInsight`. It is commentary,
  not a scoring input, so the pitch's core determinism claim is unaffected by whether this is on.

`agent/policy.ts` additionally keeps its own smaller seam (`selectWithClaude`) for an LLM to
*choose the next action* rather than just comment on the screen — unwired in this build; the
heuristic policy is what drives every run, AI mode included.

---

## Quickstart

```bash
npm install
npx playwright install chromium
npm run dev          # demo app + dashboard on http://localhost:3000
```

Then open <http://localhost:3000> and press **Run test**. The dashboard starts genuinely empty —
nothing is tested until you ask for it, and pressing it is the only thing that populates
anything. It drives a real browser through all 5 personas × 3 journeys × both versions (30 runs)
against the bundled demo store (`/demo/v1` / `/demo/v2`) only, live, streaming each result as it
finishes; once it's done, **Results** has the comparison and **Review** has every finding to
triage.

### Simple by design

The dashboard is deliberately three tabs — **Test**, **Results**, **Review** — and nothing else.
A few capabilities built in earlier iterations are real and still fully working, just not part of
this simplified flow, reachable directly by URL rather than from the nav bar:

| Capability | Where | Why it's not in the nav |
|---|---|---|
| Watching one run step-by-step live | `/live` | Test already shows every run happening; this is the same engine at finer-grained detail, for debugging/demoing rather than everyday use |
| Persona reference (ability scores, voice) | `/personas` | Folded into a one-line summary under "About the personas" on Test; the full detail is still here if you want it |
| Testing an arbitrary external URL | `/external` | A separate, explicitly-scoped feature — see "External targets" below. "Test" always means our own demo store |
| Gen AI vision critique | CLI only — `--ai` flag, see above | Adds a real network dependency and a few seconds per step; off the simplified path so the default experience stays instant and offline |

For offline/CI use, or to regenerate the exact fixtures the dashboard would otherwise need you to
press a button for, `npm run seed` does the same 30 runs non-interactively:

```bash
npm run seed         # 30 runs (5 personas × 3 journeys × 2 versions), written to public/runs/
```

Single run:

```bash
npm run agent -- --persona=harold --journey=checkout --version=v1
npm run agent -- --persona=priya --journey=checkout --version=v2 --headed
```

---

## What it does

| Capability | Where |
|---|---|
| One-button test run, live, against our own demo store | `/` (Test) |
| Real browser automation of checkout, sign-up and a content journey | `agent/run.ts` (Playwright) |
| Friction detection: dead ends, unclear errors, step bloat, vague CTAs | `agent/detectors.ts` |
| Accessibility: contrast, labels, keyboard traversal, focus traps, target size | same, plus `axe-core` |
| Step-by-step replay with screenshots | `/replay/<runId>` |
| v1 ↔ v2 comparison, ranked findings, abandonment funnel | `/results` |
| Human review and acceptance | `/triage` (Review) |
| Jira CSV / JSON export | `/api/export` |
| Persona library with goals, abilities and behaviour | `/personas` (not in nav, see "Simple by design") |
| Live, step-by-step view of one run as it happens | `/live` (not in nav) |
| Same engine against a real, live external site | `/external` (not in nav, see below) |

### Beyond the brief

- **Empathy Lens** — view any captured screen *as the persona perceives it*: blur and contrast
  loss for low vision, a protanopia colour matrix, and a linear screen-reader transcript that
  shows unnamed controls announcing as blank.
- **Persona disagreement** — the delta is the insight. Alex clears the basket in 3.6s; Harold
  never leaves it.
- **Visible severity rubric** — the five weighted terms are rendered on every finding, so a
  reviewer can audit the ranking instead of trusting it.
- **Reviewer overrides** persist to `data/triage.json` and drive the export.

---

## Results on the bundled demo store

`/demo/v1` ships 15 deliberately planted UX defects, reused across every page through the same
flag-gated primitives (`Cta`/`Field`/`ErrorSummary` in `app/demo/[v]/ui.tsx`) rather than one-off
per-page hacks — the same real defect shows up sitewide in v1 and is fixed sitewide in v2, which
is also just how design-system bugs behave in practice. `/demo/v2` fixes 10, keeps 5, and
introduces 1 regression — so the comparison shows *Fixed / Still broken / New* rather than an
unconvincing all-green diff.

The store itself grew well beyond the original 3-product, 2-page fixture: 9 products across 3
categories, search, reviews, a login + account dashboard, and Help / Shipping & Returns / About
content pages — see **"A fuller storefront"** below. The agent now tests **3 journeys**
(checkout, sign-up, and a new content/findability journey) across 5 personas × 2 versions = 30
seed runs.

| | v1 | v2 |
|---|---|---|
| Overall completion | **8 / 15 (53%)** | **11 / 15 (73%)** |
| Checkout completion | 0 / 5 | 1 / 5 |
| Sign-up completion | 4 / 5 | 5 / 5 |
| Find-the-return-policy completion | 4 / 5 | 5 / 5 |
| Findings | 130 | 76 |
| Critical | 13 | 3 |
| Avg patience remaining | 17% | 44% |

Nobody completes v1 checkout outright, and only Alex — the power user — does in v2, arriving
at confirmation with 44% patience left rather than the 0% he used to scrape by on: the richer
site (more header/footer chrome, a reviews section on every product page) raises the cost floor
for *every* journey that passes through it, which is the honest cost of comparing a richer app
rather than a toy 3-product one. Harold (elderly, tremor) now gives up on the product page
itself — before he even reaches "Add to basket" — in both versions.

The planted v2 regression (an unlabelled, 22px express-checkout control) is correctly reported
as **new at the basket stage**, while the v1 header defect at the same stage is reported as
**fixed** — because fingerprints are keyed on rule + funnel stage + landmark region, not on a
DOM selector that changes whenever markup is rewritten. The comparison also surfaces a couple of
further "new" items that we did not deliberately plant (e.g. a vocabulary finding at the payment
stage) — these are genuine: different personas reach a given stage in v1 vs v2 because overall
friction differs, so the aggregate finding set at that stage can legitimately differ even with
identical markup. We report that honestly rather than filtering it out to keep the "exactly one
regression" story tidy.

---

## A fuller storefront

The original brief's minimum scope is 2-3 journeys on a simple demo app; we built a genuinely
richer one so there's more real surface for the agent to find real problems on;

- **Catalogue**: 9 products across 3 categories (Lighting, Textiles, Tableware), with category
  pages and a working search (`/demo/[v]/search`, `/category/[slug]`).
- **Reviews**: a reviews list plus a "write a review" form on every product page, including a
  genuinely new defect — a star-rating control with no accessible name in v1
  (`starRatingNoLabel`), fixed in v2.
- **Account**: a separate login page (`/login`) and a mock account dashboard (`/account`) with
  order history and a saved address — no real backend, static fixtures, fully deterministic.
- **Content**: a Help/FAQ page, a Shipping & Returns page, and an About page — the first two are
  the subject of the new 3rd journey (see below), and reuse the `jargonCopy`/`hoverOnlyShipping`
  flags already established on the checkout flow.
- **Footer**: three links whose v1 text is identically "Learn more" for three different
  destinations — a real ambiguous-link-text defect (the existing `ambiguousCta` detector, which
  we widened from buttons-only to buttons-and-links to actually catch it), fixed in v2 with
  descriptive text.

### A new, non-transactional journey: "Find the return policy"

Checkout and sign-up are both transactional. The 3rd journey is deliberately not: starting from
the homepage, find and read the Shipping & Returns page — a pure findability/content test. It's
also an honest illustration of a real limitation worth stating plainly: our heuristic policy can
use a link's `href` as a destination signal that a real screen-reader user navigating link-by-
link does not have. In v1, all three footer links read "Learn more," but their hrefs still
differ, so our simulated personas can still find the right one slightly more easily than a real
user relying on the announced text alone would — the `ambiguousCta` detector still correctly
flags the defect itself, but the step-count/patience cost in the replay understates how bad this
would be for an actual screen-reader user. We'd rather say that than quietly overstate the
agent's realism.

---

## External targets — proving it on a real, live site

The bundled demo store is ours, so a skeptic can always ask whether the defects were planted to
flatter the tool. `/external` points the same engine — unchanged detectors, cognitive model and
severity formula — at [demoblaze.com](https://www.demoblaze.com), a public site built for
test-automation practice, free to hit with no login wall and no real purchase ever completing.

```bash
npm run agent:external -- --persona=harold --journey=purchase
npm run agent:external -- --persona=alex   --journey=purchase --headed
```

This is a **separate, parallel feature**, not a third version folded into the v1/v2 compare
page. `Run`/`Finding` keep `appVersion: "v1" | "v2" | "external"`, but every v1/v2 function
(`statsFor`, `funnelFor`, `versionDiff`, …) filters on `=== "v1"` / `=== "v2"` and simply ignores
`"external"` rows — `/external` reads them through its own `lib/externalStore.ts` instead. The
reasons, and the alternative we rejected (widening the compare machinery itself to a third
version), are written up in full in `HANDOFF.md`.

Two things had to change for a site we don't control:

- **Native dialogs.** demoblaze confirms "Add to cart" and checkout validation with a real
  `alert()`, which blocks the tab until dismissed. `agent/browser.ts` installs a `page.on(
  "dialog", ...)` handler (capturing the message, then accepting) on every page the agent
  drives — including our own demo store, where it is simply never triggered.
- **DOM-state success/stage detection.** URL-based matching doesn't work when the cart and
  checkout are the same URL throughout with no navigation at all (Bootstrap modal, SweetAlert
  confirmation). Every external journey instead carries a `stages` list where each stage is a
  URL substring and/or a visible-text snippet (`agent/genericChecks.ts` checks the live page
  against these — `document.body.innerText`, so a CSS-hidden modal's text simply doesn't count
  until it's shown), and the journey adapter in `agent/runExternal.ts` wires those same markers
  into the parts of the shared engine that still expect a `Journey`, so detectors/cognition/
  policy need no fork.

A real bug this already found, independent of anything we planted: demoblaze's checkout form has
**two different `<label for="name">` elements** targeting the same input. Querying the
accessible name of that field returns the *other* label's text ("Total: 360"), not "Name" — a
screen-reader user cannot reliably tell what the field is. `duplicate-label-target` (detector
#16) catches this: flag whenever more than one `<label for="X">` targets the same field id.

We also noticed, but have not turned into a detector, that demoblaze's checkout accepts a
submission with every field left blank — there is essentially no client-side validation. It
seems worse than an unclear error message (there is no error at all), but we did not want to
half-build a detector under time pressure; it is a good next addition.

None of the 5 personas complete the purchase on the seeded run (Alex, the power user, gets
furthest — into the order form, typing 4 of 6 fields before his patience budget runs out). We are
reporting that honestly rather than tuning the budgets until someone succeeds: demoblaze's
catalogue page is dense (387 words before a persona does anything at all) and its checkout is a
six-field, one-at-a-time form with the mislabelled Name field above and no visible "required"
markers — genuinely costly, not a bug in the harness. The same DOM-state checks were verified
directly against a scripted full run of the real checkout (add to cart → place order → fill every
field → purchase → confirmation element appears), so the pipeline is known to detect success when
a persona does reach it.

---

## Severity

```
score = 0.30 · journey criticality      checkout outranks sign-up
      + 0.25 · persona breadth          how many personas hit it
      + 0.20 · abandonment impact       did it end, or nearly end, a journey
      + 0.15 · rule severity            detector weight, nudged by WCAG level
      + 0.10 · fix cheapness            cheap high-impact fixes rank up

critical ≥ 0.80 · high ≥ 0.68 · medium ≥ 0.52 · low otherwise
```

Co-occurring with an abandonment is not the same as causing one: full credit goes only to the
event that *dominated* the screen where the persona actually gave up.

---

## Architecture

```
app/demo/[v]/        system under test — one implementation, defects driven by flags
app/(dashboard)/     test (/) · results · triage (Review) · replay · personas/live/external (hidden)
app/api/             run (SSE) · triage · export
agent/               snapshot → detectors (16) → cognition → policy → narrator → findings
agent/run.ts          orchestrator for the internal demo store (v1/v2, URL-based)
agent/runExternal.ts  orchestrator for external targets (DOM-state-based, see above)
agent/browser.ts      shared page setup — dialog handling, viewport, used by both
agent/genericChecks.ts  DOM-state success/stage checks, data-driven (url/text markers)
agent/llm.ts          provider-agnostic Gen AI client (OpenAI-compatible, opt-in)
agent/aiNarrator.ts   the vision-critique call site — see "Where Gen AI fits"
data/                personas · journeys · lexicons · defect flags · triage decisions
data/externalTargets.ts  external target + journey metadata (demoblaze)
lib/externalStore.ts    read-side for external runs, parallel to lib/store.ts
public/runs/         generated on demand (Test button, or `npm run seed`) — not committed
lib/types.ts         the whole data contract
```

One Next.js app, no database, no second service. The agent runs as a child process so
Playwright is never loaded into the dev server; `/api/run` relays its NDJSON stdout as SSE.

---

## Honest limitations

- The cognitive model is a **simulation, not a user study**. Its constants are drawn from the
  HCI literature but are not calibrated against this product's real users. It is a way to find
  problems early and cheaply, not a replacement for testing with people.
- Persona-relative thresholds mean a finding can be real for one persona and not another.
  That is intentional, and it is why the report shows who was affected.
- The CEFR vocabulary check is a word-list approximation, not a language model.
- The heuristic action policy navigates the three bundled journeys reliably; an arbitrary site
  would need the LLM policy behind `agent/policy.ts`.
- The Gen AI vision critique is commentary, not a judgment call: it never sets severity, never
  decides abandonment, and a free-tier key can rate-limit mid-run — by design, that just means
  some steps show no "✨ AI:" line, not a broken run.
- A "bring your own site" submission flow (paste any URL, auto-discover its journey) was
  started and is paused: `agent/runExternal.ts` already takes a target/journey/baseUrl directly
  rather than only resolving from a static list, so wiring a submitted URL back in is additive
  work, not a rewrite, whenever it's picked back up.

## Verifying it for yourself

```bash
npm run agent -- --persona=alex --journey=checkout --version=v1          # run twice, diff the totals
npm run agent -- --persona=alex --journey=checkout --version=v1 --ai     # same, with no key: byte-identical totals
npx tsx scripts/sev-check.ts                                             # severity distribution
npx tsx scripts/diff-check.ts                                            # v1 → v2 finding diff
```
