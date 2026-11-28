import Link from "next/link";
import { listRuns, personaById } from "@/lib/store";
import { allExternalResults } from "@/lib/externalStore";
import {
  Avatar,
  Meter,
  OutcomeBadge,
  PageHeader,
  SectionTitle,
  SeverityChip,
} from "../components";
import { ExternalRunner } from "./runner";

export const dynamic = "force-dynamic";

export default async function ExternalPage() {
  const runs = listRuns();
  const results = allExternalResults(runs);
  const anyRuns = results.some((r) => r.journeys.some((j) => j.runs.length > 0));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Live External Target"
        title="Same personas, a real site we don't control."
        description={
          <>
            A second proof point alongside Lumen &amp; Co: the same deterministic detectors, cognitive model and severity formula pointed at{" "}
            <a
              href="https://www.demoblaze.com"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-accent-soft underline underline-offset-2 hover:text-ink"
            >
              demoblaze.com
            </a>
            , a public site built for test-automation practice.
          </>
        }
      />

      <ExternalRunner />

      {results.map(({ target, journeys }) => (
        <section key={target.id} className="space-y-5">
          <SectionTitle hint={target.baseUrl}>{target.name}</SectionTitle>
          <p className="-mt-3 max-w-2xl text-xs leading-relaxed text-ink-faint">{target.note}</p>

          {journeys.map(({ journey, runs: jr, findings }) => (
            <div key={journey.id} className="panel space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-ink">{journey.name}</h3>
                  <p className="mt-0.5 text-xs text-ink-faint">{journey.goal}</p>
                </div>
                <span className="num rounded-full border border-line bg-panel px-3 py-1 text-xs font-semibold text-ink-dim">
                  {jr.filter((r) => r.outcome === "completed").length}/{jr.length} completed
                </span>
              </div>

              {jr.length === 0 ? (
                <p className="text-xs text-ink-faint">No runs for this journey yet.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {jr.map((run) => {
                    const persona = personaById[run.personaId];
                    const pat = run.summary.patienceRemainingPct;
                    return (
                      <Link
                        key={run.id}
                        href={`/replay/${run.id}`}
                        className="group rounded-xl border border-line bg-panel/70 p-4 transition hover:border-primary/50 hover:bg-raised"
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-xs font-semibold text-ink">
                            <Avatar p={persona} size={24} />
                            {persona.name}
                          </span>
                          <OutcomeBadge outcome={run.outcome} />
                        </div>
                        <Meter
                          value={pat}
                          color={pat > 50 ? "var(--color-ok)" : pat > 20 ? "var(--color-med)" : "var(--color-crit)"}
                        />
                        <div className="mt-2.5 flex items-center justify-between text-xs text-ink-faint">
                          <span className="num">{run.summary.totalSteps} steps · {pat}% patience</span>
                          <span className="font-semibold text-accent-soft opacity-0 transition group-hover:opacity-100">
                            replay →
                          </span>
                        </div>
                        {run.outcome !== "completed" && run.abandonedAtStage && (
                          <p className="mt-1.5 text-xs font-medium text-crit">
                            gave up at &ldquo;{run.abandonedAtStage}&rdquo;
                          </p>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}

              {findings.length > 0 && (
                <div className="divide-y divide-line border-t border-line pt-2">
                  {findings.slice(0, 8).map((f) => (
                    <div key={f.id} className="flex items-center gap-4 py-3">
                      <SeverityChip s={f.severity} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{f.title}</p>
                        <p className="mt-0.5 truncate text-xs text-ink-faint">
                          {f.stageId} · affects {f.personaIds.length} persona{f.personaIds.length === 1 ? "" : "s"}
                          {f.causedAbandonment && " · caused an abandonment"}
                        </p>
                      </div>
                      <span className="num shrink-0 text-sm font-semibold text-ink-dim">
                        {f.severityScore.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
