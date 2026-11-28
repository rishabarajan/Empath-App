import { spawn } from "node:child_process";
import path from "node:path";
import { PERSONAS } from "@/data/personas";
import { EXTERNAL_TARGETS, getJourneyOf } from "@/data/externalTargets";

export const dynamic = "force-dynamic";

/* Spawns agent/runExternal.ts as a child process and streams NDJSON → SSE,
   exactly the same pattern as /api/run. */

export async function GET(req: Request) {
  const url = new URL(req.url);

  const targetId = url.searchParams.get("target") ?? "demoblaze";
  const personaId = url.searchParams.get("persona") ?? "";
  const journeyId = url.searchParams.get("journey") ?? "";
  const ai = url.searchParams.get("ai") === "1";

  const target = EXTERNAL_TARGETS.find((t) => t.id === targetId);
  if (
    !target ||
    !PERSONAS.some((p) => p.id === personaId) ||
    !target.journeys.some((j) => j.id === journeyId)
  ) {
    return new Response("Unknown target, persona or journey", { status: 400 });
  }

  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      const send = (obj: unknown) =>
        controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));

      const child = spawn(
        process.execPath,
        [
          path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs"),
          path.join(process.cwd(), "agent", "runExternal.ts"),
          `--target=${targetId}`,
          `--persona=${personaId}`,
          `--journey=${journeyId}`,
          ...(ai ? ["--ai"] : []),
        ],
        { cwd: process.cwd(), shell: false, env: process.env },
      );

      let buf = "";
      child.stdout.on("data", (chunk: Buffer) => {
        buf += chunk.toString();
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            send(JSON.parse(line));
          } catch {
            send({ type: "log", message: line.slice(0, 300) });
          }
        }
      });

      child.stderr.on("data", (chunk: Buffer) => {
        send({ type: "log", message: chunk.toString().slice(0, 300) });
      });

      child.on("close", (code) => {
        send({ type: "log", message: `agent exited with code ${code}` });
        send({ type: "done" });
        controller.close();
      });

      child.on("error", (err) => {
        send({ type: "error", message: String(err) });
        controller.close();
      });

      req.signal.addEventListener("abort", () => {
        child.kill();
        try { controller.close(); } catch { /* already closed */ }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
