import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  allocateCertificateNumber,
  getDb,
  recordAuditLog,
  type AuditLogRow,
  type InspectionRow,
} from "@/lib/db";
import { computeComplianceSummary, validatedChecklist } from "@/lib/scoring";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ error: "Invalid inspection ID" }, { status: 400 });
  }

  const db = await getDb();
  const inspection = db
    .prepare("SELECT * FROM inspections WHERE id = ?")
    .get(numericId) as InspectionRow | undefined;

  if (!inspection) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (inspection.branch !== user.branch) {
    return NextResponse.json(
      { error: "Access restricted to your allocated branch." },
      { status: 403 }
    );
  }

  const logs = db
    .prepare(
      "SELECT * FROM audit_logs WHERE inspection_id = ? ORDER BY id DESC"
    )
    .all(numericId) as AuditLogRow[];

  return NextResponse.json({ inspection, auditLogs: logs });
}

export async function PATCH(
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
    return NextResponse.json({ error: "Invalid inspection ID" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid inspection update." }, { status: 400 });
  }

  const db = await getDb();
  const existing = db
    .prepare("SELECT * FROM inspections WHERE id = ?")
    .get(numericId) as InspectionRow | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Inspection not found" }, { status: 404 });
  }

  if (existing.branch !== user.branch) {
    return NextResponse.json(
      { error: "Cross-branch modification is prohibited." },
      { status: 403 }
    );
  }

  try {
    const now = new Date().toISOString();

    if (body.action === "review") {
      if (user.role !== "supervisor") {
        return NextResponse.json(
          { error: "Only branch supervisors can review and approve reports." },
          { status: 403 }
        );
      }

      const submission = db.prepare(
        "SELECT actor_username FROM audit_logs WHERE inspection_id = ? AND action = 'INSPECTION_SUBMITTED' ORDER BY id DESC LIMIT 1"
      ).get(numericId) as { actor_username: string } | undefined;
      if (existing.inspector_username === user.username || submission?.actor_username === user.username) {
        return NextResponse.json({ error: "A different supervisor must review this inspection." }, { status: 403 });
      }
      if (existing.status !== "submitted") {
        return NextResponse.json(
          { error: "This inspection is no longer awaiting review." },
          { status: 409 }
        );
      }

      const decision = String(body.decision ?? "");
      const reviewComments = String(body.reviewComments ?? "").trim();

      if (
        decision !== "approve" &&
        decision !== "request_revision" &&
        decision !== "reject"
      ) {
        return NextResponse.json(
          { error: "Invalid supervisor decision." },
          { status: 400 }
        );
      }

      if (
        (decision === "request_revision" || decision === "reject") &&
        !reviewComments
      ) {
        return NextResponse.json(
          {
            error:
              "Please enter review comments explaining the revision or rejection.",
          },
          { status: 400 }
        );
      }

      const checklist = decision === "approve"
        ? validatedChecklist(existing.branch, JSON.parse(existing.checklist_json), true)
        : null;
      if (decision === "approve" && !checklist) {
        return NextResponse.json({ error: "Request a revision to complete the checklist before approval." }, { status: 409 });
      }

      const updated = db.transaction(() => {
        let nextStatus: InspectionRow["status"] = "approved";
        let certificateNumber: string | null = existing.certificate_number;
        let auditAction = "INSPECTION_APPROVED";

        if (decision === "approve") {
          nextStatus = "approved";
          certificateNumber =
            existing.certificate_number ??
            allocateCertificateNumber(db, existing.branch);
          auditAction = "INSPECTION_APPROVED";
        } else if (decision === "request_revision") {
          nextStatus = "revision_requested";
          auditAction = "REVISION_REQUESTED";
        } else {
          nextStatus = "rejected";
          auditAction = "INSPECTION_REJECTED";
        }

        db.prepare(
          `UPDATE inspections
           SET status = ?, supervisor_username = ?, supervisor_name = ?,
               review_comments = ?, certificate_number = ?, reviewed_at = ?, updated_at = ?
           WHERE id = ? AND status = 'submitted'`
        ).run(
          nextStatus,
          user.username,
          user.fullName,
          reviewComments || "Approved after supervisor verification.",
          certificateNumber,
          now,
          now,
          numericId
        );

        const changed = db.prepare("SELECT changes() AS count").get() as { count: number };
        if (!changed.count) return null;
        if (checklist) {
          const summary = computeComplianceSummary(checklist);
          db.prepare("UPDATE inspections SET checklist_json = ?, overall_score = ?, recommendation = ? WHERE id = ?")
            .run(JSON.stringify(checklist), summary.score, summary.recommendation, numericId);
        }

        recordAuditLog(db, {
          branch: existing.branch,
          inspectionId: numericId,
          inspectionCode: existing.inspection_code,
          actorUsername: user.username,
          actorRole: user.role,
          action: auditAction,
          details:
            decision === "approve"
              ? `Approved ${existing.inspection_code} and issued certificate ${certificateNumber}.`
              : `${decision === "request_revision" ? "Requested revision" : "Rejected"} ${existing.inspection_code}: "${reviewComments}"`,
        });

        return db
          .prepare("SELECT * FROM inspections WHERE id = ?")
          .get(numericId) as InspectionRow;
      })();

      if (!updated) return NextResponse.json({ error: "Inspection already reviewed." }, { status: 409 });
      return NextResponse.json({ inspection: updated });
    }

    if (existing.inspector_username !== user.username) {
      return NextResponse.json({ error: "Only the assigned inspector can edit or submit this inspection." }, { status: 403 });
    }
    if (
      existing.status !== "draft" &&
      existing.status !== "revision_requested"
    ) {
      return NextResponse.json(
        {
          error:
            "Only draft or revision-requested inspections can be edited.",
        },
        { status: 400 }
      );
    }

    const facilityName =
      String(body.facilityName ?? existing.facility_name).trim();
    const facilityLocation =
      String(body.facilityLocation ?? existing.facility_location).trim();
    const batchNumber =
      String(body.batchNumber ?? existing.batch_number).trim();
    const inspectionDate =
      String(body.inspectionDate ?? existing.inspection_date).trim();
    const inspectorNotes =
      String(body.inspectorNotes ?? existing.inspector_notes).trim();
    if (!facilityName || !facilityLocation || !batchNumber) {
      return NextResponse.json({ error: "Facility, location and batch are required." }, { status: 400 });
    }
    const submitNow = body.submitNow === true;
    const checklist = validatedChecklist(existing.branch,
      body.checklist === undefined ? JSON.parse(existing.checklist_json) : body.checklist, submitNow);
    if (!checklist) {
      return NextResponse.json({ error: "Complete the branch checklist with at least one applicable result before submitting." }, { status: 400 });
    }

    const summary = computeComplianceSummary(checklist);
    const nextStatus = submitNow ? "submitted" : existing.status;

    const updated = db.transaction(() => {
      db.prepare(
        `UPDATE inspections
         SET facility_name = ?, facility_location = ?, batch_number = ?,
             inspection_date = ?, status = ?, overall_score = ?, recommendation = ?,
             checklist_json = ?, inspector_notes = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        facilityName,
        facilityLocation,
        batchNumber,
        inspectionDate,
        nextStatus,
        summary.score,
        summary.recommendation,
        JSON.stringify(checklist),
        inspectorNotes,
        now,
        numericId
      );

      recordAuditLog(db, {
        branch: existing.branch,
        inspectionId: numericId,
        inspectionCode: existing.inspection_code,
        actorUsername: user.username,
        actorRole: user.role,
        action: submitNow ? "INSPECTION_SUBMITTED" : "INSPECTION_UPDATED",
        details: submitNow
          ? `Submitted ${existing.inspection_code} for supervisor review (Score: ${summary.score}%).`
          : `Updated draft ${existing.inspection_code} (Score: ${summary.score}%).`,
      });

      return db
        .prepare("SELECT * FROM inspections WHERE id = ?")
        .get(numericId) as InspectionRow;
    })();

    return NextResponse.json({ inspection: updated });
  } catch (err) {
    console.error("Update inspection error:", err);
    return NextResponse.json(
      { error: "Failed to update inspection." },
      { status: 500 }
    );
  }
}
