import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getBranchBySlug } from "@/lib/branches";
import { getDb, type AuditLogRow, type InspectionRow } from "@/lib/db";
import { BranchWorkspace } from "@/components/BranchWorkspace";

export const dynamic = "force-dynamic";

export default async function BranchPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const branch = getBranchBySlug(slug);
  if (!branch) {
    notFound();
  }

  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  // Enforce strict username-to-branch routing isolation
  if (user.branch !== branch.slug) {
    const userBranch = getBranchBySlug(user.branch);
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900">
              Branch Access Restricted
            </h1>
            <p className="text-sm text-slate-600">
              Your allocated username{" "}
              <code className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                {user.username}
              </code>{" "}
              is bound exclusively to{" "}
              <span className="font-semibold text-slate-900">
                {userBranch?.name ?? user.branch}
              </span>{" "}
              and cannot access the {branch.name} branch.
            </p>
          </div>
          <Link
            href={`/branch/${user.branch}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
          >
            <span>Return to {userBranch?.shortName ?? "My"} Branch</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const db = await getDb();
  const inspections = db
    .prepare(
      "SELECT * FROM inspections WHERE branch = ? ORDER BY updated_at DESC, id DESC"
    )
    .all(branch.slug) as InspectionRow[];

  const auditLogs = db
    .prepare(
      "SELECT * FROM audit_logs WHERE branch = ? ORDER BY id DESC LIMIT 100"
    )
    .all(branch.slug) as AuditLogRow[];

  const members = db
    .prepare(
      "SELECT username, full_name, role, region, organization, created_at FROM users WHERE branch = ? ORDER BY id ASC"
    )
    .all(branch.slug) as Array<{
    username: string;
    full_name: string;
    role: string;
    region: string;
    organization: string;
    created_at: string;
  }>;

  return (
    <BranchWorkspace
      branch={branch}
      currentUser={user}
      initialInspections={inspections}
      initialAuditLogs={auditLogs}
      initialMembers={members}
    />
  );
}
