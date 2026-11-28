import { NextResponse } from "next/server";
import type { AppVersion } from "@/lib/types";
import { allFindings, listRuns, readTriage } from "@/lib/store";

/* Export accepted findings as Jira-importable CSV or JSON. */

const PRIORITY: Record<string, string> = {
  critical: "Highest", high: "High", medium: "Medium", low: "Low",
};

function csvCell(v: unknown): string {
  const s = String(v ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const version = (url.searchParams.get("v") === "v2" ? "v2" : "v1") as AppVersion;
  const format = url.searchParams.get("format") ?? "csv";
  const onlyAccepted = url.searchParams.get("accepted") === "1";

  const triage = readTriage();
  let findings = allFindings(version, listRuns());
  if (onlyAccepted) findings = findings.filter((f) => triage[f.fingerprint]?.status === "accepted");

  const rows = findings.map((f) => {
    const t = triage[f.fingerprint];
    const severity = t?.severityOverride ?? f.severity;
    return {
      Summary: f.title,
      IssueType: "Bug",
      Priority: PRIORITY[severity] ?? "Medium",
      Labels: `ux-agent ${f.category} ${f.rule} ${version}`.replace(/\s+/g, " "),
      Components: f.journeyId,
      Description: [
        f.explanation,
        "",
        `Measured: ${f.evidence.measured ?? "n/a"}${f.evidence.unit ?? ""}`,
        `Threshold: ${f.evidence.threshold ?? "n/a"}${f.evidence.unit ?? ""}`,
        f.evidence.selector ? `Selector: ${f.evidence.selector}` : "",
        f.wcag ? `WCAG: ${f.wcag.criterion} (level ${f.wcag.level})` : "",
        `Personas affected: ${f.personaIds.join(", ")}`,
        `Severity score: ${f.severityScore.toFixed(3)} (${severity})`,
        "",
        `Suggested fix: ${f.suggestedFix}`,
        t?.note ? `\nReviewer note: ${t.note}` : "",
      ].filter(Boolean).join("\n"),
      Status: t?.status ?? "new",
      Reviewer: t?.reviewer ?? "",
    };
  });

  if (format === "json") {
    return NextResponse.json(rows, {
      headers: { "Content-Disposition": `attachment; filename="empath-${version}.json"` },
    });
  }

  const headers = ["Summary", "IssueType", "Priority", "Labels", "Components", "Description", "Status", "Reviewer"];
  const csv = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => csvCell((r as any)[h])).join(",")),
  ].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="empath-${version}-jira.csv"`,
    },
  });
}
