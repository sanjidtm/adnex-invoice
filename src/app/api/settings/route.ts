import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import {
  dbUpdateSettingsAndCounters,
  DocCounterType,
  getFullState,
} from "@/lib/db";
import { AppSettings } from "@/types/invoice";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSessionUser(["Owner", "Admin"]);
  if (!auth.ok) return auth.response;

  const state = getFullState();
  return NextResponse.json(
    {
      ok: true,
      appSettings: state.appSettings,
      counters: state.counters,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser(["Owner", "Admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      appSettings: AppSettings;
      counters: Record<DocCounterType, { prefix: string; nextNumber: number }>;
    };
    dbUpdateSettingsAndCounters(body);
    const state = getFullState();
    return NextResponse.json({
      ok: true,
      state,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save settings.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
