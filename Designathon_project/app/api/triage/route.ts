import { NextResponse } from "next/server";
import type { TriageDecision } from "@/lib/types";
import { readTriage, writeTriage } from "@/lib/store";

export async function GET() {
  return NextResponse.json(readTriage());
}

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<TriageDecision> & { fingerprint?: string };
  if (!body.fingerprint) {
    return NextResponse.json({ error: "fingerprint is required" }, { status: 400 });
  }

  const store = readTriage();

  if (body.status === "new" && !body.note && !body.severityOverride) {
    delete store[body.fingerprint];
  } else {
    store[body.fingerprint] = {
      fingerprint: body.fingerprint,
      status: body.status ?? "new",
      severityOverride: body.severityOverride ?? null,
      note: body.note ?? "",
      reviewer: body.reviewer || "UX lead",
      decidedAt: new Date().toISOString(),
    };
  }

  writeTriage(store);
  return NextResponse.json({ ok: true, store });
}
