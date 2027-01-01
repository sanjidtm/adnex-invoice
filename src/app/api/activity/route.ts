import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { dbListActivityLog } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSessionUser(["Owner"]);
  if (!auth.ok) return auth.response;
  return NextResponse.json(
    { ok: true, entries: dbListActivityLog(100) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
