import fs from "node:fs";
import path from "node:path";
import { aggregateFindings } from "../agent/findings";
import { PERSONA_BY_ID } from "../data/personas";
import { JOURNEYS, getJourney } from "../data/journeys";

const root = path.join(process.cwd(), "public", "runs");
const runs = fs.readdirSync(root)
  .map((d) => path.join(root, d, "run.json"))
  .filter((f) => fs.existsSync(f))
  .map((f) => JSON.parse(fs.readFileSync(f, "utf8")));

for (const v of ["v1", "v2"] as const) {
  for (const j of JOURNEYS.map((x) => x.id)) {
    const sc = runs.filter((r: any) => r.appVersion === v && r.journeyId === j);
    if (!sc.length) continue;
    const f = aggregateFindings(sc, getJourney(j), PERSONA_BY_ID, new Set(sc.map((r: any) => r.personaId)).size);
    const c: any = { critical: 0, high: 0, medium: 0, low: 0 };
    f.forEach((x: any) => c[x.severity]++);
    const lo = f[f.length - 1]?.severityScore.toFixed(2);
    const hi = f[0]?.severityScore.toFixed(2);
    console.log(`${v} ${j.padEnd(9)} n=${String(f.length).padStart(2)}  crit=${c.critical} high=${c.high} med=${c.medium} low=${c.low}   range ${lo}..${hi}`);
  }
}
