import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSessionUser();
  if (!auth.ok) return auth.response;
  return NextResponse.json(
    { ok: true, user: auth.user },
    { headers: { "Cache-Control": "no-store" } }
  );
}
