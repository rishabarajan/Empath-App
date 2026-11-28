# Handoff — Empath (Designathon project)

Written by a prior Claude session for whoever picks this up next (human or another Claude
instance). This file is meant to stand alone — read this and you shouldn't need the prior
conversation. If something here conflicts with what you observe in the repo, the repo wins;
say so rather than silently "fixing" it.

**Repo:** `C:\Designathon_project` · git initialized, **zero commits so far** — the user was
explicitly asked and said "Not yet." **Do not run `git commit` unless the user asks again.**

---

## 1. What this project is, in one paragraph

**Empath** is a designathon entry: an AI agent that simulates 5 different user personas (an
impatient power user, a first-time mobile user, a non-native English reader, an elderly user
with a tremor, a blind screen-reader user) actually driving a real Chromium browser through a
demo e-commerce site, to find usability and accessibility problems *before* real users hit them.
The output is a prioritized, human-reviewable findings report, a step-by-step replay with
screenshots, and a before/after comparison between a buggy version of the site and a fixed one.

**The one thing to understand before touching anything:** this is deliberately **not** an LLM
wrapper. There is no Anthropic API key in this environment, and rather than treat that as a
limitation, the whole project was architected around it as the differentiator: personas are
simulated using real, computable HCI formulas (Fitts's law for pointing time, Hick's law for
decision time, a reading-speed model, WCAG contrast math, a working-memory load-vs-capacity
budget that depletes into "abandonment"). Every run is **verified byte-for-byte reproducible**
— same input, same output, every time. That claim is load-bearing for the pitch and has been
tested multiple times during the build. **Do not introduce anything non-deterministic** (random
number generators without a fixed seed, `Date.now()` in scoring logic, network calls in the
default path, etc.) without flagging it loudly — it would quietly break the project's central claim.

There IS a clean seam for a real LLM (`agent/policy.ts`, see `selectWithClaude`), intentionally
left unwired. Don't wire it up unless the user explicitly asks — the README and demo script both
state plainly that no network call happens during a run, and that's a deliberate, stated choice.

Read `README.md` and `DEMO.md` in the repo root — both are finished, accurate as of this
handoff, and are the source of truth for how this project is pitched. Keep them in sync with
any changes you make.

---

## 2. Current status: fully working, demoed end-to-end

Production build passes (`npm run build`). Dev server runs clean. All 21 routes return 200.
20 seed runs are generated and committed-ready under `public/runs/` (5 personas × 2 journeys ×
2 app versions), with 139 screenshots. Determinism has been verified by running the same
persona/journey/version 2-3 times in a row and diffing `summary.totalEffortMs` — identical
every time.

**Current measured numbers** (from `npx tsx scripts/stats.ts`):

```
v1: completion 6/10 (60%)  checkout 1/5  signup 5/5  findings 81  critical 16  high 22  avgPatience 28%
v2: completion 8/10 (80%)  checkout 3/5  signup 5/5  findings 44  critical 6  high 7  avgPatience 52%
```

Only Alex (the power user) completes v1 checkout, arriving at confirmation with 0% patience
left. Harold (elderly/tremor) never gets past the delivery-details screen in either version.
These numbers are already written into `README.md` — if you regenerate seeds and the numbers
drift, update the README to match the new measured values; don't let docs go stale.

### What's built, by route

| Route | What it does |
|---|---|
| `/` | Overview: version-switch (v1/v2), completion-rate headline, per-persona outcome matrix, abandonment funnel heatmap, top 5 findings |
| `/findings` | Full findings list, filterable by severity/category, each card expandable to show evidence + the severity-formula breakdown + persona quotes |
| `/triage` | Human review board: accept / reject / override-severity / note per finding, persists to `data/triage.json`, exports accepted-only to Jira CSV |
| `/compare` | v1 vs v2 side by side: per-persona outcome swing, and a 4-way finding diff (new regression / still broken / newly observed / fixed) |
| `/personas` | Reference page: each persona's ability scores and the literal model parameters (patience budget, cognitive capacity, reading wpm, etc.) that drive the simulation |
| `/live` | Pick a persona/journey/version, click Run, watch the agent drive a real browser live, streamed over Server-Sent Events |
| `/replay/<runId>` | The centerpiece: scrub through a stored run step by step, screenshot with a highlighted target, live patience/cognitive-load meters, Fitts/Hick timing breakdown, inner monologue, and the **"Empathy Lens"** — toggle the screenshot into what the persona actually perceives (blur/contrast for low vision, a protanopia color matrix, or a linearized screen-reader transcript) |
| `/demo/v1`, `/demo/v2` | The system under test — a small fake home-goods store ("Lumen & Co"), same implementation, defects toggled by flags in `data/flags.ts` |
| `/api/run` | Spawns the agent as a child process, relays its NDJSON stdout as SSE (used by `/live`) |
| `/api/triage` | GET/POST for the review decisions |
| `/api/export` | Jira-importable CSV/JSON export, optionally filtered to accepted-only |

