import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { getFullState } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSessionUser();
  if (!auth.ok) return auth.response;

  try {
    const state = getFullState();
    return NextResponse.json(
      { ...state, currentUser: auth.user },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load database state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
