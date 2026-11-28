import type { AppVersion } from "@/lib/types";
import { allFindings, listRuns, personas } from "@/lib/store";
import { EmptyState, PageHeader, VersionToggle } from "../components";
import { FindingsList } from "./list";

export const dynamic = "force-dynamic";

export default async function FindingsPage({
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
        title="No findings yet"
        description="Nothing has been tested in this session yet. Run the agent suite to collect prioritized UX and accessibility findings."
      />
    );
  }

  const findings = allFindings(version, runs);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Prioritized Report"
        title="UX &amp; Accessibility Findings"
        description="Deduplicated across personas and ranked by a published 5-term severity formula. Every row carries the DOM measurement and threshold failed."
        actions={
          <>
            <VersionToggle basePath="/findings" version={version === "v2" ? "v2" : "v1"} />
            <a
              href={`/api/export?v=${version}&format=csv`}
              className="ui-btn ui-btn-secondary text-xs"
            >
              Export CSV
            </a>
          </>
        }
      />

      {findings.length === 0 ? (
        <div className="panel p-8 text-center text-sm text-ink-dim">
          No findings recorded for {version} yet.
        </div>
      ) : (
        <FindingsList findings={findings} personas={personas} />
      )}
    </div>
  );
}
