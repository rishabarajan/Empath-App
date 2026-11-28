import fs from "node:fs";
import path from "node:path";
import { aggregateFindings, diffFindings } from "../agent/findings";
import { PERSONA_BY_ID } from "../data/personas";
import { JOURNEYS, getJourney } from "../data/journeys";

const root = path.join(process.cwd(), "public", "runs");
const runs = fs.readdirSync(root)
  .map((d) => path.join(root, d, "run.json"))
  .filter((f) => fs.existsSync(f))
  .map((f) => JSON.parse(fs.readFileSync(f, "utf8")));

const f = (v: string, j: string) => {
  const sc = runs.filter((r: any) => r.appVersion === v && r.journeyId === j);
  return aggregateFindings(sc, getJourney(j), PERSONA_BY_ID, new Set(sc.map((r: any) => r.personaId)).size);
};

for (const j of JOURNEYS.map((x) => x.id)) {
  const d = diffFindings(f("v1", j), f("v2", j));
  const g = (s: string) => d.filter((x) => x.status === s);
  console.log(`\n== ${j}: ${g("fixed").length} fixed, ${g("persisting").length} persisting, ${g("new").length} new`);
  for (const n of g("new")) console.log(`   NEW:   ${n.finding.rule.padEnd(28)} ${n.finding.stageId}`);
  for (const n of g("fixed").slice(0, 6)) console.log(`   fixed: ${n.finding.rule.padEnd(28)} ${n.finding.stageId}`);
}
