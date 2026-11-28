"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Finding, Persona, SeverityBucket } from "@/lib/types";
import { SEVERITY_WEIGHTS } from "@/agent/findings";
import { Avatar, CATEGORY_COLOR, SeverityChip } from "../components";

const SEVERITIES: SeverityBucket[] = ["critical", "high", "medium", "low"];
const CATEGORIES = ["accessibility", "friction", "content", "flow"] as const;

export function FindingsList({
  findings,
  personas,
}: {
  findings: Finding[];
  personas: Persona[];
}) {
  const [sev, setSev] = useState<string[]>([]);
  const [cat, setCat] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(findings[0]?.id ?? null);

  const toggle = (arr: string[], set: (v: string[]) => void, v: string) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((f) => {
      if (sev.length > 0 && !sev.includes(f.severity)) return false;
      if (cat.length > 0 && !cat.includes(f.category)) return false;
      if (q) {
        const hay = `${f.title} ${f.rule} ${f.journeyId} ${f.stageId} ${f.explanation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [findings, sev, cat, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    findings.forEach((f) => {
      c[f.severity] = (c[f.severity] ?? 0) + 1;
    });
    return c;
  }, [findings]);

  const hasFilters = sev.length > 0 || cat.length > 0 || query.trim().length > 0;

  return (
    <div className="space-y-5">
      {/* ------------------------------------------------------- filters */}
      <div className="panel flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.2-3.2" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rule, stage, or defect…"
              aria-label="Search findings"
              className="ui-input w-full pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SEVERITIES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggle(sev, setSev, s)}
                className={`sev-${s} rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  sev.includes(s)
                    ? "sev-chip"
                    : "border border-line bg-panel text-ink-dim hover:border-line-bright hover:text-ink"
                }`}
              >
                {s} <span className="num ml-1 opacity-75">{counts[s] ?? 0}</span>
              </button>
            ))}
          </div>

          <span className="hidden h-5 w-px bg-line lg:inline-block" />

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => toggle(cat, setCat, c)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  cat.includes(c)
                    ? "text-ink"
                    : "border-line bg-panel text-ink-dim hover:border-line-bright hover:text-ink"
                }`}
                style={
                  cat.includes(c)
                    ? { borderColor: CATEGORY_COLOR[c], background: `${CATEGORY_COLOR[c]}1f` }
                    : undefined
                }
              >
                {c}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSev([]);
                  setCat([]);
                  setQuery("");
                }}
                className="text-xs font-semibold text-accent-soft hover:text-ink"
              >
                Reset filters
              </button>
            )}
            <span className="num text-xs font-medium text-ink-faint">
              {shown.length} of {findings.length}
            </span>
          </div>
        </div>
      </div>

      {/* -------------------------------------------------------- cards */}
      <div className="space-y-3">
        {shown.length === 0 && (
          <div className="panel p-8 text-center text-sm text-ink-dim">
            No findings match your active filters.
          </div>
        )}

        {shown.map((f) => {
          const isOpen = open === f.id;
          return (
            <article
              key={f.id}
              id={f.id}
              className={`panel overflow-hidden transition ${
                isOpen ? "border-primary/45 ring-1 ring-primary/25" : "hover:border-line-bright/70"
              }`}
            >
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : f.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3.5 p-4 text-left transition hover:bg-raised/45 sm:gap-4 sm:px-5"
              >
                <SeverityChip s={f.severity} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold text-ink sm:text-[15px]">{f.title}</h3>
                  <p className="mt-0.5 truncate text-xs text-ink-faint">
                    <code>{f.rule}</code> · {f.journeyId} / {f.stageId}
                    {f.wcag && ` · WCAG ${f.wcag.criterion}`}
                    {f.causedAbandonment && " · caused abandonment"}
                  </p>
                </div>
                <div className="hidden items-center gap-1 sm:flex">
                  {f.personaIds.map((pid) => {
                    const p = personas.find((x) => x.id === pid);
                    return p ? <Avatar key={pid} p={p} size={24} /> : null;
                  })}
                </div>
                <span className="num w-11 shrink-0 text-right text-sm font-semibold text-ink-dim">
                  {f.severityScore.toFixed(2)}
                </span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className={`shrink-0 text-ink-faint transition-transform duration-200 ${isOpen ? "rotate-180 text-ink" : ""}`}
                  aria-hidden
                >
                  <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {isOpen && (
                <div className="fade-up grid gap-6 border-t border-line p-5 lg:grid-cols-[1fr_310px]">
                  <div className="space-y-4">
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                        What happened
                      </p>
                      <p className="text-sm leading-relaxed text-ink-dim">{f.explanation}</p>
                    </div>

                    {f.evidence.measured !== null && (
                      <div className="rounded-xl border border-line bg-void/70 p-4">
                        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                          Measured Evidence
                        </p>
                        <dl className="num grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-xs">
                          <dt className="text-ink-faint">measured</dt>
                          <dd className="font-semibold text-crit">
                            {String(f.evidence.measured)}
                            {f.evidence.unit ?? ""}
                          </dd>
                          <dt className="text-ink-faint">threshold</dt>
                          <dd className="font-semibold text-ok">
                            {String(f.evidence.threshold)}
                            {f.evidence.unit ?? ""}
                          </dd>
                          {f.evidence.selector && (
                            <>
                              <dt className="text-ink-faint">selector</dt>
                              <dd className="truncate text-ink-dim">{f.evidence.selector}</dd>
                            </>
                          )}
                          <dt className="text-ink-faint">occurrences</dt>
                          <dd className="text-ink-dim">{f.occurrences}</dd>
                        </dl>
                      </div>
                    )}

                    <div>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                        Suggested fix
                      </p>
                      <p className="rounded-xl border border-ok/30 bg-ok/8 p-3.5 text-sm leading-relaxed text-ink-dim">
                        {f.suggestedFix}
                      </p>
                    </div>

                    {f.personaQuotes.length > 0 && (
                      <div className="space-y-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                          In their words
                        </p>
                        {f.personaQuotes.map((q) => {
                          const p = personas.find((x) => x.id === q.personaId);
                          if (!p) return null;
                          return (
                            <div key={q.personaId} className="flex items-start gap-3 rounded-xl border border-line/70 bg-panel/60 p-3">
                              <Avatar p={p} size={28} />
                              <p className="text-xs italic leading-relaxed text-ink-dim">
                                &ldquo;{q.quote}&rdquo;
                                <span className="ml-1.5 font-medium not-italic text-ink-faint">
                                  — {p.name.split(" ")[0]}
                                </span>
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* severity rubric */}
                  <div className="rounded-xl border border-line bg-panel/65 p-4 space-y-3.5 h-fit">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                      Severity breakdown
                    </p>
                    {([
                      ["Journey criticality", f.severityBreakdown.journeyCriticality, SEVERITY_WEIGHTS.journeyCriticality],
                      ["Persona breadth", f.severityBreakdown.personaBreadth, SEVERITY_WEIGHTS.personaBreadth],
                      ["Abandonment impact", f.severityBreakdown.abandonmentImpact, SEVERITY_WEIGHTS.abandonmentImpact],
                      ["Rule severity", f.severityBreakdown.wcagWeight, SEVERITY_WEIGHTS.wcagWeight],
                      ["Fix cheapness", f.severityBreakdown.fixEffortInv, SEVERITY_WEIGHTS.fixEffortInv],
                    ] as [string, number, number][]).map(([label, val, w]) => (
                      <div key={label}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="text-ink-dim">{label}</span>
                          <span className="num text-ink-faint">
                            {val.toFixed(2)} × {w.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-raised">
                          <div
                            className={`sev-${f.severity} sev-bar h-full rounded-full transition-all duration-500`}
                            style={{ width: `${val * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-line pt-3 text-xs">
                      <span className="font-semibold text-ink">Total score</span>
                      <span className="num font-bold text-ink">{f.severityScore.toFixed(3)}</span>
                    </div>
                    <Link
                      href={`/triage#${f.id}`}
                      className="ui-btn ui-btn-secondary w-full text-xs"
                    >
                      Review this finding →
                    </Link>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
