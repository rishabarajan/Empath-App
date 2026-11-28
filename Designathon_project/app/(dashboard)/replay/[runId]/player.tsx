"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Persona, Run } from "@/lib/types";
import { Avatar, CATEGORY_COLOR, Meter, OutcomeBadge } from "../../components";

type Lens = "normal" | "persona" | "protanopia" | "screenreader";

const FEELING_COLOR: Record<string, string> = {
  calm: "#10B981",
  focused: "#38BDF8",
  pleased: "#10B981",
  hesitant: "#F59E0B",
  confused: "#F97316",
  frustrated: "#EF4444",
  defeated: "#EF4444",
};

export function Player({
  run,
  persona,
  journey,
}: {
  run: Run;
  persona: Persona;
  journey: { name: string };
}) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lens, setLens] = useState<Lens>("normal");
  const [zoomed, setZoomed] = useState(false);

  const step = run.steps[i];
  const vw = persona.perception.viewport.width;
  const vh = persona.perception.viewport.height;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      setI((n) => (n + 1 >= run.steps.length ? (setPlaying(false), n) : n + 1));
    }, 1600);
    return () => clearTimeout(t);
  }, [playing, i, run.steps.length]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomed(false);
        return;
      }
      if (zoomed) return;
      if (e.key === "ArrowRight") setI((n) => Math.min(run.steps.length - 1, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
      if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [run.steps.length, zoomed]);

  const lensClass = useMemo(() => {
    if (lens === "persona") return persona.perception.lensClass || "";
    if (lens === "protanopia") return "lens-protanopia";
    return "";
  }, [lens, persona]);

  const target =
    step?.action.elementIndex !== null && step?.action.elementIndex !== undefined
      ? step.snapshot.elements[step.action.elementIndex]
      : null;

  if (!step) return <p className="text-ink-dim">This run has no steps.</p>;

  const loadPct = Math.min(100, (step.cognition.load / step.cognition.capacity) * 100);

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------- header */}
      <div className="panel flex flex-wrap items-center gap-4 p-5">
        <Avatar p={persona} size={46} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg font-bold leading-tight text-ink sm:text-xl">
            {persona.name} <span className="font-normal text-ink-dim">attempts</span> {journey.name}
          </h1>
          <p className="mt-0.5 text-xs text-ink-faint">
            {persona.archetype} · <code className="text-ink-dim">{run.appVersion}</code> · {run.steps.length} steps ·{" "}
            <span className="num">{(run.summary.totalEffortMs / 1000).toFixed(1)}s</span> simulated effort
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <OutcomeBadge outcome={run.outcome} />
          {(run.appVersion === "v1" || run.appVersion === "v2") && (
            <Link
              href={`/replay/${run.appVersion === "v1" ? "v2" : "v1"}__${run.journeyId}__${run.personaId}`}
              className="ui-btn ui-btn-outline text-xs"
            >
              Same run on {run.appVersion === "v1" ? "v2" : "v1"} →
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
        {/* ------------------------------------------------- viewport */}
        <div className="panel overflow-hidden">
          <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-crit/60" />
              <span className="h-2.5 w-2.5 rounded-full bg-med/60" />
              <span className="h-2.5 w-2.5 rounded-full bg-low/60" />
            </div>
            <code className="num ml-2 truncate text-xs text-ink-dim">{step.snapshot.path}</code>
            <span className="num ml-auto text-xs text-ink-faint">
              {vw}×{vh}
            </span>
          </div>

          {/* empathy lens control */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                Empathy lens
              </span>
              {(
                [
                  ["normal", "Actual"],
                  ["persona", `As ${persona.name.split(" ")[0]} sees it`],
                  ["protanopia", "Colour-blind"],
                  ["screenreader", "Screen reader"],
                ] as [Lens, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLens(k)}
                  className={`ui-tab text-xs ${lens === k ? "ui-tab-active" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {lens !== "screenreader" && (
              <button
                type="button"
                onClick={() => setZoomed(true)}
                className="ui-btn ui-btn-ghost px-2.5 py-1 text-xs"
              >
                Expand screenshot ↗
              </button>
            )}
          </div>

          <div className="relative bg-void/90 p-4">
            {lens === "screenreader" ? (
              <ScreenReaderView step={step} />
            ) : (
              <div
                className="group relative mx-auto cursor-zoom-in overflow-hidden rounded-xl border border-line transition hover:border-primary/50"
                style={{ maxWidth: Math.min(vw, 760) }}
                onClick={() => setZoomed(true)}
                title="Click to inspect full-size screenshot"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={step.snapshot.screenshot}
                  alt={`Step ${step.n} — ${step.snapshot.path}`}
                  className={`w-full transition-transform duration-300 group-hover:scale-[1.01] ${lensClass}`}
                />
                {target && target.bbox.width > 0 && (
                  <span
                    className="pulse-ring pointer-events-none absolute rounded-md ring-2 ring-primary"
                    style={{
                      left: `${(target.bbox.x / vw) * 100}%`,
                      top: `${(target.bbox.y / vh) * 100}%`,
                      width: `${(target.bbox.width / vw) * 100}%`,
                      height: `${(target.bbox.height / vh) * 100}%`,
                    }}
                  />
                )}
                {lens === "persona" && persona.perception.fontScale > 1 && (
                  <span className="absolute right-3 top-3 rounded-md border border-line bg-void/85 px-2.5 py-1 text-[11px] font-semibold text-ink-dim backdrop-blur-sm">
                    browser zoom {Math.round(persona.perception.fontScale * 100)}%
                  </span>
                )}
              </div>
            )}
          </div>

          {/* ------------------------------------------- transport */}
          <div className="border-t border-line px-4 py-3.5">
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setI((n) => Math.max(0, n - 1));
                }}
                disabled={i === 0}
                className="ui-btn ui-btn-outline h-9 w-9 p-0 text-xs"
                aria-label="Previous step"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="ui-btn ui-btn-primary h-9 w-9 p-0"
                aria-label={playing ? "Pause replay" : "Play replay"}
              >
                {playing ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M7 4.5v15l13-7.5z" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setI((n) => Math.min(run.steps.length - 1, n + 1));
                }}
                disabled={i === run.steps.length - 1}
                className="ui-btn ui-btn-outline h-9 w-9 p-0 text-xs"
                aria-label="Next step"
              >
                →
              </button>
              <input
                type="range"
                min={0}
                max={run.steps.length - 1}
                value={i}
                onChange={(e) => {
                  setPlaying(false);
                  setI(Number(e.target.value));
                }}
                className="mx-1 min-w-[90px] flex-1 accent-[var(--color-primary)]"
                aria-label="Scrub through steps"
              />
              <span className="num ml-auto shrink-0 text-xs font-medium text-ink-dim">
                step {step.n}/{run.steps.length}
              </span>
            </div>

            {/* timeline strip — one cell per step, coloured by feeling */}
            <div className="flex gap-1.5">
              {run.steps.map((s, idx) => (
                <button
                  key={s.n}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setI(idx);
                  }}
                  title={`Step ${s.n} — ${s.stageId} — ${s.feeling}`}
                  className={`h-7 flex-1 rounded-md transition ${
                    idx === i ? "ring-2 ring-primary" : "hover:opacity-85"
                  }`}
                  style={{
                    background: `color-mix(in oklab, ${FEELING_COLOR[s.feeling] ?? "#555"} ${
                      idx === i ? 65 : 35
                    }%, var(--color-surface))`,
                  }}
                >
                  <span className="num text-[11px] font-semibold text-ink">{s.n}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* --------------------------------------------- instrument panel */}
        <div className="space-y-4">
          {/* monologue */}
          <div className="panel p-5">
            <div className="mb-2.5 flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: FEELING_COLOR[step.feeling] ?? "#888" }}
              />
              <span className="text-xs font-bold uppercase tracking-wider text-ink-dim">
                {step.feeling}
              </span>
              <span className="num ml-auto text-xs text-ink-faint">
                confidence {Math.round(step.confidence * 100)}%
              </span>
            </div>
            <p className="text-sm leading-relaxed text-ink">{step.thought}</p>
            <p className="mt-3 border-l-2 border-line-bright pl-3 text-xs italic text-ink-dim">
              {step.action.rationale}
            </p>
            {step.aiInsight && (
              <p className="mt-3 rounded-xl border border-primary/35 bg-primary/10 px-3 py-2 text-xs leading-snug text-accent-soft">
                <span className="font-bold">✨ AI:</span> {step.aiInsight}
              </p>
            )}
          </div>

          {/* meters */}
          <div className="panel space-y-4 p-5">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">Patience</span>
                <span className="num text-sm font-bold text-ink">{step.cognition.patiencePct}%</span>
              </div>
              <Meter
                value={step.cognition.patiencePct}
                color={
                  step.cognition.patiencePct > 50
                    ? "var(--color-ok)"
                    : step.cognition.patiencePct > 20
                      ? "var(--color-med)"
                      : "var(--color-crit)"
                }
                height={8}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">
                  Cognitive load
                </span>
                <span
                  className="num text-sm font-bold"
                  style={{ color: step.cognition.confused ? "var(--color-crit)" : "var(--color-ink)" }}
                >
                  {step.cognition.load} / {step.cognition.capacity}
                </span>
              </div>
              <Meter
                value={loadPct}
                color={step.cognition.confused ? "var(--color-crit)" : "var(--color-primary)"}
                height={8}
              />
              {step.cognition.confused && (
                <p className="mt-1.5 text-xs font-medium text-crit">
                  over capacity by {step.cognition.overloadBy} units
                </p>
              )}
              <div className="mt-3 grid grid-cols-5 gap-1 text-center">
                {Object.entries(step.cognition.loadBreakdown).map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-panel/80 py-1.5" title={`${k}: ${v}`}>
                    <div className="num text-xs font-semibold text-ink">{v}</div>
                    <div className="truncate text-[10px] uppercase tracking-wide text-ink-faint">
                      {k.slice(0, 5)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* timing */}
          <div className="panel p-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-faint">
              Time on step — <span className="num text-ink">{(step.timing.totalMs / 1000).toFixed(1)}s</span>
            </p>
            <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-raised">
              {[
                ["read", step.timing.readMs, "#38BDF8"],
                ["decide", step.timing.decideMs, "#A855F7"],
                ["act", step.timing.actMs, "#F97316"],
                [
                  "friction",
                  Math.max(0, step.timing.totalMs - step.timing.readMs - step.timing.decideMs - step.timing.actMs),
                  "#EF4444",
                ],
              ].map(([k, v, c]) => (
                <div
                  key={k as string}
                  style={{ width: `${((v as number) / step.timing.totalMs) * 100}%`, background: c as string }}
                  title={`${k}: ${v}ms`}
                />
              ))}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {[
                ["Read", `${step.timing.readMs}ms`],
                ["Decide (Hick)", `${step.timing.decideMs}ms · ${step.timing.hickBits} bits`],
                ["Acquire (Fitts)", `${step.timing.actMs}ms · ${step.timing.fittsBits} bits`],
                ["Travel", `${step.timing.travelPx}px`],
                ["Target", `${step.timing.targetWidthPx}px`],
                ["Effective width", `${step.timing.effectiveWidthPx}px`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <dt className="text-ink-faint">{k}</dt>
                  <dd className="num text-ink-dim">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* friction on this step */}
          <div className="panel p-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-faint">
              Friction detected here ({step.frictionEvents.length})
            </p>
            <div className="max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
              {step.frictionEvents.length === 0 && (
                <p className="text-xs text-ink-faint">Nothing flagged on this screen.</p>
              )}
              {step.frictionEvents.map((e, n) => (
                <div key={`${e.rule}-${n}`} className="rounded-xl border border-line bg-panel/75 p-3">
                  <div className="mb-1.5 flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: CATEGORY_COLOR[e.category] ?? "#888" }}
                    />
                    <code className="text-[11px] font-semibold text-ink">{e.rule}</code>
                    {e.wcag && (
                      <span className="ml-auto rounded-md bg-raised px-2 py-0.5 text-[10px] font-semibold text-ink-dim">
                        WCAG {e.wcag.level}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-snug text-ink-dim">{e.message}</p>
                  {e.measured !== null && (
                    <p className="num mt-1.5 text-[11px] text-ink-faint">
                      measured {String(e.measured)}
                      {e.unit ?? ""} · threshold {String(e.threshold)}
                      {e.unit ?? ""}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Screenshot inspection modal */}
      {zoomed && lens !== "screenreader" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-void/85 p-4 backdrop-blur-md"
          onClick={() => setZoomed(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Expanded step screenshot"
        >
          <div
            className="modal-in relative max-h-[90vh] w-full max-w-5xl overflow-auto rounded-2xl border border-line-bright bg-panel p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">
                Step {step.n} — <code className="text-accent-soft">{step.snapshot.path}</code>
              </p>
              <button
                type="button"
                onClick={() => setZoomed(false)}
                className="ui-btn ui-btn-outline px-3 py-1.5 text-xs"
              >
                Close (Esc)
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={step.snapshot.screenshot}
              alt={`Step ${step.n} full preview`}
              className={`w-full rounded-xl border border-line ${lensClass}`}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/** What a screen reader would linearly announce on this screen. */
function ScreenReaderView({ step }: { step: any }) {
  const items = step.snapshot.elements.filter((e: any) => e.visible && !e.ariaHidden);
  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-3 text-xs text-ink-dim">
        Linear announcement order — this is the entire page as a screen-reader user receives it.
      </p>
      <ol className="num space-y-1.5 text-xs">
        {items.map((e: any, n: number) => {
          const unnamed = !e.accessibleName?.trim();
          return (
            <li
              key={n}
              className="flex gap-3 rounded-lg border border-line bg-panel/80 px-3 py-2"
              style={unnamed ? { borderColor: "rgba(239, 68, 68, 0.45)" } : undefined}
            >
              <span className="w-6 shrink-0 text-ink-faint">{n + 1}</span>
              <span className="shrink-0 font-semibold text-accent-soft">{e.role}</span>
              <span className={unnamed ? "font-medium text-crit" : "text-ink-dim"}>
                {unnamed ? "(no accessible name — announced as blank)" : e.accessibleName.slice(0, 70)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
