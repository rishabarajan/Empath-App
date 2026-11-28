import { spawn } from "node:child_process";
import path from "node:path";
import { PERSONAS } from "@/data/personas";
import { JOURNEYS } from "@/data/journeys";

export const dynamic = "force-dynamic";

/* Spawns the agent as a child process and relays its NDJSON stdout to the
   browser as Server-Sent Events. Running Playwright inside the Next server
   process is a reliability trap; a child process keeps the two isolated. */

export async function GET(req: Request) {
  const url = new URL(req.url);

  // Strict allow-listing: these values reach a shell.
  const persona = url.searchParams.get("persona") ?? "";
  const journey = url.searchParams.get("journey") ?? "";
  const version = url.searchParams.get("version") ?? "";
  const ai = url.searchParams.get("ai") === "1";

  if (
    !PERSONAS.some((p) => p.id === persona) ||
    !JOURNEYS.some((j) => j.id === journey) ||
    !["v1", "v2"].includes(version)
  ) {
    return new Response("Unknown persona, journey or version", { status: 400 });
  }

  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      const send = (obj: unknown) =>
        controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));

      // Spawn the tsx CLI through Node itself: no shell, and no .cmd shim,
      // which recent Node refuses to execute without one.
      const child = spawn(
        process.execPath,
        [
          path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs"),
          path.join(process.cwd(), "agent", "run.ts"),
          `--persona=${persona}`,
          `--journey=${journey}`,
          `--version=${version}`,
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
