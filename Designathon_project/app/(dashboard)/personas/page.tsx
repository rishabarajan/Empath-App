import Link from "next/link";
import { JOURNEYS } from "@/data/journeys";
import { listRuns, personas } from "@/lib/store";
import { Avatar, Meter, OutcomeBadge, PageHeader } from "../components";

export const dynamic = "force-dynamic";

const ABILITY_LABEL: Record<string, string> = {
  vision: "Vision",
  motor: "Motor control",
  cognition: "Cognition",
  literacy: "Literacy",
  techSavvy: "Tech fluency",
};

export default async function PersonasPage() {
  const runs = listRuns();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Cognitive Profiles"
        title="Persona library"
        description="Ability scores are not decoration — they are inputs. Motor control shrinks the effective target width in Fitts's law, literacy slows reading and adds a lookup cost per unfamiliar word, and cognition sets working-memory capacity."
        actions={
          <Link href="/live" className="ui-btn ui-btn-secondary text-xs">
            Run single persona →
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {personas.map((p) => {
          const mine = runs.filter((r) => r.personaId === p.id);
          return (
            <article key={p.id} className="panel panel-interactive overflow-hidden">
              <div
                className="flex items-start gap-4 border-b border-line p-5"
                style={{ background: `color-mix(in oklab, ${p.accent} 8%, transparent)` }}
              >
                <Avatar p={p} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="font-display text-base font-bold text-ink">{p.name}</h2>
                    <span className="num text-xs text-ink-faint">Age {p.age}</span>
                  </div>
                  <p className="mt-0.5 text-xs font-semibold" style={{ color: p.accent }}>
                    {p.archetype}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-dim">{p.tagline}</p>
                </div>
              </div>

              <div className="grid gap-6 p-5 sm:grid-cols-2">
                {/* abilities */}
                <div>
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                    Abilities
                  </p>
                  <div className="space-y-2.5">
                    {Object.entries(p.abilities).map(([k, v]) => (
                      <div key={k}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="text-ink-dim">{ABILITY_LABEL[k] ?? k}</span>
                          <span className="num font-semibold text-ink">{(v as number).toFixed(2)}</span>
                        </div>
                        <Meter
                          value={(v as number) * 100}
                          color={
                            (v as number) < 0.5
                              ? "var(--color-crit)"
                              : (v as number) < 0.8
                                ? "var(--color-med)"
                                : p.accent
                          }
                          height={5}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* model parameters */}
                <div>
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                    Model parameters
                  </p>
                  <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-xs">
                    {[
                      ["Patience budget", `${Math.round(p.behavior.patienceBudgetMs / 1000)}s`],
                      ["Working memory", `${p.behavior.cognitiveCapacity} units`],
                      ["Reading speed", `${p.behavior.readingWpm} wpm`],
                      ["Risk aversion", p.behavior.riskAversion.toFixed(2)],
                      ["Frustration ×", p.behavior.frustrationMultiplier.toFixed(1)],
                      ["Viewport", `${p.perception.viewport.width}×${p.perception.viewport.height}`],
                      ["Browser zoom", `${Math.round(p.perception.fontScale * 100)}%`],
                      ["Reading level", p.perception.cefrLevel],
                      ["Input", p.perception.keyboardOnly ? "Keyboard only" : p.perception.isMobile ? "Touch" : "Mouse"],
                      ["Screen reader", p.perception.screenReader ? "Yes" : "No"],
                    ].map(([k, v]) => (
                      <div key={k as string} className="contents">
                        <dt className="text-ink-faint">{k}</dt>
                        <dd className="num text-right font-medium text-ink-dim">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>

              {/* goals + outcomes */}
              <div className="border-t border-line bg-panel/45 px-5 py-4">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-faint">Goals</p>
                <ul className="mb-4 space-y-1.5">
                  {p.goals.map((g) => (
                    <li key={g} className="flex gap-2 text-xs text-ink-dim">
                      <span style={{ color: p.accent }}>→</span>
                      {g}
                    </li>
                  ))}
                </ul>
                {mine.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {JOURNEYS.flatMap((j) =>
                      (["v1", "v2"] as const).map((v) => {
                        const r = mine.find((x) => x.journeyId === j.id && x.appVersion === v);
                        if (!r) return null;
                        return (
                          <Link
                            key={`${j.id}-${v}`}
                            href={`/replay/${r.id}`}
                            className="flex items-center gap-2 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs transition hover:border-primary/50 hover:bg-raised"
                          >
                            <span className="num font-semibold text-ink-faint">{v}</span>
                            <span className="text-ink-dim">{j.name}</span>
                            <OutcomeBadge outcome={r.outcome} />
                          </Link>
                        );
                      }),
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
