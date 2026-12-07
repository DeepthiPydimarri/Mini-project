import { NextResponse } from "next/server";
import { isValidBranchSlug } from "@/lib/branches";
import { allocateNextUsername, getDb } from "@/lib/db";
import { normalizeRegionCode } from "@/lib/username";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const branchRaw = (searchParams.get("branch") ?? "general").trim().toLowerCase();
  const regionRaw = (searchParams.get("region") ?? "IN").trim();
  const fullName = (searchParams.get("fullName") ?? "").trim();

  if (!isValidBranchSlug(branchRaw)) {
    return NextResponse.json({ error: "Invalid branch" }, { status: 400 });
  }

  const db = await getDb();
  const region = normalizeRegionCode(regionRaw);
  const preview = allocateNextUsername(db, branchRaw, region, fullName || "User");

  return NextResponse.json({
    previewUsername: preview,
    route: `/branch/${branchRaw}`,
  });
}
