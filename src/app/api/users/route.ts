import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import {
  dbAddUser,
  dbListUsers,
  dbResetUserPassword,
  dbSetUserActive,
} from "@/lib/db";
import { UserRole } from "@/types/invoice";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSessionUser(["Owner"]);
  if (!auth.ok) return auth.response;
  return NextResponse.json(
    { ok: true, users: dbListUsers() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser(["Owner"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      action: "add" | "toggleActive" | "resetPassword";
      name?: string;
      email?: string;
      role?: UserRole;
      password?: string;
      userId?: string;
      isActive?: boolean;
    };

    if (body.action === "add") {
      const created = dbAddUser({
        name: body.name ?? "",
        email: body.email ?? "",
        role: body.role ?? "Cashier",
        password: body.password ?? "",
      });
      return NextResponse.json({ ok: true, user: created, users: dbListUsers() });
    }

    if (body.action === "toggleActive") {
      dbSetUserActive(
        String(body.userId ?? ""),
        Boolean(body.isActive),
        auth.user.id
      );
      return NextResponse.json({ ok: true, users: dbListUsers() });
    }

    if (body.action === "resetPassword") {
      dbResetUserPassword(String(body.userId ?? ""), String(body.password ?? ""));
      return NextResponse.json({ ok: true, users: dbListUsers() });
    }

    return NextResponse.json(
      { ok: false, error: "Invalid user action." },
      { status: 400 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "User update failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
