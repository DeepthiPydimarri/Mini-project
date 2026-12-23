import { createHash } from "node:crypto";
import type { Transaction } from "firebase-admin/firestore";
import { getDb } from "./firebase";

import { BRANCHES, type BranchSlug } from "./branches";
import { type SessionUser, type UserRole } from "./auth";
import { buildUsernamePrefix, formatAllocatedUsername } from "./username";

export interface UserRow {
  id: number;
  username: string;
  full_name: string;
  email: string;
  password_hash: string;
  branch: BranchSlug;
  region: string;
  role: UserRole;
  is_branch_admin?: boolean;
  organization: string;
  license_number: string;
  created_at: string;
}

export type InspectionStatus =
  | "draft"
  | "submitted"
  | "revision_requested"
  | "approved"
  | "rejected";

export type InspectionRecommendation = "pass" | "conditional" | "fail";

export interface ChecklistResponseItem {
  id: string;
  section: string;
  title: string;
  severity: "critical" | "major" | "minor";
  result: "pass" | "fail" | "na";
  measurementValue: string;
  measurementUnit?: string;
  notes: string;
}

export interface InspectionRow {
  id: number;
  inspection_code: string;
  branch: BranchSlug;
  facility_name: string;
  facility_location: string;
  batch_number: string;
  inspection_date: string;
  status: InspectionStatus;
  overall_score: number;
  recommendation: InspectionRecommendation;
  checklist_json: string;
  inspector_notes: string;
  inspector_username: string;
  inspector_name: string;
  supervisor_username: string | null;
  supervisor_name: string | null;
  review_comments: string | null;
  certificate_number: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogRow {
  id: number;
  branch: BranchSlug;
  inspection_id: number | null;
  inspection_code: string | null;
  actor_username: string;
  actor_role: string;
  action: string;
  details: string;
  created_at: string;
}

export function toSessionUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    email: row.email,
    branch: row.branch,
    region: row.region,
    role: row.role,
    isBranchAdmin: row.is_branch_admin === true,
    organization: row.organization,
    licenseNumber: row.license_number,
  };
}

export async function findUser(username: string) {
  if (!/^[A-Z]+-[A-Z]{1,4}-[A-Z]{2}\d{2,}$/.test(username)) return;
  return (await getDb().collection("users").doc(username).get()).data() as UserRow | undefined;
}

function counter(name: string) {
  return getDb().collection("counters").doc(name);
}

// Reserve all IDs before writing. Firestore retries the entire transaction on contention.
async function allocate(tx: Transaction, ...names: string[]) {
  const refs = names.map(counter);
  const snapshots = await tx.getAll(...refs);
  return snapshots.map((snapshot, i) => {
    const value = (snapshot.get("value") ?? 0) + 1;
    tx.set(refs[i], { value });
    return value as number;
  });
}

export async function previewUsername(branch: BranchSlug, region: string, name: string) {
  const stem = buildUsernamePrefix(branch, region, name);
  const last = (await counter(stem).get()).get("value") ?? 0;
  return formatAllocatedUsername(stem, last + 1);
}

function logs(branch: BranchSlug) {
  return getDb().collection("branches").doc(branch).collection("audit_logs");
}

type Actor = Pick<SessionUser, "username" | "branch" | "role">;

function audit(tx: Transaction, id: number, actor: Actor, action: string, details: string, inspection?: InspectionRow) {
  const row: AuditLogRow = {
    id, branch: actor.branch, inspection_id: inspection?.id ?? null,
    inspection_code: inspection?.inspection_code ?? null,
    actor_username: actor.username, actor_role: actor.role, action, details,
    created_at: new Date().toISOString(),
  };
  tx.create(logs(actor.branch).doc(String(id)), row);
}

export async function recordAuditLog(actor: Actor, action: string, details: string, inspection?: InspectionRow) {
  await getDb().runTransaction(async tx => {
    const [id] = await allocate(tx, "audit-" + actor.branch);
    audit(tx, id, actor, action, details, inspection);
  });
}

export async function registerInspector(input: Omit<UserRow, "id" | "username" | "role" | "created_at" | "is_branch_admin">) {
  const db = getDb();
  const stem = buildUsernamePrefix(input.branch, input.region, input.full_name);
  const emailId = createHash("sha256").update(input.email).digest("hex");
  const email = db.collection("emails").doc(emailId);
  return db.runTransaction(async tx => {
    if ((await tx.get(email)).exists) return null;
    const [id, seq, auditId] = await allocate(tx, "users", stem, "audit-" + input.branch);
    const username = formatAllocatedUsername(stem, seq);
    const row: UserRow = { ...input, id, username, role: "inspector", created_at: new Date().toISOString() };
    tx.create(email, { username });
    tx.create(db.collection("users").doc(username), row);
    audit(tx, auditId, row, "USER_REGISTERED", `Registered inspector ${username}.`);
    return row;
  });
}

