import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import {
  dbDeleteExpenseAttachment,
  dbGetExpenseAttachment,
  dbLogActivity,
  dbSaveExpenseAttachment,
} from "@/lib/db";

export const dynamic = "force-dynamic";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

function detectAllowedMime(
  filename: string,
  buf: Buffer
): "image/jpeg" | "image/png" | "application/pdf" | null {
  const lower = filename.toLowerCase();
  if (
    (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) &&
    buf.length >= 3 &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    lower.endsWith(".png") &&
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    lower.endsWith(".pdf") &&
    buf.length >= 5 &&
    buf.subarray(0, 5).toString("ascii") === "%PDF-"
  ) {
    return "application/pdf";
  }
  return null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const att = dbGetExpenseAttachment(id);
  if (!att) {
    return NextResponse.json(
      { ok: false, error: "Attachment not found." },
      { status: 404 }
    );
  }

  const download = req.nextUrl.searchParams.get("download") === "1";
  const safeName = att.filename.replace(/["\r\n]/g, "_");
  return new NextResponse(new Uint8Array(att.buffer), {
    status: 200,
    headers: {
      "Content-Type": att.mime,
      "Content-Disposition": `${
        download ? "attachment" : "inline"
      }; filename="${safeName}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["Owner", "Admin"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Please select a JPG, PNG, or PDF file." },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { ok: false, error: "Attachment file cannot be empty." },
        { status: 400 }
      );
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: "Attachment exceeds the 10 MB maximum file size.",
        },
        { status: 400 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const mime = detectAllowedMime(file.name, buf);
    if (!mime) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Unsupported file type. Only valid JPG, PNG, or PDF files (max 10 MB) are allowed.",
        },
        { status: 400 }
      );
    }

    const saved = dbSaveExpenseAttachment({
      expenseId: id,
      filename: file.name,
      mime,
      buffer: buf,
    });
    dbLogActivity(
      auth.user,
      "expense_attachment_uploaded",
      `Uploaded bill attachment "${saved.filename}" for expense ${id}`
    );

    return NextResponse.json({ ok: true, attachment: saved });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to upload attachment.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["Owner", "Admin"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const removed = dbDeleteExpenseAttachment(id);
    dbLogActivity(
      auth.user,
      "expense_attachment_deleted",
      `Removed bill attachment "${removed.filename}" from expense ${id}`
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to delete attachment.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
