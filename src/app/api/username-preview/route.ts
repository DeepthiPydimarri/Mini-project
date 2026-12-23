import { NextResponse } from "next/server";
import { isValidBranchSlug } from "@/lib/branches";
import { previewUsername } from "@/lib/db";
import { normalizeRegionCode } from "@/lib/username";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const branchRaw = (searchParams.get("branch") ?? "general").trim().toLowerCase();
  const regionRaw = (searchParams.get("region") ?? "IN").trim();
  const fullName = (searchParams.get("fullName") ?? "").trim();

  if (!isValidBranchSlug(branchRaw)) {
    return NextResponse.json({ error: "Invalid branch" }, { status: 400 });
  }

  const region = normalizeRegionCode(regionRaw);
  const preview = await previewUsername(branchRaw, region, fullName || "User");

  return NextResponse.json({
    previewUsername: preview,
    route: `/branch/${branchRaw}`,
  });
}
