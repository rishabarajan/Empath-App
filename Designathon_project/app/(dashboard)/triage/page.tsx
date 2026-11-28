import type { AppVersion } from "@/lib/types";
import { allFindings, listRuns, personas, readTriage } from "@/lib/store";
import { EmptyState, PageHeader, VersionToggle } from "../components";
import { TriageBoard } from "./board";

export const dynamic = "force-dynamic";

export default async function TriagePage({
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
        title="Nothing to review yet"
        description="Run the test suite first so findings can be triaged, annotated, and exported to Jira."
      />
    );
  }

  const findings = allFindings(version, runs);
  const triage = readTriage();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Human-in-the-Loop Triage"
        title="Review &amp; acceptance"
        description="The agent proposes; a human decides. Accept real issues, reject noise, or override severity where needed. Decisions persist to disk and drive the Jira export."
        actions={<VersionToggle basePath="/triage" version={version === "v2" ? "v2" : "v1"} />}
      />

      <TriageBoard findings={findings} personas={personas} initial={triage} version={version} />
    </div>
  );
}