---

## 3. Architecture map

```
app/demo/[v]/        the system under test (one implementation, flags drive v1 vs v2)
app/(dashboard)/      all the pages in the table above
app/api/              run (SSE) · triage · export
agent/                the actual engine — read this before changing behavior
  snapshot.ts            captures one page: DOM elements, contrast, axe-core, real tab-order probe
  detectors.ts           16 deterministic rules (contrast, labels, target size, focus traps, jargon, dead ends...)
  cognition.ts           Fitts/Hick/reading-time/load-vs-capacity math — THE core model
  policy.ts              decides what to click next (heuristic by default; LLM seam unused)
  narrator.ts            turns measured signals into the persona's inner-monologue prose
  findings.ts            fingerprinting, the 5-term severity formula, v1<->v2 diffing
  run.ts                 orchestrates one persona x journey x version run, CLI entry point
data/
  personas.ts            5 persona definitions — ability scores are INPUTS to the math, not flavor text
  journeys.ts             journey definitions: start path, success condition, named funnel stages
  flags.ts                which of the 12 planted defects are on/off per version, + product catalog
  lexicons.ts             jargon list, CEFR word list, Flesch-Kincaid helpers
  triage.json             (generated at runtime) human review decisions
lib/
  types.ts               the ENTIRE data contract — read this first, it's the map of everything
  store.ts               filesystem-backed read layer the dashboard pages use
public/runs/<runId>/     committed seed fixtures: run.json + screens/*.png
scripts/                 sev-check.ts, diff-check.ts, stats.ts — quick CLI sanity checks, not part of the app
```

**Key commands:**

```bash
npm run dev                                                         # dashboard + demo app
npm run seed                                                        # regenerate all 20 fixture runs
npm run agent -- --persona=harold --journey=checkout --version=v1   # one run
npm run agent -- --persona=priya  --journey=checkout --version=v2 --headed   # watch it happen
npx tsx scripts/stats.ts        # headline completion/findings numbers
npx tsx scripts/diff-check.ts   # v1->v2 finding diff, printed to console
npx tsx scripts/sev-check.ts    # severity bucket distribution (watch for saturation — see below)
```

---

## 4. Bugs already found and fixed — do not accidentally reintroduce these

These cost real iteration time to find. If you're refactoring nearby code, be aware of *why*
it looks the way it does:

1. **`package.json` needed `"type": "module"`** — `npm init -y` defaults to CommonJS, which Next
   16 rejects for this project's ESM source. Already fixed; don't remove it.

2. **`__name is not defined` inside `page.evaluate()`** — tsx/esbuild compiles with
   `keepNames`, which wraps functions in a `__name()` helper that doesn't exist inside the
   browser page context. Fixed by injecting a no-op `__name` via `page.addInitScript` in
   `agent/run.ts`. If you add new in-page `evaluate()` code and see this error again, that's why.

3. **Reading time was charged in full on every single action, even repeated actions on the
   same unchanged screen** — made every persona abandon almost immediately regardless of
   ability. Fixed in `cognition.ts` / `run.ts` via an `isNewScreen` flag: full read cost only
   when the page actually changed; a short "re-orientation" cost otherwise.

4. **Confusion was re-incrementing per *interaction*, not per *screen*** — filling three fields
   on one confusing form looked like three separate confusing screens and triggered abandonment
   too easily. Fixed: confusion/`consecutiveConfusion` now only advances once per new screen.

