import Link from "next/link";
import type { AppVersion } from "@/lib/types";
import { JOURNEYS } from "@/data/journeys";
import { funnelFor, listRuns, personas, statsFor, versionDiff } from "@/lib/store";
import {
  Avatar,
  EmptyState,
  Meter,
  OutcomeBadge,
  PageHeader,
  SectionTitle,
  SeverityChip,
  VersionToggle,
} from "../components";

export const dynamic = "force-dynamic";

const STATUS_STYLE = {
  new: { color: "var(--color-crit)", label: "New regression", icon: "▲", hint: "introduced on a screen v1 also reached" },
  persisting: { color: "var(--color-high)", label: "Still broken", icon: "•", hint: "present in both builds" },
  unreached: { color: "var(--color-accent-soft)", label: "Newly observed", icon: "◇", hint: "v1 never got this far, so there is nothing to compare" },
  fixed: { color: "var(--color-ok)", label: "Fixed", icon: "✓", hint: "gone in v2" },
} as const;

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string }>;
}) {
  const sp = await searchParams;
  const version = (sp.v === "v2" ? "v2" : "v1") as AppVersion;

  const runs = listRuns();

  if (runs.length === 0) {
    return (
      <EmptyState
        title="No results yet"
        description="Nothing has been tested in this session yet. Launch the automated test suite to compare v1 and v2."
      />
    );
  }

  const s1 = statsFor("v1", runs);
  const s2 = statsFor("v2", runs);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="v1 → v2 Comparison"
        title="Results &amp; analytics"
        description={
          <>
            The same five personas, the same journeys, run against both builds. See{" "}
            <Link href="/findings" className="font-semibold text-accent-soft underline underline-offset-2 hover:text-ink">
              Findings
            </Link>{" "}
            for the full ranked list.
          </>
        }
        actions={
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-1.5 text-xs text-ink-dim">
            <span className="font-bold text-ink-faint">v1</span> baseline
            <span className="text-ink-faint">→</span>
            <span className="font-bold text-accent-soft">v2</span> fixed build
          </div>
        }
      />

      {/* ------------------------------------------------- headline stats */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Completion rate", a: `${s1.completionRate}%`, b: `${s2.completionRate}%`, good: s2.completionRate > s1.completionRate },
          { label: "Total findings", a: s1.findings, b: s2.findings, good: s2.findings < s1.findings },
          { label: "Critical blockers", a: s1.critical, b: s2.critical, good: s2.critical < s1.critical },
          { label: "Avg patience left", a: `${s1.avgPatienceLeft}%`, b: `${s2.avgPatienceLeft}%`, good: s2.avgPatienceLeft > s1.avgPatienceLeft },
        ].map((m) => (
          <div key={m.label} className="panel panel-interactive p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">{m.label}</p>
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="num text-lg text-ink-faint line-through decoration-ink-faint/40">{m.a}</span>
              <span className="text-ink-faint">→</span>
              <span
                className="num font-display text-3xl font-extrabold"
                style={{ color: m.good ? "var(--color-ok)" : "var(--color-crit)" }}
              >
                {m.b}
              </span>
            </div>
            <p className="mt-2 text-xs text-ink-faint">v1 baseline → v2 fixed</p>
          </div>
        ))}
      </section>

      {/* ------------------------------------------------ per-persona swing */}
      <section>
        <SectionTitle hint="Same persona, same journey, both builds">Outcome swing</SectionTitle>
        <p className="-mt-2 mb-4 text-xs leading-relaxed text-ink-dim">
          The badge (<span className="font-semibold text-ok">Completed</span> / <span className="font-semibold text-crit">Abandoned</span>) is the outcome.
          The bar underneath tracks remaining patience — a red bar on a completed run signals near-abandonment (&le;40% left).
        </p>
        <div className="panel divide-y divide-line overflow-hidden">
          {personas.map((p) => (
            <div key={p.id} className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:p-5">
              <div className="flex min-w-[210px] items-center gap-3">
                <Avatar p={p} size={36} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{p.name}</p>
                  <p className="truncate text-xs text-ink-faint">{p.archetype}</p>
                </div>
              </div>
              <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {JOURNEYS.map((j) => {
                  const a = runs.find((r) => r.personaId === p.id && r.journeyId === j.id && r.appVersion === "v1");
                  const b = runs.find((r) => r.personaId === p.id && r.journeyId === j.id && r.appVersion === "v2");
                  if (!a || !b) return null;
                  const improved = a.outcome !== "completed" && b.outcome === "completed";
                  const regressed = a.outcome === "completed" && b.outcome !== "completed";
                  return (
                    <div
                      key={j.id}
                      className="rounded-xl border bg-panel/70 p-3.5 transition hover:bg-raised/60"
                      style={{
                        borderColor: improved
                          ? "rgba(16, 185, 129, 0.38)"
                          : regressed
                            ? "rgba(239, 68, 68, 0.38)"
                            : "var(--color-line)",
                      }}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-ink-dim">{j.name}</p>
                        {improved && <span className="num text-[11px] font-semibold text-ok">recovered</span>}
                        {regressed && <span className="num text-[11px] font-semibold text-crit">regressed</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href={`/replay/v1__${j.id}__${p.id}`} className="transition hover:brightness-110">
                          <OutcomeBadge outcome={a.outcome} />
                        </Link>
                        <span className="text-ink-faint">→</span>
                        <Link href={`/replay/v2__${j.id}__${p.id}`} className="transition hover:brightness-110">
                          <OutcomeBadge outcome={b.outcome} />
                        </Link>
                      </div>
                      <div className="mt-3 space-y-1.5">
                        {([["v1", a], ["v2", b]] as const).map(([lbl, r]) => (
                          <div key={lbl} className="flex items-center gap-2">
                            <span className="num w-5 text-[11px] text-ink-faint">{lbl}</span>
                            <Meter
                              value={r.summary.patienceRemainingPct}
                              color={r.summary.patienceRemainingPct > 40 ? "var(--color-ok)" : "var(--color-crit)"}
                              height={5}
                            />
                            <span className="num w-9 text-right text-[11px] text-ink-dim">
                              {r.summary.patienceRemainingPct}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------- heatmap */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink">
              Abandonment heatmap
            </h2>
            <p className="mt-0.5 text-xs text-ink-faint">Where each persona dropped out of the funnel</p>
          </div>
          <VersionToggle basePath="/results" version={version === "v2" ? "v2" : "v1"} />
        </div>

        <div className="space-y-4">
          {JOURNEYS.map((j) => {
            const cells = funnelFor(j.id, version, runs);
            const total = runs.filter((r) => r.journeyId === j.id && r.appVersion === version).length;
            return (
              <div key={j.id} className="panel p-5">
                <p className="mb-4 text-sm font-bold text-ink">{j.name}</p>
                <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                  {cells.map((c) => {
                    const reachPct = total ? c.reached / total : 0;
                    const dropPct = total ? c.abandoned / total : 0;
                    return (
                      <div key={c.stageId} className="min-w-[104px] flex-1">
                        <div
                          className="relative h-20 overflow-hidden rounded-xl border transition-all duration-200 hover:brightness-110"
                          style={{
                            borderColor: dropPct > 0 ? "rgba(239, 68, 68, 0.48)" : "var(--color-line)",
                            background:
                              dropPct > 0
                                ? `color-mix(in oklab, var(--color-crit) ${Math.round(dropPct * 60)}%, var(--color-surface))`
                                : `color-mix(in oklab, var(--color-accent) ${Math.round(reachPct * 22)}%, var(--color-surface))`,
                          }}
                        >
                          <div className="flex h-full flex-col justify-between p-2.5">
                            <span className="num text-xs font-medium text-ink-dim">
                              {c.reached}/{total}
                            </span>
                            {c.abandoned > 0 && (
                              <span className="num text-sm font-bold text-crit">−{c.abandoned}</span>
                            )}
                          </div>
                        </div>
                        <p className="mt-2 truncate text-xs font-medium text-ink-dim" title={c.label}>
                          {c.label}
                        </p>
                        {c.personasAbandoned.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {c.personasAbandoned.map((pid) => {
                              const p = personas.find((x) => x.id === pid);
                              return p ? <Avatar key={pid} p={p} size={20} /> : null;
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------- diff lists */}
      {JOURNEYS.map((j) => {
        const diff = versionDiff(j.id, runs);
        const groups = {
          new: diff.filter((d) => d.status === "new"),
          persisting: diff.filter((d) => d.status === "persisting"),
          unreached: diff.filter((d) => d.status === "unreached"),
          fixed: diff.filter((d) => d.status === "fixed"),
        };
        return (
          <section key={j.id}>
            <SectionTitle
              hint={`${groups.fixed.length} fixed · ${groups.persisting.length} still broken · ${groups.new.length} new · ${groups.unreached.length} newly observed`}
            >
              {j.name} — finding diff
            </SectionTitle>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {(["new", "persisting", "unreached", "fixed"] as const).map((k) => {
                const st = STATUS_STYLE[k];
                return (
                  <div key={k} className="panel overflow-hidden">
                    <div
                      className="flex items-center gap-2 border-b border-line px-4 py-3"
                      style={{ background: `color-mix(in oklab, ${st.color} 10%, transparent)` }}
                    >
                      <span style={{ color: st.color }}>{st.icon}</span>
                      <span className="text-xs font-bold" style={{ color: st.color }} title={st.hint}>
                        {st.label}
                      </span>
                      <span className="num ml-auto text-xs font-semibold text-ink-dim">{groups[k].length}</span>
                    </div>
                    <div className="max-h-[360px] divide-y divide-line overflow-y-auto">
                      {groups[k].length === 0 && (
                        <p className="p-4 text-xs text-ink-faint">None.</p>
                      )}
                      {groups[k].map((d) => (
                        <div key={d.fingerprint} className="p-3.5 transition hover:bg-raised/40">
                          <div className="mb-1.5 flex items-center gap-2">
                            <SeverityChip s={d.finding.severity} />
                            <span className="num ml-auto text-xs text-ink-faint">
                              {d.finding.severityScore.toFixed(2)}
                            </span>
                          </div>
                          <p className="text-xs font-medium leading-snug text-ink">{d.finding.title}</p>
                          <p className="mt-1 text-[11px] text-ink-faint">
                            <code>{d.finding.rule}</code> · {d.finding.stageId}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
