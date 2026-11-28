import Link from "next/link";
import { PERSONAS } from "@/data/personas";
import { Avatar, PageHeader, SectionTitle } from "./components";
import { TestRunner } from "./test/runner";

export const dynamic = "force-dynamic";

const ABILITIES: { key: keyof (typeof PERSONAS)[number]["abilities"]; label: string }[] = [
  { key: "vision", label: "Vision" },
  { key: "motor", label: "Motor" },
  { key: "cognition", label: "Cognition" },
  { key: "literacy", label: "Literacy" },
  { key: "techSavvy", label: "Tech-savvy" },
];

export default function TestPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="AI Persona-Based UX Testing"
        title={
          <>
            Test <span className="gradient-text">Lumen &amp; Co.</span>
          </>
        }
        description="Press Run test to drive a real Chromium browser as 5 simulated personas across 3 journeys, on both app versions — then inspect where they struggled, why, and what it costs to fix."
      />

      <TestRunner />

      {/* ====================================================== how it works */}
      <section>
        <SectionTitle hint="Deterministic HCI science on a real browser">How a run works</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              n: 1,
              color: "var(--color-high)",
              bg: "rgba(249, 115, 22, 0.14)",
              border: "rgba(249, 115, 22, 0.4)",
              title: "Nothing to configure",
              body: "One button. No persona picker, no version picker — it runs all 30 persona × journey × build combinations consistently.",
            },
            {
              n: 2,
              color: "var(--color-teal)",
              bg: "rgba(45, 212, 191, 0.14)",
              border: "rgba(45, 212, 191, 0.4)",
              title: "A real browser drives it",
              body: "Fitts's law, Hick's law, reading time and WCAG contrast — measured directly from the live DOM, not an LLM guess.",
            },
            {
              n: 3,
              color: "var(--color-accent2)",
              bg: "rgba(236, 72, 153, 0.14)",
              border: "rgba(236, 72, 153, 0.4)",
              title: "A ranked, fixable report",
              body: "Every finding carries a 5-term severity breakdown, DOM evidence and a suggested fix ready for human triage.",
            },
          ].map((s, i) => (
            <div
              key={s.n}
              className="panel panel-interactive p-6 fade-up"
              style={{ animationDelay: `${i * 120}ms` }}
            >
              <div
                className="mb-4 grid h-9 w-9 place-items-center rounded-xl font-display text-sm font-extrabold"
                style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.color }}
              >
                0{s.n}
              </div>
              <h3 className="font-display text-base font-bold text-ink">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-dim">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ========================================================= personas */}
      <section>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink">
              Meet your testers
            </h2>
            <p className="mt-1 text-xs text-ink-faint">
              Five ability profiles, simulated with computable HCI math — not flavor text.
            </p>
          </div>
          <Link href="/personas" className="text-xs font-semibold text-accent-soft transition hover:text-ink">
            Full persona specs →
          </Link>
        </div>

        <div className="grid gap-3">
          {PERSONAS.map((p, i) => (
            <div
              key={p.id}
              className="panel panel-interactive flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5 fade-up"
              style={{ animationDelay: `${400 + i * 80}ms` }}
            >
              <div className="flex items-center gap-3.5 sm:min-w-[230px]">
                <Avatar p={p} size={46} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{p.name}</p>
                  <p className="truncate text-xs text-ink-faint">{p.archetype}</p>
                </div>
              </div>
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink-dim">
                {p.tagline}
              </p>
              <div
                className="flex shrink-0 items-end gap-1.5 self-start sm:self-center"
                title="Vision · Motor · Cognition · Literacy · Tech-savvy"
              >
                {ABILITIES.map((a) => (
                  <div
                    key={a.key}
                    title={`${a.label}: ${Math.round(p.abilities[a.key] * 100)}%`}
                    className="w-2 rounded-full transition-all duration-300"
                    style={{
                      height: `${10 + p.abilities[a.key] * 22}px`,
                      background: p.accent,
                      opacity: 0.35 + p.abilities[a.key] * 0.65,
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
