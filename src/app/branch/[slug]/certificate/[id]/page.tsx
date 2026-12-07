import crypto from "crypto";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getBranchBySlug } from "@/lib/branches";
import { getDb, type InspectionRow } from "@/lib/db";
import { CertificateView } from "@/components/CertificateView";

export const dynamic = "force-dynamic";

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const branch = getBranchBySlug(slug);
  if (!branch) notFound();

  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.branch !== branch.slug) redirect(`/branch/${user.branch}`);

  const numericId = Number(id);
  if (!Number.isInteger(numericId)) notFound();

  const db = await getDb();
  const inspection = db
    .prepare("SELECT * FROM inspections WHERE id = ?")
    .get(numericId) as InspectionRow | undefined;

  if (
    !inspection ||
    inspection.branch !== branch.slug ||
    inspection.status !== "approved" ||
    !inspection.certificate_number
  ) {
    notFound();
  }

  const verificationHash = crypto
    .createHash("sha256")
    .update(
      `${inspection.certificate_number}|${inspection.inspection_code}|${inspection.batch_number}|${inspection.supervisor_username}`
    )
    .digest("hex")
    .slice(0, 24)
    .toUpperCase();

  return (
    <CertificateView
      branch={branch}
      inspection={inspection}
      verificationHash={verificationHash}
    />
  );
}
