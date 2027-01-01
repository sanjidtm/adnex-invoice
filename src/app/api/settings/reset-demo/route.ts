import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { dbResetDemoData, getFullState } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser(["Owner"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as { confirm?: string };
    if ((body.confirm ?? "").trim() !== "RESET") {
      return NextResponse.json(
        { ok: false, error: 'Please type "RESET" exactly to confirm.' },
        { status: 400 }
      );
    }

    const { safetyBackupFilename } = dbResetDemoData(auth.user);
    const state = getFullState();
    return NextResponse.json({
      ok: true,
      safetyBackupFilename,
      state,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reset demo data.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
