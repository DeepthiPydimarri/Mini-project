"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  ClipboardCheck,
  Download,
  FilePlus2,
  History,
  LogOut,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type { BranchDefinition } from "@/lib/branches";
import type { AuditLogRow, InspectionRow } from "@/lib/db";
import { BranchIcon } from "./BranchIcon";
import { ChecklistEditor } from "./ChecklistEditor";
import { RoleManager } from "./RoleManager";
import { InspectionModal } from "./InspectionModal";

interface BranchMemberSummary {
  username: string;
  full_name: string;
  role: string;
  region: string;
  organization: string;
  created_at: string;
}

interface BranchWorkspaceProps {
  branch: BranchDefinition;
  currentUser: SessionUser;
  initialInspections: InspectionRow[];
  initialAuditLogs: AuditLogRow[];
  initialMembers: BranchMemberSummary[];
}

type TabKey =
  | "inspections"
  | "editor"
  | "review"
  | "certificates"
  | "roles"
  | "audit";

export function BranchWorkspace({
  branch,
  currentUser,
  initialInspections,
  initialAuditLogs,
  initialMembers,
}: BranchWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("inspections");
  const [inspections, setInspections] =
    useState<InspectionRow[]>(initialInspections);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>(initialAuditLogs);
  const [members, setMembers] =
    useState<BranchMemberSummary[]>(initialMembers);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedInspection, setSelectedInspection] =
    useState<InspectionRow | null>(null);
  const [editingInspection, setEditingInspection] =
    useState<InspectionRow | null>(null);

  const refreshBranchData = useCallback(async () => {
    const res = await fetch(`/api/inspections?branch=${branch.slug}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setInspections(data.inspections ?? []);
      setAuditLogs(data.auditLogs ?? []);
      setMembers(data.branchUsers ?? []);
    }
  }, [branch.slug]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleExportJson(insp: InspectionRow) {
    await fetch(`/api/inspections/${insp.id}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "JSON" }),
    });
    const blob = new Blob([JSON.stringify(insp, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${insp.inspection_code}.json`;
    a.click();
    URL.revokeObjectURL(url);
    void refreshBranchData();
  }

  const pendingReviews = useMemo(
    () => inspections.filter((i) => i.status === "submitted"),
    [inspections]
  );

  const approvedCertificates = useMemo(
    () =>
      inspections.filter(
        (i) => i.status === "approved" && Boolean(i.certificate_number)
      ),
    [inspections]
  );

  const avgScore = useMemo(() => {
    if (inspections.length === 0) return 0;
    const sum = inspections.reduce((acc, i) => acc + i.overall_score, 0);
    return Math.round(sum / inspections.length);
  }, [inspections]);

  const filteredInspections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inspections.filter((i) => {
      const matchesStatus =
        statusFilter === "all" || i.status === statusFilter;
      const matchesSearch =
        !q ||
        i.inspection_code.toLowerCase().includes(q) ||
        i.facility_name.toLowerCase().includes(q) ||
        i.batch_number.toLowerCase().includes(q) ||
        i.inspector_username.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [inspections, searchQuery, statusFilter]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Branch Header Banner */}
      <header
        className={`bg-gradient-to-r ${branch.theme.headerBg} text-white shadow-lg`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <BranchIcon slug={branch.slug} className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white/20 text-white">
                    {branch.prefix} BRANCH
                  </span>
                  <span className="text-xs text-white/75 font-mono">
                    /branch/{branch.slug}
                  </span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight mt-1">
                  {branch.name}
                </h1>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {branch.standards.map((std) => (
                    <span
                      key={std}
                      className="text-[11px] px-2 py-0.5 rounded bg-black/25 border border-white/15 text-white/90"
                    >
                      {std}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Active Authenticated User Pill */}
            <div className="flex items-center gap-3 flex-wrap self-start md:self-center">
              <div className="px-4 py-2 rounded-xl bg-black/25 border border-white/15 text-right">
                <div className="font-mono text-sm font-bold text-white">
                  {currentUser.username}
                </div>
                <div className="text-xs text-white/80 capitalize">
                  {currentUser.fullName} ({currentUser.region})
                </div>
                <div className="mt-1 flex flex-wrap justify-end gap-2 text-xs font-semibold">
                  <span className="rounded-md bg-white px-2 py-1 text-slate-900">
                    Your role: <span className="capitalize">{currentUser.role}</span>
                  </span>
                  {currentUser.isBranchAdmin && <span className="rounded-md bg-amber-100 px-2 py-1 text-amber-950">Branch Admin</span>}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold transition"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500">
              Total Branch Inspections
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {inspections.length}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500">
              Pending Supervisor Review
            </div>
            <div className="text-2xl font-bold text-sky-700 mt-1">
              {pendingReviews.length}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500">
              Issued Certificates
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              {approvedCertificates.length}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500">
              Avg. Compliance Score
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {avgScore}%
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("inspections")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeTab === "inspections"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              All Reports ({inspections.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingInspection(null);
                setActiveTab("editor");
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeTab === "editor"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <FilePlus2 className="w-4 h-4" />
              {editingInspection ? "Edit Report" : "New Inspection"}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("review")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeTab === "review"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Supervisor Review Queue
              {pendingReviews.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs bg-sky-500 text-white">
                  {pendingReviews.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("certificates")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeTab === "certificates"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Award className="w-4 h-4" />
              Certificates ({approvedCertificates.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("audit")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeTab === "audit"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <History className="w-4 h-4" />
              Audit Trail & Roster
            </button>
            {currentUser.isBranchAdmin && (
              <button type="button" aria-pressed={activeTab === "roles"}
                onClick={() => { setActiveTab("roles"); void refreshBranchData(); }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 aria-pressed:bg-slate-900 aria-pressed:text-white">
                <Users className="h-4 w-4" /> Manage Roles
              </button>
            )}
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === "roles" && currentUser.isBranchAdmin && (
          <RoleManager members={members} self={currentUser.username} refresh={refreshBranchData} />
        )}
        {activeTab === "inspections" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by code, facility, batch, or inspector username..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="all">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted (Pending Review)</option>
                <option value="revision_requested">Revision Requested</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {filteredInspections.length === 0 ? (
                <div className="p-10 text-center text-slate-500 text-sm">
                  No inspection reports match your filters. Click{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("editor")}
                    className="font-semibold text-slate-900 underline"
                  >
                    New Inspection
                  </button>{" "}
                  to create one.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Report ID</th>
                        <th className="px-4 py-3 font-semibold">
                          Facility & Batch
                        </th>
                        <th className="px-4 py-3 font-semibold">Inspector</th>
                        <th className="px-4 py-3 font-semibold">Score</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredInspections.map((insp) => (
                        <tr
                          key={insp.id}
                          className="hover:bg-slate-50/80 transition"
                        >
                          <td className="px-4 py-3.5 font-mono text-xs font-bold text-slate-900">
                            {insp.inspection_code}
                            <div className="font-sans font-normal text-slate-500 mt-0.5">
                              {insp.inspection_date}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-900">
                              {insp.facility_name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {insp.facility_location} ·{" "}
                              <span className="font-mono">
                                {insp.batch_number}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                            {insp.inspector_username}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-mono font-bold text-slate-900">
                              {insp.overall_score}%
                            </span>
                            <span className="ml-1.5 text-[11px] uppercase text-slate-500">
                              ({insp.recommendation})
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                                insp.status === "approved"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : insp.status === "submitted"
                                    ? "bg-sky-100 text-sky-800"
                                    : insp.status === "revision_requested"
                                      ? "bg-amber-100 text-amber-800"
                                      : insp.status === "rejected"
                                        ? "bg-rose-100 text-rose-800"
                                        : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {insp.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => setSelectedInspection(insp)}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                            >
                              Inspect / Review
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "editor" && (
          <ChecklistEditor
            key={editingInspection?.id ?? "new"}
            branch={branch}
            editingInspection={editingInspection}
            onCancelEdit={() => {
              setEditingInspection(null);
              setActiveTab("inspections");
            }}
            onSaved={async () => {
              setEditingInspection(null);
              await refreshBranchData();
              setActiveTab("inspections");
            }}
          />
        )}

        {activeTab === "review" && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-sky-600" />
                  Branch Supervisor Review Queue
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {currentUser.role === "supervisor"
                    ? "You are signed in as a Supervisor. Open any submitted report to approve & certify, request revision, or reject."
                    : "You are signed in as an Inspector. Reports awaiting supervisor sign-off appear here."}
                </p>
              </div>
              <span className="font-mono text-xs px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                Role: {currentUser.role.toUpperCase()}
              </span>
            </div>

            {pendingReviews.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                All submitted inspections in the {branch.shortName} branch have
                been reviewed.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {pendingReviews.map((insp) => (
                  <div
                    key={insp.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-sky-700">
                          {insp.inspection_code}
                        </span>
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                          Score: {insp.overall_score}%
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-lg mt-1">
                        {insp.facility_name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {insp.facility_location} · Batch {insp.batch_number} ·
                        By{" "}
                        <span className="font-mono">
                          {insp.inspector_username}
                        </span>
                      </p>
                      {insp.inspector_notes && (
                        <p className="text-xs text-slate-600 mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                          {insp.inspector_notes}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedInspection(insp)}
                      className={`w-full py-2.5 rounded-xl text-xs font-semibold ${branch.theme.button}`}
                    >
                      {currentUser.role === "supervisor"
                        ? "Open Supervisor Sign-Off"
                        : "View Pending Report"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "certificates" && (
          <div className="space-y-4">
            {approvedCertificates.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                No certificates issued yet in this branch. Approve a submitted
                inspection as a Supervisor to issue one.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {approvedCertificates.map((insp) => (
                  <div
                    key={insp.id}
                    className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          Certified Compliance
                        </span>
                        <h3 className="font-mono text-lg font-bold text-slate-900">
                          {insp.certificate_number}
                        </h3>
                      </div>
                      <Award className="w-7 h-7 text-emerald-600 shrink-0" />
                    </div>

                    <div className="text-sm space-y-1 text-slate-700">
                      <div className="font-semibold text-slate-900">
                        {insp.facility_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        Report {insp.inspection_code} · Batch{" "}
                        {insp.batch_number} · Score {insp.overall_score}%
                      </div>
                      <div className="text-xs text-slate-500">
                        Inspector:{" "}
                        <span className="font-mono">
                          {insp.inspector_username}
                        </span>{" "}
                        · Approved by:{" "}
                        <span className="font-mono">
                          {insp.supervisor_username}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <Link
                        href={`/branch/${branch.slug}/certificate/${insp.id}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        <Award className="w-3.5 h-3.5" />
                        View / Print PDF Certificate
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleExportJson(insp)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export JSON
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "audit" && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Audit Trail */}
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <History className="w-5 h-5 text-slate-700" />
                Immutable Branch Audit Trail ({auditLogs.length})
              </h2>
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-3 text-sm space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                          {log.action}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {log.actor_username}
                        </span>
                        <span className="text-[11px] uppercase text-slate-400">
                          ({log.actor_role})
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{log.details}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Allocated Branch Roster */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-slate-700" />
                Allocated Branch Roster ({members.length})
              </h2>
              <div className="space-y-2.5">
                {members.map((m) => (
                  <div
                    key={m.username}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {m.username}
                      </span>
                      <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                        {m.role}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-700 mt-1">
                      {m.full_name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {m.organization} · {m.region}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {selectedInspection && (
        <InspectionModal
          inspection={selectedInspection}
          branch={branch}
          currentUser={currentUser}
          onClose={() => setSelectedInspection(null)}
          onEdit={(insp) => {
            setSelectedInspection(null);
            setEditingInspection(insp);
            setActiveTab("editor");
          }}
          onReviewed={async (updated) => {
            setSelectedInspection(updated);
            await refreshBranchData();
          }}
        />
      )}
    </div>
  );
}
