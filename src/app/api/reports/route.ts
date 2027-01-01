import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSessionUser(["Owner", "Admin"]);
  if (!auth.ok) return auth.response;
  return NextResponse.json({ ok: true, role: auth.user.role });
}
