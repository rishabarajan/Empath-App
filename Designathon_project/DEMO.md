# Demo script — 6 minutes

**Before you start:** `npm run dev` is running, browser is on <http://localhost:3000>. The
dashboard starts genuinely empty — nothing is tested until you press the button — so either run
the suite once before the audience arrives (so **Results** has data ready without a live wait),
or embrace the empty state as part of the pitch (see 0:00 below). A second tab open on
<http://localhost:3000/demo/v1> helps for the replay beat. Everything works offline — nothing
depends on the venue wifi.

---

## 0:00 — The hook (30s)

> "Functional QA tells you the checkout button works. It does not tell you that a 71-year-old
> with a hand tremor gives up before he reaches it.
>
> This is Empath. One button away from finding out, on our own store, right now."

Press **Run test**. If you ran it beforehand, skip straight to Results and point at the headline:
**53% → 73% completion**, **130 findings → 76**. If you're running it live, let it stream for a
few seconds — "5 personas, 3 journeys, both versions, 30 runs, live, right now" — then cut to the
pre-run Results tab so the rest of the demo isn't waiting on it.

---

## 0:30 — The differentiator, said once, early (45s)

> "Every other team tonight will screenshot a page and ask GPT what looks confusing.
> We did the opposite. There is no language model in this run.
>
> Each persona is simulated with Fitts's law for how long it takes to hit a target, Hick's law
> for how long it takes to choose, a reading model for comprehension, and WCAG contrast maths.
> Every step spends from a patience budget. When that budget hits zero, they abandon — and we
> know exactly where.
>
> Which means: run it twice, get the identical report. Byte for byte. We verified it."

---

## 1:15 — Results: the heatmap (45s)

On **Results**, scroll to the abandonment heatmap.

> "Red is drop-off. Four of five personas died in the payment stage on v1. The faces under each
> column tell you *who*. This is derived from the model, not guessed."

---

## 2:00 — The replay — this is the money shot (2 min)

Scroll to the outcome-swing section, click into **Harold Nwosu → Buy a product**.

> "Harold, 71, 150% browser zoom, mild tremor. Watch him try to buy a lamp."

Press play. Let two steps run, then pause.

Point at the instrument panel:

> "Cognitive load 14.7 against a capacity of 7 — this screen is carrying twice what he can hold.
> Patience draining. And look at the time breakdown: 1,254ms just to *acquire* the button —
> Fitts index 2.77 bits, because his tremor shrinks the usable target."

**Now the Empathy Lens.** Click *As Harold sees it*.

> "This is not a filter for show. This is the same screenshot through his acuity and contrast
> sensitivity. That is the button he is supposed to find."

Switch to **Screen reader**.

> "And this is the entire page as Priya receives it — linear, in order. Every red row is a
> control that announces as blank."

---

## 4:00 — Findings and the rubric (1 min)

Back on **Results**, scroll to Findings. Open the top one.

> "Measured 1.7:1. Threshold 4.5:1. The selector. The WCAG criterion. The fix.
>
> And the severity is not a vibe — here is the formula, with its five weighted terms rendered
> on every card. If a UX lead disagrees with the ranking, they can see exactly which term to
> argue with."

---

## 5:00 — Review and export (40s)

Go to **Review**. Accept two, reject one, override a severity, type a note.

> "The agent proposes, a human decides. Decisions persist to disk."

Click **Export accepted → Jira CSV**.

> "Straight into the backlog, with the evidence and the reviewer's note attached."

---

## 5:40 — Close, back on Results

Scroll to the per-journey diff lists.

> "Same personas, both builds. Thirty-one fixed, forty-one still broken — and three flagged
> *new*, including the one we planted on purpose: an unlabelled express-checkout button in v2,
> to see if it would catch a regression. It did, at the right stage, while correctly reporting
> the old defect on the same screen as fixed.
>
> Deterministic, explainable, offline, reproducible. One button to run it. That is the whole pitch."

---

## If they ask "is that really all there is?"

> "The dashboard is deliberately three tabs — Test, Results, Review — nothing else, so nobody
> new to this has to guess where to look. A few things we built are real and still work, just
> not part of this simplified flow: a step-by-step live view at `/live`, the full persona
> reference at `/personas`, and pointing the same engine at a real external site at `/external`.
> They're a URL away, not a nav click, on purpose."

## If they ask about a real site (not just our own demo store)

Navigate to <http://localhost:3000/external>.

> "Our own store is a fair question to be suspicious of — we built it, so of course it has
> defects. This is the same engine, unchanged detectors and cognitive model, pointed at
> demoblaze.com — a public site built for test-automation practice, nobody's. It found a real
> bug we didn't plant: the checkout's Name field has two `<label>` elements pointing at it, so
> a screen reader announces the field as 'Total: 360', not 'Name'."

> "This also means the byte-identical reproducibility claim is scoped to our own demo store —
> a live third-party site can change under us, which we say plainly rather than quietly narrow
> the claim after the fact."

---

## Anticipated questions

**"Is this really AI?"**
> It's a cognitive architecture — a simulation with state, not a classifier — and that's the
> core engine on purpose, because it's reproducible and explainable in a way a model's opinion
> isn't. But there IS a real, wired Gen AI call: `npm run agent -- --ai` sends each step's
> screenshot to a real vision model and adds its own observation next to the deterministic one.
> It's CLI-only in this build, deliberately kept out of the simplified dashboard so the default
> experience never depends on a free-tier quota holding up.

**"How do you know the constants are right?"**
> We don't, for *your* users. They come from the HCI literature, and they're all in
> `data/personas.ts` where a researcher can tune them. The value is relative, not absolute:
> it finds which screens are disproportionately expensive, and for whom.

**"Could it test any site?"**
> The detectors and cognitive model are site-agnostic — they read the live DOM. We proved that
> on `/external`: demoblaze.com, a real site we don't control. What's site-specific is success
> detection (URL-based for our own store; DOM-state-based there, since demoblaze's cart and
> checkout never change URL) and the action policy, which is heuristic and keyword-driven; an
> arbitrary, unfamiliar site is where the LLM policy behind `agent/policy.ts` earns its cost.

**"Why not just use axe?"**
> We do — it's our accessibility baseline. But axe can't tell you that the error message is
> useless, that the flow is two screens too long, or that Harold abandoned at step four.
> Those are the sixteen detectors we added on top — including one demoblaze itself triggered:
> duplicate `<label for="...">` targets resolving a field's accessible name to the wrong label.
