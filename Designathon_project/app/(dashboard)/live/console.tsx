"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { Journey, Persona, StepRecord } from "@/lib/types";
import { Avatar, Meter, OutcomeBadge } from "../components";
import { useToast } from "../toast";

export function LiveConsole({
  personas,
  journeys,
}: {
  personas: Persona[];
  journeys: Journey[];
}) {
  const [personaId, setPersonaId] = useState(personas[0]?.id ?? "");
  const [journeyId, setJourneyId] = useState(journeys[0]?.id ?? "");
  const [version, setVersion] = useState<"v1" | "v2">("v1");
  const [aiMode, setAiMode] = useState(false);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<StepRecord[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [finished, setFinished] = useState<{ runId: string; outcome: string } | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const { pushToast } = useToast();

  const persona = personas.find((p) => p.id === personaId)!;

  function start() {
    esRef.current?.close();
    setSteps([]);
    setLogs([]);
    setFinished(null);
    setRunning(true);

    const es = new EventSource(
      `/api/run?persona=${personaId}&journey=${journeyId}&version=${version}${aiMode ? "&ai=1" : ""}`,
    );
    esRef.current = es;

    es.onmessage = (e) => {
      const ev = JSON.parse(e.data);
      if (ev.type === "step") setSteps((s) => [...s, ev.step]);
      else if (ev.type === "log") setLogs((l) => [...l.slice(-40), ev.message]);
      else if (ev.type === "error") setLogs((l) => [...l, `ERROR: ${ev.message}`]);
      else if (ev.type === "run:end") {
        setFinished({ runId: ev.runId, outcome: ev.run.outcome });
        pushToast(`Live run finished: ${ev.run.outcome}`, ev.run.outcome === "completed" ? "success" : "info");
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
    pushToast("Live run stopped", "info");
  }

  const last = steps[steps.length - 1];

  return (
    <div className="space-y-5">
      {/* controls */}
      <div className="panel flex flex-wrap items-end gap-4 p-5">
        <label className="min-w-[200px] flex-1 text-xs">
          <span className="mb-1.5 block font-bold uppercase tracking-wider text-ink-faint">Persona</span>
          <select
            value={personaId}
            onChange={(e) => setPersonaId(e.target.value)}
            disabled={running}
            className="ui-select w-full"
          >
            {personas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.archetype}
              </option>
            ))}
          </select>
        </label>

        <label className="min-w-[170px] text-xs">
          <span className="mb-1.5 block font-bold uppercase tracking-wider text-ink-faint">Journey</span>
          <select
            value={journeyId}
            onChange={(e) => setJourneyId(e.target.value)}
            disabled={running}
            className="ui-select w-full"
          >
            {journeys.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </label>

        <label className="min-w-[150px] text-xs">
          <span className="mb-1.5 block font-bold uppercase tracking-wider text-ink-faint">Build</span>
          <select
            value={version}
            onChange={(e) => setVersion(e.target.value as "v1" | "v2")}
            disabled={running}
            className="ui-select w-full"
          >
            <option value="v1">v1 (baseline)</option>
            <option value="v2">v2 (after fixes)</option>
          </select>
        </label>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-medium text-ink-dim">
          <input
            type="checkbox"
            checked={aiMode}
            onChange={(e) => setAiMode(e.target.checked)}
            disabled={running}
            className="h-4 w-4 accent-[var(--color-primary)]"
          />
          ✨ Gen AI vision critique
        </label>

        <button
          type="button"
          onClick={running ? stop : start}
          className={`ui-btn ${running ? "ui-btn-danger" : "ui-btn-primary"}`}
        >
          {running ? "Stop run" : "Run agent live"}
        </button>

        {running && (
          <span className="flex items-center gap-2 text-xs font-medium text-accent-soft">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            driving headless Chromium…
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

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        {/* step stream */}
        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">
              Step stream
            </span>
            <span className="num text-xs text-ink-dim">{steps.length} steps</span>
          </div>
          <div className="max-h-[540px] divide-y divide-line overflow-y-auto">
            {steps.length === 0 && (
              <div className="p-8 text-center">
                {running ? (
                  <div className="space-y-3">
                    <div className="shimmer h-12 rounded-xl" />
                    <p className="text-xs text-ink-faint">Launching browser and navigating…</p>
                  </div>
                ) : (
                  <p className="text-sm text-ink-faint">
                    Select a persona, journey and build, then press <b>Run agent live</b>.
                  </p>
                )}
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
                {s.aiInsight && (
                  <p className="mt-2 rounded-lg border border-primary/35 bg-primary/10 px-3 py-1.5 text-xs leading-snug text-accent-soft">
                    <span className="font-bold">✨ AI:</span> {s.aiInsight}
                  </p>
                )}
                <div className="mt-2.5 flex items-center gap-3">
                  <span className="w-16 shrink-0 text-[11px] text-ink-faint">patience</span>
                  <Meter
                    value={s.cognition.patiencePct}
                    color={s.cognition.patiencePct > 40 ? "var(--color-ok)" : "var(--color-crit)"}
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

        {/* live gauges */}
        <div className="space-y-4">
          <div className="panel p-5">
            <div className="mb-4 flex items-center gap-3">
              <Avatar p={persona} size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{persona.name}</p>
                <p className="truncate text-xs text-ink-faint">{persona.archetype}</p>
              </div>
            </div>
            {last ? (
              <div className="space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-ink-faint">Cognitive load</span>
                  <span className="num font-bold text-ink">
                    {last.cognition.load} / {last.cognition.capacity}
                  </span>
                </div>
                <Meter
                  value={Math.min(100, (last.cognition.load / last.cognition.capacity) * 100)}
                  color={last.cognition.confused ? "var(--color-crit)" : "var(--color-primary)"}
                  height={7}
                />
                <p className="text-xs text-ink-faint">
                  Current state: <span className="font-semibold text-ink">{last.feeling}</span>
                </p>
              </div>
            ) : (
              <p className="text-xs text-ink-faint">Awaiting first step telemetry…</p>
            )}
          </div>

          <div className="panel overflow-hidden">
            <div className="border-b border-line px-4 py-3 text-xs font-bold uppercase tracking-wider text-ink-faint">
              Agent console log
            </div>
            <pre className="num max-h-[280px] overflow-auto bg-void/60 p-3.5 text-[11px] leading-relaxed text-ink-dim">
              {logs.join("\n") || "—"}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
