import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { dbCreateBackupFile, dbLogActivity } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSessionUser(["Owner", "Admin"]);
  if (!auth.ok) return auth.response;

  try {
    const { filename, buffer } = dbCreateBackupFile("adnex-invoice-backup");
    dbLogActivity(
      auth.user,
      "backup_downloaded",
      `Downloaded backup ${filename}`
    );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Backup failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
