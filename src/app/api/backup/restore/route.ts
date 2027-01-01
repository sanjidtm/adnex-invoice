import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, SESSION_COOKIE_NAME } from "@/lib/auth";
import { dbValidateAndRestoreBackup } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser(["Owner"]);
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const confirm = String(formData.get("confirm") ?? "").trim();
    const file = formData.get("file");

    if (confirm !== "RESTORE") {
      return NextResponse.json(
        { ok: false, error: 'Please type "RESTORE" to confirm.' },
        { status: 400 }
      );
    }

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Please select a .db backup file to upload." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { safetyBackupFilename } = dbValidateAndRestoreBackup(
      buffer,
      auth.user
    );

    const res = NextResponse.json({
      ok: true,
      safetyBackupFilename,
      requireRelogin: true,
    });
    res.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return res;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Backup restore failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
