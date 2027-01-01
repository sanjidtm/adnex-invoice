import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { dbGetSessionUser } from "@/lib/db";
import { UserAccount, UserRole } from "@/types/invoice";

export const SESSION_COOKIE_NAME = "adnex_session";

export async function getSessionUser(): Promise<UserAccount | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return dbGetSessionUser(token);
}

export async function requireSessionUser(
  allowedRoles?: UserRole[]
): Promise<
  { ok: true; user: UserAccount } | { ok: false; response: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Forbidden: insufficient role permissions." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}