export async function changeBranchRole(actor: SessionUser, username: string, role: UserRole) {
  const db = getDb();
  const users = db.collection("users");
  return db.runTransaction(async tx => {
    const [admin, target] = await tx.getAll(users.doc(actor.username), users.doc(username));
    if (admin.get("is_branch_admin") !== true || admin.get("id") !== actor.id ||
        admin.get("branch") !== actor.branch || target.get("branch") !== actor.branch ||
        target.get("username") !== username || actor.username === username) return "forbidden";
    const previous = target.get("role");
    if (previous === role) return "unchanged";
    const [id] = await allocate(tx, "audit-" + actor.branch);
    tx.update(target.ref, { role });
    audit(tx, id, actor, "ROLE_CHANGED",
      `Branch admin ${actor.username} changed ${username} from ${previous} to ${role}.`);
    return "updated";
  });
}

export async function branchData(branch: BranchSlug) {
  const db = getDb();
  const [reports, history, users] = await Promise.all([
    db.collection("inspections").where("branch", "==", branch).get(),
    logs(branch).orderBy("id", "desc").limit(100).get(),
    db.collection("users").where("branch", "==", branch)
      .select("id", "username", "full_name", "role", "region", "organization", "created_at").get(),
  ]);
  type Member = Pick<UserRow, "id" | "username" | "full_name" | "role" | "region" | "organization" | "created_at">;
  return {
    inspections: reports.docs.map(d => d.data() as InspectionRow)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at) || b.id - a.id),
    auditLogs: history.docs.map(d => d.data() as AuditLogRow),
    branchUsers: users.docs.map(d => d.data() as Member).sort((a, b) => a.id - b.id),
  };
}

export async function inspectionLogs(row: InspectionRow) {
  const history = await logs(row.branch).where("inspection_id", "==", row.id).get();
  return history.docs.map(d => d.data() as AuditLogRow).sort((a, b) => b.id - a.id);
}

function report(id: number) {
  return getDb().collection("inspections").doc(String(id));
}

export async function findInspection(id: number) {
  return (await report(id).get()).data() as InspectionRow | undefined;
}

function code(prefix: string, branch: BranchSlug, seq: number) {
  return `${prefix}-${BRANCHES[branch].prefix}-${new Date().getUTCFullYear()}-${String(seq).padStart(4, "0")}`;
}

type ReportFields = Pick<InspectionRow, "facility_name" | "facility_location" | "batch_number" |
  "inspection_date" | "overall_score" | "recommendation" | "checklist_json" | "inspector_notes">;

export async function createInspection(user: SessionUser, fields: ReportFields, submit: boolean) {
  const { branch } = user;
  return getDb().runTransaction(async tx => {
    const [id, seq, auditId] = await allocate(tx, "inspections", "reports-" + branch, "audit-" + branch);
    const now = new Date().toISOString();
    const row: InspectionRow = {
      ...fields, id, branch, inspection_code: code("INSP", branch, seq),
      status: submit ? "submitted" : "draft",
      inspector_username: user.username, inspector_name: user.fullName,
      supervisor_username: null, supervisor_name: null, review_comments: null,
      certificate_number: null, reviewed_at: null, created_at: now, updated_at: now,
    };
    tx.create(report(id), row);
    audit(tx, auditId, user, submit ? "INSPECTION_SUBMITTED" : "INSPECTION_CREATED",
      `${submit ? "Submitted" : "Saved draft"} ${row.inspection_code} for "${row.facility_name}" (Batch: ${row.batch_number}, Score: ${row.overall_score}%).`, row);
    return row;
  });
}

// Compare the Firestore version read during validation to prevent stale edits or double approvals.
export async function readForUpdate(id: number) {
  const snapshot = await report(id).get();
  const existing = snapshot.data() as InspectionRow | undefined;
  async function save(actor: SessionUser, changes: Partial<InspectionRow>, action: string, details: string) {
    if (!existing || !snapshot.updateTime) return null;
    const version = snapshot.updateTime;
    return getDb().runTransaction(async tx => {
      const latest = await tx.get(snapshot.ref);
      if (!latest.updateTime?.isEqual(version)) return null;
      if (existing.status === "submitted") {
        const reviewer = await tx.get(getDb().collection("users").doc(actor.username));
        if (reviewer.get("role") !== "supervisor" || reviewer.get("branch") !== existing.branch) return null;
      }
      const approve = action === "INSPECTION_APPROVED";
      const [auditId, seq] = await allocate(tx, "audit-" + actor.branch,
        ...(approve ? ["certificates-" + actor.branch] : []));
      const updated = { ...existing, ...changes, updated_at: new Date().toISOString() };
      if (approve) updated.certificate_number = code("CERT", actor.branch, seq);
      tx.set(snapshot.ref, updated);
      audit(tx, auditId, actor, action,
        approve ? `Approved ${updated.inspection_code} and issued certificate ${updated.certificate_number}.` : details, updated);
      return updated;
    });
  }
  return { existing, save };
}
