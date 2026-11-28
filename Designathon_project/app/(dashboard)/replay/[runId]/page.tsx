import Link from "next/link";
import { notFound } from "next/navigation";
import { getRun, personaById } from "@/lib/store";
import { JOURNEY_BY_ID } from "@/data/journeys";
import { findBuiltinJourney } from "@/data/externalTargets";
import { Player } from "./player";

export const dynamic = "force-dynamic";

export default async function ReplayPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const run = getRun(decodeURIComponent(runId));
  if (!run) notFound();

  const persona = personaById[run.personaId];
  // Internal journeys (checkout/signup) are version-agnostic data; external
  // journeys (demoblaze) live in a separate registry — see data/externalTargets.ts.
  const journey = JOURNEY_BY_ID[run.journeyId] ?? findBuiltinJourney(run.journeyId);
  if (!persona || !journey) notFound();

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-ink-faint">
        <Link href="/results" className="font-medium transition hover:text-ink">
          ← Results
        </Link>
        <span>/</span>
        <span>Replay</span>
        <span>/</span>
        <span className="truncate font-semibold text-ink-dim">{persona.name} · {journey.name}</span>
      </div>
      <Player run={run} persona={persona} journey={journey} />
    </div>
  );
}
