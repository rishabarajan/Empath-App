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
  const sc = runs.filter((r: any) => r.appVersion === v);
  const all = JOURNEYS.flatMap((j) => {
    const s = sc.filter((r: any) => r.journeyId === j.id);
    return aggregateFindings(s, getJourney(j.id), PERSONA_BY_ID, new Set(s.map((r: any) => r.personaId)).size);
  });
  const crit = all.filter((f: any) => f.severity === "critical").length;
  const high = all.filter((f: any) => f.severity === "high").length;
  const pat = Math.round(sc.reduce((a: number, r: any) => a + r.summary.patienceRemainingPct, 0) / sc.length);
  const comp = sc.filter((r: any) => r.outcome === "completed").length;
  const perJourney = JOURNEYS.map(
    (j) => `${j.id} ${sc.filter((r: any) => r.journeyId === j.id && r.outcome === "completed").length}/5`,
  ).join("  ");
  console.log(`${v}: completion ${comp}/${sc.length} (${Math.round(comp/sc.length*100)}%)  ${perJourney}  findings ${all.length}  critical ${crit}  high ${high}  avgPatience ${pat}%`);
}
