import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { findInspection, inspectionLogs, readForUpdate } from "@/lib/db";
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

  const inspection = await findInspection(numericId);

  if (!inspection) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (inspection.branch !== user.branch) {
    return NextResponse.json(
      { error: "Access restricted to your allocated branch." },
      { status: 403 }
    );
  }

  const logs = await inspectionLogs(inspection);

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

  const { existing, save } = await readForUpdate(numericId);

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

      // Submission is restricted to the assigned inspector.
      if (existing.inspector_username === user.username) {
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

      const summary = checklist && computeComplianceSummary(checklist);
      const revision = decision === "request_revision";
      const updated = await save(user, {
        status: decision === "approve" ? "approved" : revision ? "revision_requested" : "rejected",
        supervisor_username: user.username,
        supervisor_name: user.fullName,
        review_comments: reviewComments || "Approved after supervisor verification.",
        reviewed_at: now,
        ...(summary && {
          checklist_json: JSON.stringify(checklist),
          overall_score: summary.score,
          recommendation: summary.recommendation,
        }),
      }, decision === "approve" ? "INSPECTION_APPROVED" : revision ? "REVISION_REQUESTED" : "INSPECTION_REJECTED",
        `${revision ? "Requested revision" : "Rejected"} ${existing.inspection_code}: "${reviewComments}"`);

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

    const updated = await save(user, {
      facility_name: facilityName,
      facility_location: facilityLocation,
      batch_number: batchNumber,
      inspection_date: inspectionDate,
      status: nextStatus,
      overall_score: summary.score,
      recommendation: summary.recommendation,
      checklist_json: JSON.stringify(checklist),
      inspector_notes: inspectorNotes,
    }, submitNow ? "INSPECTION_SUBMITTED" : "INSPECTION_UPDATED",
      `${submitNow ? "Submitted" : "Updated"} ${existing.inspection_code} (Score: ${summary.score}%).`);
    if (!updated) {
      return NextResponse.json({ error: "Inspection changed. Refresh and try again." }, { status: 409 });
    }

    return NextResponse.json({ inspection: updated });
  } catch (err) {
    console.error("Update inspection error:", err);
    return NextResponse.json(
      { error: "Failed to update inspection." },
      { status: 500 }
    );
  }
}