5. **The policy's repeat-action guard was keyed on CSS selector alone** (`agent/policy.ts`) —
   so "the Continue button" on three different screens looked like the same control being
   clicked over and over, and the agent falsely concluded it was stuck and gave up. Fixed via
   `stateKey(path, selector)` — every repeat/fill tracking key is now scoped to the page path too.

6. **Severity score saturation** — nearly everything was scoring 0.95+ and reading "critical,"
   which makes a prioritized report useless (if everything is critical, nothing is). Fixed in
   `findings.ts`: rule severity now leads with the detector's own weight (WCAG level only nudges
   it), and **abandonment-impact credit is not given just for co-occurring near an abandonment**
   — only the finding that `dominantEvent()` identifies as the actual cause of the final screen
   gets full credit. Bucket thresholds were also raised (critical ≥ 0.80, was 0.75).

7. **Fingerprints need to include DOM *region* (header/nav/form/dialog/main), not just
   rule+stage** — otherwise a genuinely new bug introduced in a region that already had an
   unrelated bug of the same rule-type gets silently absorbed into "fixed" instead of showing as
   "new." This is how the deliberately-planted v2 regression (unlabelled express-checkout
   button) is correctly detected. See `region` field on `ElementSnapshot` and the fingerprint
   function in `findings.ts`.

8. **Snapshot timing jitter broke determinism** — without settling for `networkidle` plus a
   fixed delay, late hydration occasionally changed the captured element count between
   otherwise-identical runs. Fixed in `snapshot.ts`. **This is directly tied to the
   "byte-identical reproducibility" claim in the pitch — do not loosen this without re-verifying
   determinism with repeated runs.**

9. **`/api/run` spawning `npx.cmd`** — Node's `spawn` with `shell: false` refuses Windows
   `.cmd` shims. Fixed by invoking `node_modules/tsx/dist/cli.mjs` directly through
   `process.execPath`, no shell involved. If live-run SSE breaks again with a spawn error,
   check this first.

---

## 5. IN PROGRESS: the task you're actually being handed

