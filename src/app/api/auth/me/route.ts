import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { resolveRouteFromUsername } from "@/lib/username";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({
    user,
    redirectTo: resolveRouteFromUsername(user.username) ?? `/branch/${user.branch}`,
  });
}
