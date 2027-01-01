import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import {
  dbCompleteFirstRunSetup,
  dbCreateSession,
  dbNeedsSetup,
  getFullState,
} from "@/lib/db";
import { BusinessProfile } from "@/types/invoice";

export const dynamic = "force-dynamic";

export async function GET() {
  const needsSetup = dbNeedsSetup();
  if (!needsSetup) {
    return NextResponse.json(
      { ok: true, needsSetup: false },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  const state = getFullState();
  return NextResponse.json(
    {
      ok: true,
      needsSetup: true,
      businessProfile: state.businessProfile,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      ownerName?: string;
      ownerEmail?: string;
      ownerPassword?: string;
      businessProfile?: BusinessProfile;
    };

    const owner = dbCompleteFirstRunSetup({
      ownerName: body.ownerName ?? "",
      ownerEmail: body.ownerEmail ?? "",
      ownerPassword: body.ownerPassword ?? "",
      businessProfile: body.businessProfile as BusinessProfile,
    });

    const { token, expiresAt } = dbCreateSession(owner.id);
    const res = NextResponse.json({ ok: true, user: owner });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      expires: new Date(expiresAt),
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Setup failed.";
    const status = message.includes("already been completed") ? 403 : 400;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
