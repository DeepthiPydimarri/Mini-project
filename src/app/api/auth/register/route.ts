import { NextResponse } from "next/server";
import { isValidBranchSlug } from "@/lib/branches";
import {
  getSessionCookieConfig,
  hashPassword,
  signSessionToken,
  sessionSecret,
} from "@/lib/auth";
import { registerInspector, toSessionUser } from "@/lib/db";
import { normalizeRegionCode, resolveRouteFromUsername } from "@/lib/username";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const branchRaw = String(body.branch ?? "").trim().toLowerCase();
    const regionRaw = String(body.region ?? "").trim();
    const roleRaw = String(body.role ?? "inspector").trim().toLowerCase();
    const organization = String(body.organization ?? "").trim();
    const licenseNumber = String(body.licenseNumber ?? "").trim();

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Full name must be at least 2 characters." },
        { status: 400 }
      );
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }
    if (!isValidBranchSlug(branchRaw)) {
      return NextResponse.json(
        { error: "Please select a valid inspection branch." },
        { status: 400 }
      );
    }
    if (!regionRaw) {
      return NextResponse.json(
        { error: "Please select a region code." },
        { status: 400 }
      );
    }
    if (roleRaw !== "inspector") {
      return NextResponse.json(
        { error: "Public registration is for inspectors only." },
        { status: 400 }
      );
    }

    sessionSecret();
    const userRow = await registerInspector({
      full_name: fullName,
      email,
      password_hash: hashPassword(password),
      branch: branchRaw,
      region: normalizeRegionCode(regionRaw),
      organization: organization || "Independent Inspection Agency",
      license_number: licenseNumber || "PENDING-LIC",
    });
    if (!userRow) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    const allocatedUsername = userRow.username;
    const sessionUser = toSessionUser(userRow);
    const token = signSessionToken(sessionUser);
    const redirectTo =
      resolveRouteFromUsername(allocatedUsername) ?? `/branch/${branchRaw}`;

    const response = NextResponse.json(
      {
        user: sessionUser,
        allocatedUsername,
        redirectTo,
      },
      { status: 201 }
    );
    response.cookies.set(getSessionCookieConfig(token));
    return response;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Failed to register user." },
      { status: 500 }
    );
  }
}
