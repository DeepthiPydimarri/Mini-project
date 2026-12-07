import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isValidBranchSlug } from "@/lib/branches";
import {
  allocateInspectionCode,
  getDb,
  recordAuditLog,
  type AuditLogRow,
  type ChecklistResponseItem,
  type InspectionRow,
} from "@/lib/db";
import { computeComplianceSummary } from "@/lib/scoring";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const branchParam = (searchParams.get("branch") ?? user.branch)
    .trim()
    .toLowerCase();

  if (!isValidBranchSlug(branchParam)) {
    return NextResponse.json({ error: "Invalid branch" }, { status: 400 });
  }

  if (user.branch !== branchParam) {
    return NextResponse.json(
      {
        error: `Access denied. Username ${user.username} is allocated to the ${user.branch.toUpperCase()} branch.`,
      },
      { status: 403 }
    );
  }

  const db = await getDb();
  const inspections = db
    .prepare(
      "SELECT * FROM inspections WHERE branch = ? ORDER BY updated_at DESC, id DESC"
    )
    .all(branchParam) as InspectionRow[];

  const auditLogs = db
    .prepare(
      "SELECT * FROM audit_logs WHERE branch = ? ORDER BY id DESC LIMIT 100"
    )
    .all(branchParam) as AuditLogRow[];

  const branchUsers = db
    .prepare(
      "SELECT username, full_name, role, region, organization, created_at FROM users WHERE branch = ? ORDER BY id ASC"
    )
    .all(branchParam);

  return NextResponse.json({
    inspections,
    auditLogs,
    branchUsers,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const facilityName = String(body.facilityName ?? "").trim();
    const facilityLocation = String(body.facilityLocation ?? "").trim();
    const batchNumber = String(body.batchNumber ?? "").trim();
    const inspectionDate =
      String(body.inspectionDate ?? "").trim() ||
      new Date().toISOString().slice(0, 10);
    const inspectorNotes = String(body.inspectorNotes ?? "").trim();
    const submitNow = Boolean(body.submitNow);
    const checklist = Array.isArray(body.checklist)
      ? (body.checklist as ChecklistResponseItem[])
      : [];

    if (!facilityName || !facilityLocation || !batchNumber) {
      return NextResponse.json(
        {
          error:
            "Facility name, location, and batch/lot identifier are required.",
        },
        { status: 400 }
      );
    }

    if (checklist.length === 0) {
      return NextResponse.json(
        { error: "Checklist items are required." },
        { status: 400 }
      );
    }

    const summary = computeComplianceSummary(checklist);
    const status = submitNow ? "submitted" : "draft";
    const db = await getDb();
    const now = new Date().toISOString();

    const created = db.transaction(() => {
      const inspectionCode = allocateInspectionCode(db, user.branch);
      const info = db
        .prepare(
          `INSERT INTO inspections (
            inspection_code, branch, facility_name, facility_location, batch_number,
            inspection_date, status, overall_score, recommendation, checklist_json,
            inspector_notes, inspector_username, inspector_name,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          inspectionCode,
          user.branch,
          facilityName,
          facilityLocation,
          batchNumber,
          inspectionDate,
          status,
          summary.score,
          summary.recommendation,
          JSON.stringify(checklist),
          inspectorNotes,
          user.username,
          user.fullName,
          now,
          now
        );

      const inspectionId = Number(info.lastInsertRowid);
      recordAuditLog(db, {
        branch: user.branch,
        inspectionId,
        inspectionCode,
        actorUsername: user.username,
        actorRole: user.role,
        action: submitNow ? "INSPECTION_SUBMITTED" : "INSPECTION_CREATED",
        details: `${submitNow ? "Submitted" : "Saved draft"} ${inspectionCode} for "${facilityName}" (Batch: ${batchNumber}, Score: ${summary.score}%).`,
      });

      return db
        .prepare("SELECT * FROM inspections WHERE id = ?")
        .get(inspectionId) as InspectionRow;
    })();

    return NextResponse.json({ inspection: created }, { status: 201 });
  } catch (err) {
    console.error("Create inspection error:", err);
    return NextResponse.json(
      { error: "Failed to create inspection." },
      { status: 500 }
    );
  }
}
