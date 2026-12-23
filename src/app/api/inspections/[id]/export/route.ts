import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { findInspection, recordAuditLog } from "@/lib/db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const inspection = await findInspection(numericId);

  if (!inspection || inspection.branch !== user.branch) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const format = String(body.format ?? "PDF").toUpperCase();

  await recordAuditLog(user, "CERTIFICATE_EXPORTED",
    `Exported ${format} report for ${inspection.inspection_code}${inspection.certificate_number ? ` (${inspection.certificate_number})` : ""}.`, inspection);

  return NextResponse.json({ ok: true });
}
