"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { StepRecord } from "@/lib/types";
import { PERSONAS } from "@/data/personas";
import { EXTERNAL_TARGETS } from "@/data/externalTargets";
import { Avatar, Meter, OutcomeBadge } from "../components";
import { useToast } from "../toast";

const TARGET = EXTERNAL_TARGETS[0]; // demoblaze

export function ExternalRunner() {
  const [personaId, setPersonaId] = useState(PERSONAS[0]?.id ?? "");
  const [journeyId, setJourneyId] = useState(TARGET.journeys[0]?.id ?? "");
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<StepRecord[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [finished, setFinished] = useState<{ runId: string; outcome: string } | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const { pushToast } = useToast();

  const persona = PERSONAS.find((p) => p.id === personaId)!;

  function start() {
    esRef.current?.close();
    setSteps([]);
    setLogs([]);
    setFinished(null);
    setRunning(true);

    const es = new EventSource(
      `/api/run-external?target=${TARGET.id}&persona=${personaId}&journey=${journeyId}`,
    );
    esRef.current = es;

    es.onmessage = (e) => {
      const ev = JSON.parse(e.data);
      if (ev.type === "step") setSteps((s) => [...s, ev.step]);
      else if (ev.type === "log") setLogs((l) => [...l.slice(-40), ev.message]);
      else if (ev.type === "error") setLogs((l) => [...l, `ERROR: ${ev.message}`]);
      else if (ev.type === "run:end") {
        setFinished({ runId: ev.runId, outcome: ev.run.outcome });
        pushToast(
          `External run finished: ${ev.run.outcome}`,
          ev.run.outcome === "completed" ? "success" : "info",
        );
      } else if (ev.type === "done") {
        setRunning(false);
        es.close();
      }
    };
    es.onerror = () => {
      setRunning(false);
      es.close();
    };
  }

  function stop() {
    esRef.current?.close();
    setRunning(false);
    pushToast("External run stopped", "info");
  }

  const last = steps[steps.length - 1];

  return (
    <div className="space-y-5">
      {/* ---- Controls ---- */}
      <div className="panel flex flex-wrap items-end gap-4 p-4 sm:p-5">
        <label className="min-w-[180px] flex-1 text-xs">
          <span className="mb-1.5 block font-bold uppercase tracking-wider text-ink-faint">
            Persona
          </span>
          <select
            value={personaId}
            onChange={(e) => setPersonaId(e.target.value)}
            disabled={running}
            className="ui-select w-full"
          >
            {PERSONAS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.archetype}
              </option>
            ))}
          </select>
        </label>

        <label className="min-w-[160px] text-xs">
          <span className="mb-1.5 block font-bold uppercase tracking-wider text-ink-faint">
            Journey
          </span>
          <select
            value={journeyId}
            onChange={(e) => setJourneyId(e.target.value)}
            disabled={running}
            className="ui-select w-full"
          >
            {TARGET.journeys.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={running ? stop : start}
          className={`ui-btn ${running ? "ui-btn-danger" : "ui-btn-primary"} px-6 py-3`}
        >
          {running ? (
            <>
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
              Stop run
            </>
          ) : (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M6 4l15 8-15 8V4z" />
              </svg>
              Run external test
            </>
          )}
        </button>

        {running && (
          <span className="flex items-center gap-2 text-xs font-medium text-accent-soft">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            testing on {TARGET.name}…
          </span>
        )}

        {finished && (
          <div className="ml-auto flex items-center gap-2.5">
            <OutcomeBadge outcome={finished.outcome} />
            <Link href={`/replay/${finished.runId}`} className="ui-btn ui-btn-secondary text-xs">
              Open replay →
            </Link>
          </div>
        )}
      </div>

      {/* ---- Step stream + side panel ---- */}
      {(steps.length > 0 || running) && (
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          {/* steps */}
          <div className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">
                Step stream
              </span>
              <span className="num text-xs text-ink-dim">{steps.length} steps</span>
            </div>
            <div className="max-h-[440px] divide-y divide-line overflow-y-auto">
              {steps.length === 0 && (
                <div className="p-6 text-center">
                  <div className="shimmer h-10 rounded-xl" />
                  <p className="mt-2 text-xs text-ink-faint">
                    Launching browser and navigating to {TARGET.name}…
                  </p>
                </div>
              )}
              {steps.map((s) => (
                <div key={s.n} className="fade-up p-4 transition hover:bg-raised/40">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="num w-6 font-bold text-ink-faint">#{s.n}</span>
                    <span className="rounded-md border border-line bg-panel px-2 py-0.5 text-[11px] font-semibold text-ink-dim">
                      {s.stageId}
                    </span>
                    <span className="font-semibold text-accent-soft">{s.action.type}</span>
                    <span className="truncate text-ink">{s.action.targetLabel}</span>
                    <span className="num ml-auto shrink-0 text-ink-faint">
                      {(s.timing.totalMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink-dim">{s.thought}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="w-14 shrink-0 text-[11px] text-ink-faint">patience</span>
                    <Meter
                      value={s.cognition.patiencePct}
                      color={
                        s.cognition.patiencePct > 40 ? "var(--color-ok)" : "var(--color-crit)"
                      }
                      height={5}
                    />
                    <span className="num w-9 text-right text-[11px] font-semibold text-ink-dim">
                      {s.cognition.patiencePct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* side panel */}
          <div className="space-y-4">
            <div className="panel p-4">
              <div className="mb-3 flex items-center gap-3">
                <Avatar p={persona} size={36} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{persona.name}</p>
                  <p className="truncate text-xs text-ink-faint">{persona.archetype}</p>
                </div>
              </div>
              {last ? (
                <div className="space-y-2.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-faint">Cognitive load</span>
                    <span className="num font-bold text-ink">
                      {last.cognition.load} / {last.cognition.capacity}
                    </span>
                  </div>
                  <Meter
                    value={Math.min(100, (last.cognition.load / last.cognition.capacity) * 100)}
                    color={last.cognition.confused ? "var(--color-crit)" : "var(--color-primary)"}
                    height={6}
                  />
                  <p className="text-xs text-ink-faint">
                    Feeling: <span className="font-semibold text-ink">{last.feeling}</span>
                  </p>
                </div>
              ) : (
                <p className="text-xs text-ink-faint">Awaiting first step…</p>
              )}
            </div>

            <div className="panel overflow-hidden">
              <div className="border-b border-line px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-ink-faint">
                Console
              </div>
              <pre className="num max-h-[220px] overflow-auto bg-void/60 p-3 text-[11px] leading-relaxed text-ink-dim">
                {logs.join("\n") || "—"}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
