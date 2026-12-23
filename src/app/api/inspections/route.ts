import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isValidBranchSlug } from "@/lib/branches";
import { branchData, createInspection } from "@/lib/db";
import { computeComplianceSummary, validatedChecklist } from "@/lib/scoring";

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

  return NextResponse.json(await branchData(branchParam));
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
    const submitNow = body.submitNow === true;
    const checklist = validatedChecklist(user.branch, body.checklist, submitNow);

    if (!facilityName || !facilityLocation || !batchNumber) {
      return NextResponse.json(
        {
          error:
            "Facility name, location, and batch/lot identifier are required.",
        },
        { status: 400 }
      );
    }

    if (!checklist) {
      return NextResponse.json({ error: "Complete the branch checklist with at least one applicable result before submitting." }, { status: 400 });
    }

    const summary = computeComplianceSummary(checklist);
    const created = await createInspection(user, {
      facility_name: facilityName,
      facility_location: facilityLocation,
      batch_number: batchNumber,
      inspection_date: inspectionDate,
      overall_score: summary.score,
      recommendation: summary.recommendation,
      checklist_json: JSON.stringify(checklist),
      inspector_notes: inspectorNotes,
    }, submitNow);

    return NextResponse.json({ inspection: created }, { status: 201 });
  } catch (err) {
    console.error("Create inspection error:", err);
    return NextResponse.json(
      { error: "Failed to create inspection." },
      { status: 500 }
    );
  }
}
