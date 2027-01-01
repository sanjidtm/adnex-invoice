import { NextRequest, NextResponse } from "next/server";
import {
  dbAuthenticateUser,
  dbCreateSession,
  dbLogActivity,
} from "@/lib/db";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const user = dbAuthenticateUser(email, password);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Invalid email or password, or account inactive." },
        { status: 401 }
      );
    }

    const { token, expiresAt } = dbCreateSession(user.id);
    dbLogActivity(user, "login", `Signed in as ${user.email}`);

    const res = NextResponse.json({ ok: true, user });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      expires: new Date(expiresAt),
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Login failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
