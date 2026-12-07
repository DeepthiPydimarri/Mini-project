import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, recordAuditLog, type InspectionRow } from "@/lib/db";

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

  const db = await getDb();
  const inspection = db
    .prepare("SELECT * FROM inspections WHERE id = ?")
    .get(numericId) as InspectionRow | undefined;

  if (!inspection || inspection.branch !== user.branch) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const format = String(body.format ?? "PDF").toUpperCase();

  recordAuditLog(db, {
    branch: inspection.branch,
    inspectionId: numericId,
    inspectionCode: inspection.inspection_code,
    actorUsername: user.username,
    actorRole: user.role,
    action: "CERTIFICATE_EXPORTED",
    details: `Exported ${format} report for ${inspection.inspection_code}${inspection.certificate_number ? ` (${inspection.certificate_number})` : ""}.`,
  });

  return NextResponse.json({ ok: true });
}
