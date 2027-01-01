import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { dbSetUserLanguage } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser();
  if (!auth.ok) return auth.response;

  const { language } = (await req.json()) as { language?: string };
  const lang = language === "ml" ? "ml" : "en";
  dbSetUserLanguage(auth.user.id, lang);

  return NextResponse.json({
    ok: true,
    user: { ...auth.user, language: lang },
  });
}
