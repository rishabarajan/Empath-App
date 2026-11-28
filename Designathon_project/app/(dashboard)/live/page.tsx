import { JOURNEYS } from "@/data/journeys";
import { personas } from "@/lib/store";
import { llmConfig } from "@/agent/llm";
import { PageHeader } from "../components";
import { LiveConsole } from "./console";

export const dynamic = "force-dynamic";

export default async function LivePage() {
  const aiConfigured = llmConfig() !== null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Live Testing Studio"
        title="Live single-run studio"
        description="Drives a real Chromium instance against the demo app and streams each step as it happens. Identical engine code path to every stored run."
        actions={
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
              aiConfigured
                ? "border-ok/35 bg-ok/10 text-ok"
                : "border-line bg-panel text-ink-dim"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${aiConfigured ? "bg-ok" : "bg-ink-faint"}`} />
            {aiConfigured ? "Gen AI key configured" : "EMPATH_LLM_API_KEY not set"}
          </span>
        }
      />

      <LiveConsole personas={personas} journeys={JOURNEYS} />
    </div>
  );
}
