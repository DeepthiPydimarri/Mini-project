import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { changeBranchRole } from "@/lib/db";

export async function PATCH(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const denied = () => NextResponse.json(
    { error: "You cannot change this account's role." }, { status: 403 }
  );
  if (!actor.isBranchAdmin) return denied();
  const body = await request.json().catch(() => null);
  const { username, role } = body ?? {};
  if (typeof username !== "string" || !/^[A-Z]+-[A-Z]{1,4}-[A-Z]{2}\d{2,}$/.test(username) ||
      (role !== "inspector" && role !== "supervisor")) {
    return NextResponse.json({ error: "Choose a branch member and a valid role." }, { status: 400 });
  }
  if (actor.username === username) return denied();
  const result = await changeBranchRole(actor, username, role);
  if (result === "forbidden") return denied();
  return NextResponse.json({ username, role });
}