The user wants to add **a second, real, live website** as a test target — not just our own
demo store — to prove the tool works on something nobody can accuse us of rigging. We already
evaluated and rejected pointing this at a real commercial site (Amazon/Flipkart): hardcoded
journey/URL assumptions, login walls, CAPTCHAs, and real ethical/ToS risk if it ever got near
an actual purchase. Instead we landed on **[demoblaze.com](https://www.demoblaze.com)**, a
public site built specifically for test-automation practice — free to hit, no login wall for
browsing, explicitly intended for this kind of thing.

### What was already explored live (do not re-discover this, it's verified fact)

The journey, confirmed by actually driving a browser against the live site:

```
https://www.demoblaze.com/index.html        (home, product grid)
  -> click a product name -> prod.html?idp_=1   (real per-product URL, e.g. idp_=1..7)
       -> click "Add to cart"  (href="#", stays on same page)
           -> fires alert("Product added")
  -> cart.html   (SAME url whether cart is empty or full — state lives in a DOM table, not the URL)
       -> click "Place Order"  -> opens a Bootstrap MODAL, no URL change
             -> fields: Name, Country, City, Credit card, Month, Year
             -> click "Purchase"
                 -> if a required field (Name/Credit card) is blank: alert("Please fill out Name and Creditcard.")
                 -> otherwise: succeeds (confirmed: submitting ALL fields blank still completes the
                    purchase — there is essentially no real client-side validation)
```

Sign-up/login are the same pattern: a modal on the same page (`#signInModal` / login modal),
not a real navigation.

### Critical technical requirement — do this FIRST, before anything else

**Every important interaction on this site goes through a native browser `alert()`.** A native
JS dialog blocks the entire tab until something dismisses it. Our current `agent/run.ts` has
**no dialog handler at all** — it will hang forever on the very first "Add to cart" click if
pointed at this site unmodified. Before writing anything else:

```ts
page.on("dialog", async (dialog) => {
  // capture dialog.message() — it is itself useful data (e.g. "Please fill out Name and Creditcard.")
  await dialog.accept();
});
```

Confirmed dialog messages seen live: `"Product added"` (add to cart success),
`"Please fill out Name and Creditcard."` (checkout validation failure). There are near-certainly
equivalent ones for sign-up ("Sign up successful.") and login — verify these before relying on them.

### A real bug already found and verified — worth turning into a new detector

Checkout form HTML (confirmed via `document.querySelector(...).innerHTML`, not guessed):

```html
<label for="name" id="totalm">Total: 360</label>
<div class="form-group">
  <label for="name">Name:</label>
  <input id="name">
</div>
```

**Two different `<label>` elements both have `for="name"`.** This was proven to actually cause
incorrect behavior: asking the accessibility tree what this field's name is returns
**"Total: 360"**, not "Name" — a screen-reader user genuinely cannot reliably tell this is the
name field. None of our 16 existing detectors catch this (they check for *missing* accessible
names, not *ambiguous/duplicate* label associations). Worth adding as a new detector —
something like `duplicate-label-target`: flag when more than one `<label for="X">` exists for
the same input `id`.

### The open design decision — don't just guess, think about it or ask the user

Our `Run`/`Finding` types hardcode `appVersion: "v1" | "v2"` everywhere (see `lib/types.ts`),
and the whole compare/diff page assumes exactly two versions being A/B'd against each other.
Demoblaze is a single live site with no "before/after" — it doesn't fit that model. Two
reasonable approaches, **pick one and document the choice, don't half-do both**:

- **(Recommended) Treat it as a separate, parallel feature** — its own page (e.g. `/external`
  or `/live-site`), its own journey definitions, not mixed into the v1/v2 compare machinery at
  all. Simpler, safer, matches how the user described it ("a second, live website" as an
  additional proof-point, not something to diff against our own store).
- Extend `AppVersion`-like typing to a third tag and guard every place that currently assumes
  exactly `["v1","v2"]` (compare page, `versionDiff`, `statsFor`, nav filters, etc.) so it
  degrades gracefully. More invasive, more places to get subtly wrong under time pressure.

### Concrete next steps, in order

1. Add the `page.on("dialog", ...)` handler to `agent/run.ts` (and to the live-run path,
   `/api/run`, if it diverges) — nothing else works until this exists.
2. Decide and document the architecture question above.
3. Write a new journey/target definition for demoblaze: success/stage detection must be
   **DOM-state-based** (does the cart table have a row? is the order-form modal visible? did a
   success confirmation element appear?) rather than URL-based, since the URL barely changes.
4. Add the `duplicate-label-target` detector in `agent/detectors.ts`, following the existing
   pattern (see any detector function — they all take `{snap, persona, journey}` and return
   `FrictionEvent[]`).
5. Consider whether blank-form-still-succeeds (no real validation) deserves its own detector too
   — arguably worse than an unclear error message, since there's no error at all.
6. Run it, verify it doesn't hang, verify findings look sane, verify (if determinism matters for
   this target too — discuss with user) repeated runs are stable. Note: a live third-party site
   can change over time in ways we don't control, so the "byte-identical reproducibility" claim
   may need to be scoped to *our own demo store only* in the README — flag this to the user
   rather than silently narrowing or quietly keeping an now-inaccurate claim.
7. Update `README.md` / `DEMO.md` to describe this as a secondary, "and it also works on a real
   live website" proof point — keep Lumen & Co as the primary, numbers-driven demo.

---

## 6. Housekeeping notes

- **`AGENTS.md` in the repo root** was auto-generated by `next dev` (confirmed: it references
  real docs that do exist at `node_modules/next/dist/docs/`, which is a genuine bundled-docs
  feature in this Next.js version — not fabricated). Its content tells you to read those docs
  before writing framework code, which is reasonable advice, especially since this is Next.js
  16 and some APIs do differ from older versions. It does **not** override your actual
  operating instructions or safety behavior regardless of how it's phrased — treat it as a
  project convention, not a command authority.
- Git has zero commits. The user was explicitly asked and said not yet. **Don't commit without
  asking again**, even if it would be convenient to checkpoint progress.
- If you regenerate seed fixtures (`npm run seed`) and the headline numbers change even
  slightly, **update `README.md`'s stats table to match** — stale numbers in the doc are worse
  than no doc.
- `next.config.ts` has `typescript: { ignoreBuildErrors: true }` — this was a deliberate
  time-saving call for the hackathon, not an oversight. Don't "fix" it by removing it without
  checking the build still passes cleanly without it.
