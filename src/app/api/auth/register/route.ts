import { NextResponse } from "next/server";
import { isValidBranchSlug } from "@/lib/branches";
import {
  getSessionCookieConfig,
  hashPassword,
  signSessionToken,
  type UserRole,
} from "@/lib/auth";
import {
  allocateNextUsername,
  getDb,
  recordAuditLog,
  toSessionUser,
  type UserRow,
} from "@/lib/db";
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
    if (roleRaw !== "inspector" && roleRaw !== "supervisor") {
      return NextResponse.json(
        { error: "Role must be either inspector or supervisor." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const existingEmail = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(email);
    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const region = normalizeRegionCode(regionRaw);
    const role: UserRole = roleRaw;
    const allocatedUsername = allocateNextUsername(
      db,
      branchRaw,
      region,
      fullName
    );
    const passwordHash = hashPassword(password);
    const createdAt = new Date().toISOString();

    const insertTx = db.transaction(() => {
      const result = db
        .prepare(
          `INSERT INTO users (username, full_name, email, password_hash, branch, region, role, organization, license_number, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          allocatedUsername,
          fullName,
          email,
          passwordHash,
          branchRaw,
          region,
          role,
          organization || "Independent Inspection Agency",
          licenseNumber || "PENDING-LIC",
          createdAt
        );

      recordAuditLog(db, {
        branch: branchRaw,
        actorUsername: allocatedUsername,
        actorRole: role,
        action: "USER_REGISTERED",
        details: `Registered ${role} "${fullName}" (${email}) and allocated username ${allocatedUsername} for ${branchRaw.toUpperCase()} branch (${region}).`,
      });

      return db
        .prepare("SELECT * FROM users WHERE id = ?")
        .get(Number(result.lastInsertRowid)) as UserRow;
    });

    const userRow = insertTx();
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
