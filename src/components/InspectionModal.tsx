"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Edit3,
  FileCheck2,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type { BranchDefinition } from "@/lib/branches";
import type { ChecklistResponseItem, InspectionRow } from "@/lib/db";

interface InspectionModalProps {
  inspection: InspectionRow;
  branch: BranchDefinition;
  currentUser: SessionUser;
  onClose: () => void;
  onEdit: (inspection: InspectionRow) => void;
  onReviewed: (updated: InspectionRow) => void;
}

export function InspectionModal({
  inspection,
  branch,
  currentUser,
  onClose,
  onEdit,
  onReviewed,
}: InspectionModalProps) {
  const [reviewComments, setReviewComments] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const items: ChecklistResponseItem[] = (() => {
    try {
      return JSON.parse(inspection.checklist_json) as ChecklistResponseItem[];
    } catch {
      return [];
    }
  })();

  const canReview =
    currentUser.role === "supervisor" && currentUser.username !== inspection.inspector_username &&
    inspection.status === "submitted";
  const canEdit =
    currentUser.username === inspection.inspector_username &&
    (inspection.status === "draft" || inspection.status === "revision_requested");

  async function submitDecision(
    decision: "approve" | "request_revision" | "reject"
  ) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/inspections/${inspection.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "review",
          decision,
          reviewComments,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit review decision.");
        setSubmitting(false);
        return;
      }
      onReviewed(data.inspection);
    } catch {
      setError("Network error while submitting review.");
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">
                {inspection.inspection_code}
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase ${
                  inspection.status === "approved"
                    ? "bg-emerald-100 text-emerald-800"
                    : inspection.status === "submitted"
                      ? "bg-sky-100 text-sky-800"
                      : inspection.status === "revision_requested"
                        ? "bg-amber-100 text-amber-800"
                        : inspection.status === "rejected"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-slate-200 text-slate-700"
                }`}
              >
                {inspection.status.replace("_", " ")}
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mt-0.5">
              {inspection.facility_name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Metadata Grid */}
          <div className="grid sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Location</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {inspection.facility_location}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Batch / Lot</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {inspection.batch_number}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Inspector</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {inspection.inspector_username}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Compliance Score</div>
              <div className="font-bold text-base text-slate-900 mt-0.5">
                {inspection.overall_score}% ({inspection.recommendation})
              </div>
            </div>
          </div>

          {inspection.certificate_number && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Award className="w-6 h-6 text-emerald-700" />
                <div>
                  <div className="text-xs font-semibold uppercase text-emerald-800">
                    Official Certificate Issued
                  </div>
                  <div className="font-mono font-bold text-emerald-950">
                    {inspection.certificate_number}
                  </div>
                </div>
              </div>
              <Link
                href={`/branch/${branch.slug}/certificate/${inspection.id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                <FileCheck2 className="w-4 h-4" />
                Open / Print PDF Certificate
              </Link>
            </div>
          )}

          {/* Checklist Breakdown */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Checklist Verification Breakdown
            </h4>
            {items.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase">
                      {item.section}
                    </span>
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      {item.severity}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-slate-900 mt-0.5">
                    {item.title}
                  </div>
                  {item.notes && (
                    <p className="text-xs text-slate-600 mt-1">{item.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.measurementValue && (
                    <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
                      {item.measurementValue} {item.measurementUnit ?? ""}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold uppercase px-2.5 py-1 rounded-lg ${
                      item.result === "pass"
                        ? "bg-emerald-100 text-emerald-800"
                        : item.result === "fail"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {item.result === "pass" && (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    {item.result === "fail" && <XCircle className="w-3.5 h-3.5" />}
                    {item.result}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {inspection.inspector_notes && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm">
              <div className="text-xs font-semibold uppercase text-slate-500 mb-1">
                Inspector Notes
              </div>
              <p className="text-slate-800">{inspection.inspector_notes}</p>
            </div>
          )}

          {inspection.review_comments && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm">
              <div className="text-xs font-semibold uppercase text-amber-800 mb-1">
                Supervisor Review ({inspection.supervisor_username})
              </div>
              <p className="text-amber-950">{inspection.review_comments}</p>
            </div>
          )}

          {/* Supervisor Review Controls */}
          {canReview && (
            <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3">
              <div className="text-sm font-bold">
                Supervisor Review & Sign-Off ({currentUser.username})
              </div>
              {error && (
                <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs">
                  {error}
                </div>
              )}
              <textarea
                rows={2}
                placeholder="Enter review comments (required if requesting revision or rejecting)..."
                value={reviewComments}
                onChange={(e) => setReviewComments(e.target.value)}
                className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitDecision("approve")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve & Issue Certificate
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitDecision("request_revision")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-60"
                >
                  <RotateCcw className="w-4 h-4" />
                  Request Revision
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitDecision("reject")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold disabled:opacity-60"
                >
                  <XCircle className="w-4 h-4" />
                  Reject Report
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Updated {new Date(inspection.updated_at).toLocaleString()}
          </div>
          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => onEdit(inspection)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit / Submit Report
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
