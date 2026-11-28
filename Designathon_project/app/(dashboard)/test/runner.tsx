"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { AppVersion } from "@/lib/types";
import { PERSONAS } from "@/data/personas";
import { JOURNEYS } from "@/data/journeys";
import { Avatar, Meter, OutcomeBadge } from "../components";
import { useToast } from "../toast";

interface Combo {
  personaId: string;
  journeyId: string;
  version: AppVersion;
}

interface LogEntry extends Combo {
  outcome: string;
  findings: number;
}

const QUEUE: Combo[] = (["v1", "v2"] as const).flatMap((version) =>
  JOURNEYS.flatMap((j) => PERSONAS.map((p) => ({ personaId: p.id, journeyId: j.id, version }))),
);

function runOne(combo: Combo): Promise<{ outcome: string; findings: number }> {
  return new Promise((resolve) => {
    const es = new EventSource(
      `/api/run?persona=${combo.personaId}&journey=${combo.journeyId}&version=${combo.version}`,
    );
    let result = { outcome: "stuck", findings: 0 };
    es.onmessage = (e) => {
      const ev = JSON.parse(e.data);
      if (ev.type === "run:end") result = { outcome: ev.run.outcome, findings: ev.run.findings.length };
      else if (ev.type === "done") {
        es.close();
        resolve(result);
      }
    };
    es.onerror = () => {
      es.close();
      resolve(result);
    };
  });
}

export function TestRunner() {
  const [status, setStatus] = useState<"idle" | "running" | "done">("idle");
  const [completed, setCompleted] = useState(0);
  const [activeCombo, setActiveCombo] = useState<Combo | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const cancelRef = useRef(false);
  const { pushToast } = useToast();

  async function start() {
    cancelRef.current = false;
    setStatus("running");
    setCompleted(0);
    setLog([]);

    for (let i = 0; i < QUEUE.length; i++) {
      if (cancelRef.current) break;
      const combo = QUEUE[i];
      setActiveCombo(combo);
      const result = await runOne(combo);
      setLog((l) => [...l, { ...combo, ...result }]);
      setCompleted(i + 1);
    }

    setActiveCombo(null);
    setStatus("done");
    if (!cancelRef.current) {
      pushToast(`Completed all ${QUEUE.length} simulated runs`, "success");
    } else {
      pushToast("Test run cancelled", "info");
    }
  }

  function stop() {
    cancelRef.current = true;
  }

  const persona = (id: string) => PERSONAS.find((p) => p.id === id)!;
  const journeyName = (id: string) => JOURNEYS.find((j) => j.id === id)?.name ?? id;
  const pct = Math.round((completed / QUEUE.length) * 100);

  return (
    <div className="space-y-5">
      <div className="panel px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={start}
            disabled={status === "running"}
            className="ui-btn ui-btn-primary px-5 py-2.5 font-display text-sm"
          >
            {status === "running" ? (
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M6 4l15 8-15 8V4z" />
              </svg>
            )}
            {status === "idle" && "Run test"}
            {status === "running" && "Running…"}
            {status === "done" && "Re-run"}
          </button>

          {status === "running" && (
            <button type="button" onClick={stop} className="ui-btn ui-btn-danger py-2.5 text-xs">
              Stop
            </button>
          )}

          {status !== "idle" && (
            <div className="flex flex-1 flex-col gap-1 min-w-[180px]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink-dim">
                  {activeCombo
                    ? `${persona(activeCombo.personaId).name} · ${journeyName(activeCombo.journeyId)} (${activeCombo.version})`
                    : "Suite complete"}
                </span>
                <span className="num font-semibold text-ink">
                  {completed}/{QUEUE.length} ({pct}%)
                </span>
              </div>
              <Meter
                value={pct}
                color={status === "done" ? "var(--color-ok)" : "var(--color-primary)"}
                height={6}
              />
            </div>
          )}

          {status === "idle" && (
            <>
              <span className="text-xs text-ink-faint">
                5 personas × 3 journeys × 2 versions = {QUEUE.length} runs
              </span>
              <div className="ml-auto flex flex-wrap items-center gap-2.5">
                <Link href="/live" className="ui-btn ui-btn-outline py-2 text-xs">
                  Live studio
                </Link>
                <Link href="/results" className="ui-btn ui-btn-secondary py-2 text-xs">
                  View latest results
                </Link>
              </div>
            </>
          )}

          {status === "done" && (
            <Link
              href="/results"
              className="ui-btn ml-auto border border-ok/40 bg-ok/12 text-ok hover:bg-ok/20 py-2.5 text-xs"
            >
              View results →
            </Link>
          )}
        </div>
      </div>

      {status !== "idle" && (
        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">
              Execution progress
            </span>
            <span className="num text-xs text-ink-dim">{log.length} finished</span>
          </div>
          <div className="max-h-[420px] divide-y divide-line overflow-y-auto">
            {log.length === 0 && (
              <div className="space-y-2 p-6">
                <div className="shimmer h-10 w-full rounded-xl" />
                <p className="text-center text-xs text-ink-faint">
                  Warming up browser routes and launching the first persona…
                </p>
              </div>
            )}
            {[...log].reverse().map((entry, i) => (
              <div key={log.length - i} className="fade-up flex flex-wrap items-center gap-3 px-5 py-3.5 transition hover:bg-raised/45">
                <Avatar p={persona(entry.personaId)} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {persona(entry.personaId).name}
                    <span className="font-normal text-ink-dim">
                      {" "}· {journeyName(entry.journeyId)} · <code className="num text-xs">{entry.version}</code>
                    </span>
                  </p>
                </div>
                <span className="num shrink-0 text-xs text-ink-faint">{entry.findings} findings</span>
                <OutcomeBadge outcome={entry.outcome} />
                <Link
                  href={`/replay/${entry.version}__${entry.journeyId}__${entry.personaId}`}
                  className="ui-btn ui-btn-ghost px-2.5 py-1 text-xs"
                >
                  Replay →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
