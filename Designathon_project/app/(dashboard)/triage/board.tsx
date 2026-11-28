"use client";

import { useMemo, useState, useTransition } from "react";
import type { Finding, Persona, SeverityBucket, TriageStore } from "@/lib/types";
import { Avatar, Meter, SeverityChip } from "../components";
import { useToast } from "../toast";

const SEVERITIES: SeverityBucket[] = ["critical", "high", "medium", "low"];

export function TriageBoard({
  findings,
  personas,
  initial,
  version,
}: {
  findings: Finding[];
  personas: Persona[];
  initial: TriageStore;
  version: string;
}) {
  const [store, setStore] = useState<TriageStore>(initial);
  const [filter, setFilter] = useState<"new" | "accepted" | "rejected" | "all">("new");
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();
  const [reviewer, setReviewer] = useState("UX lead");
  const { pushToast } = useToast();

  async function decide(
    f: Finding,
    patch: { status?: string; severityOverride?: SeverityBucket | null; note?: string },
    feedback?: string,
  ) {
    const next: TriageStore = {
      ...store,
      [f.fingerprint]: {
        fingerprint: f.fingerprint,
        status: (patch.status as any) ?? store[f.fingerprint]?.status ?? "new",
        severityOverride:
          patch.severityOverride !== undefined
            ? patch.severityOverride
            : store[f.fingerprint]?.severityOverride ?? null,
        note: patch.note ?? store[f.fingerprint]?.note ?? "",
        reviewer,
        decidedAt: new Date().toISOString(),
      },
    };
    setStore(next);
    startTransition(async () => {
      try {
        const res = await fetch("/api/triage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...next[f.fingerprint] }),
        });
        if (!res.ok) throw new Error("Save failed");
        if (feedback) pushToast(feedback, "success");
      } catch {
        pushToast("Failed to save triage decision", "error");
      }
    });
  }

  const statusOf = (f: Finding) => store[f.fingerprint]?.status ?? "new";

  const counts = useMemo(
    () => ({
      new: findings.filter((f) => statusOf(f) === "new").length,
      accepted: findings.filter((f) => statusOf(f) === "accepted").length,
      rejected: findings.filter((f) => statusOf(f) === "rejected").length,
      all: findings.length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [findings, store],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((f) => {
      if (filter !== "all" && statusOf(f) !== filter) return false;
      if (q) {
        const hay = `${f.title} ${f.rule} ${f.journeyId} ${f.stageId} ${f.explanation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findings, store, filter, query]);

  const reviewedCount = counts.accepted + counts.rejected;
  const reviewPct = findings.length > 0 ? Math.round((reviewedCount / findings.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Review progress + toolbar */}
      <div className="panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">
              Review progress
            </span>
            <span className="num text-xs font-semibold text-ink">
              {reviewedCount} / {findings.length} triaged ({reviewPct}%)
            </span>
          </div>
          <div className="w-full sm:w-64">
            <Meter value={reviewPct} color="var(--color-primary)" height={6} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-line/70 pt-3.5">
          <div className="ui-tabs">
            {(["new", "accepted", "rejected", "all"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`ui-tab capitalize ${filter === k ? "ui-tab-active" : ""}`}
              >
                {k} <span className="num ml-1 opacity-75">{counts[k]}</span>
              </button>
            ))}
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter findings…"
            aria-label="Filter review items"
            className="ui-input min-w-[180px] flex-1 sm:max-w-xs"
          />

          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 text-xs text-ink-faint">
              Reviewer
              <input
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
                className="ui-input w-28 py-1.5 text-xs"
              />
            </label>
            <a
              href={`/api/export?v=${version}&format=csv&accepted=1`}
              className={`ui-btn text-xs ${
                counts.accepted > 0
                  ? "border border-ok/40 bg-ok/12 text-ok hover:bg-ok/20"
                  : "pointer-events-none border border-line text-ink-faint opacity-50"
              }`}
            >
              Export {counts.accepted} accepted → Jira CSV
            </a>
            {pending && <span className="num text-[11px] text-accent-soft">saving…</span>}
          </div>
        </div>
      </div>

      {/* Cards */}
      <div className="space-y-3">
        {shown.length === 0 && (
          <div className="panel p-8 text-center text-sm text-ink-dim">
            No findings in &ldquo;{filter}&rdquo;{query ? ` matching "${query}"` : ""}.
          </div>
        )}

        {shown.map((f) => {
          const t = store[f.fingerprint];
          const status = statusOf(f);
          const effective = t?.severityOverride ?? f.severity;
          return (
            <article
              key={f.id}
              id={f.id}
              className="panel p-5 transition"
              style={
                status === "accepted"
                  ? { borderColor: "rgba(16, 185, 129, 0.38)" }
                  : status === "rejected"
                    ? { opacity: 0.6 }
                    : undefined
              }
            >
              <div className="flex flex-wrap items-start gap-4">
                <SeverityChip s={effective} />
                <div className="min-w-[240px] flex-1">
                  <h3 className="text-[15px] font-semibold text-ink">{f.title}</h3>
                  <p className="mt-0.5 text-xs text-ink-faint">
                    <code>{f.rule}</code> · {f.journeyId}/{f.stageId} · score{" "}
                    <span className="num font-semibold text-ink-dim">{f.severityScore.toFixed(2)}</span>
                    {t?.severityOverride && (
                      <span className="ml-1.5 text-accent-soft">(overridden from {f.severity})</span>
                    )}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-dim">{f.explanation}</p>
                  <p className="mt-2.5 rounded-xl border border-ok/25 bg-ok/8 p-3 text-xs leading-relaxed text-ink-dim">
                    <b className="text-ok">Suggested Fix:</b> {f.suggestedFix}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  {f.personaIds.map((pid) => {
                    const p = personas.find((x) => x.id === pid);
                    return p ? <Avatar key={pid} p={p} size={24} /> : null;
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextStatus = status === "accepted" ? "new" : "accepted";
                    decide(
                      f,
                      { status: nextStatus },
                      nextStatus === "accepted" ? "Finding accepted" : "Moved back to New",
                    );
                  }}
                  className={`ui-btn px-3 py-1.5 text-xs ${
                    status === "accepted"
                      ? "border border-ok/45 bg-ok/18 text-ok"
                      : "border border-line text-ink-dim hover:border-ok/45 hover:text-ok"
                  }`}
                >
                  ✓ Accept
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextStatus = status === "rejected" ? "new" : "rejected";
                    decide(
                      f,
                      { status: nextStatus },
                      nextStatus === "rejected" ? "Finding rejected" : "Moved back to New",
                    );
                  }}
                  className={`ui-btn px-3 py-1.5 text-xs ${
                    status === "rejected"
                      ? "border border-crit/45 bg-crit/18 text-crit"
                      : "border border-line text-ink-dim hover:border-crit/45 hover:text-crit"
                  }`}
                >
                  ✕ Reject
                </button>

                <span className="mx-1 hidden h-5 w-px bg-line sm:inline-block" />
                <span className="text-xs text-ink-faint">Override severity</span>
                {SEVERITIES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      const nextSev = effective === s ? null : s;
                      decide(
                        f,
                        { severityOverride: nextSev },
                        nextSev ? `Severity set to ${nextSev}` : "Severity reset",
                      );
                    }}
                    title={`Set severity to ${s}`}
                    className={`sev-${s} rounded-md px-2.5 py-1 text-[11px] font-bold uppercase transition ${
                      t?.severityOverride === s
                        ? "sev-chip"
                        : "border border-line bg-panel text-ink-faint hover:border-line-bright hover:text-ink"
                    }`}
                  >
                    {s[0]}
                  </button>
                ))}

                <input
                  defaultValue={t?.note ?? ""}
                  onBlur={(e) => {
                    if (e.target.value !== (t?.note ?? "")) {
                      decide(f, { note: e.target.value }, "Reviewer note saved");
                    }
                  }}
                  placeholder="Reviewer note (saved on blur)…"
                  aria-label="Reviewer note"
                  className="ui-input ml-auto w-full min-w-[200px] sm:max-w-sm"
                />
              </div>

              {t?.decidedAt && status !== "new" && (
                <p className="mt-2.5 text-[11px] text-ink-faint">
                  Marked <span className="font-semibold text-ink-dim">{status}</span> by {t.reviewer} ·{" "}
                  {new Date(t.decidedAt).toLocaleString()}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
