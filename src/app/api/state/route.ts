import { NextResponse } from "next/server";
import { getFullState } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = getFullState();
    return NextResponse.json(state, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load database state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
