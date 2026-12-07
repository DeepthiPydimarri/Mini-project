import { NextResponse } from "next/server";
import {
  getSessionCookieConfig,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { getDb, recordAuditLog, toSessionUser, type UserRow } from "@/lib/db";
import { resolveRouteFromUsername } from "@/lib/username";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body.username ?? "").trim().toUpperCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Allocated username and password are required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const userRow = db
      .prepare("SELECT * FROM users WHERE UPPER(username) = ?")
      .get(username) as UserRow | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const redirectTo = resolveRouteFromUsername(userRow.username);
    if (!redirectTo) {
      return NextResponse.json(
        { error: "Username does not map to a valid inspection branch." },
        { status: 400 }
      );
    }

    const sessionUser = toSessionUser(userRow);
    const token = signSessionToken(sessionUser);

    recordAuditLog(db, {
      branch: userRow.branch,
      actorUsername: userRow.username,
      actorRole: userRow.role,
      action: "USER_LOGIN",
      details: `Authenticated ${userRow.username} and routed to ${redirectTo}.`,
    });

    const response = NextResponse.json({
      user: sessionUser,
      redirectTo,
    });
    response.cookies.set(getSessionCookieConfig(token));
    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
