"use client";

import Link from "next/link";
import { ArrowLeft, Award, CheckCircle2, Printer, ShieldCheck } from "lucide-react";
import type { BranchDefinition } from "@/lib/branches";
import type { ChecklistResponseItem, InspectionRow } from "@/lib/db";

interface CertificateViewProps {
  branch: BranchDefinition;
  inspection: InspectionRow;
  verificationHash: string;
}

export function CertificateView({
  branch,
  inspection,
  verificationHash,
}: CertificateViewProps) {
  const items: ChecklistResponseItem[] = (() => {
    try {
      return JSON.parse(inspection.checklist_json) as ChecklistResponseItem[];
    } catch {
      return [];
    }
  })();

  async function handlePrintPdf() {
    await fetch(`/api/inspections/${inspection.id}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "PDF" }),
    }).catch(() => {});
    window.print();
  }

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      {/* Action Bar (Hidden when printing to PDF) */}
      <div className="no-print max-w-4xl mx-auto mb-6 flex items-center justify-between gap-4">
        <Link
          href={`/branch/${branch.slug}`}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {branch.shortName} Branch
        </Link>

        <button
          type="button"
          onClick={() => void handlePrintPdf()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-sm"
        >
          <Printer className="w-4 h-4" />
          Print / Save as PDF Certificate
        </button>
      </div>

      {/* Official Printable Certificate */}
      <div className="print-certificate max-w-4xl mx-auto bg-white rounded-2xl border-2 border-slate-900 shadow-xl p-8 sm:p-12 space-y-8">
        {/* Certificate Top Crest */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b-2 border-slate-200">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500">
              <ShieldCheck className="w-4 h-4 text-slate-900" />
              InspectFlow Regulatory Assurance Portal
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Certificate of Inspection Compliance
            </h1>
            <p className="text-sm text-slate-600">{branch.name}</p>
          </div>

          <div className="sm:text-right space-y-1 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold uppercase">
              <Award className="w-4 h-4" />
              Approved & Certified
            </div>
            <div className="font-mono text-lg font-bold text-slate-900 mt-1">
              {inspection.certificate_number}
            </div>
            <div className="font-mono text-xs text-slate-500">
              Report: {inspection.inspection_code}
            </div>
          </div>
        </div>

        {/* Entity & Batch Details */}
        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div>
              <div className="text-xs uppercase text-slate-500 font-semibold">
                {branch.sampleEntityLabel}
              </div>
              <div className="font-bold text-slate-900 text-base">
                {inspection.facility_name}
              </div>
              <div className="text-slate-600">
                {inspection.facility_location}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase text-slate-500 font-semibold">
                {branch.sampleBatchLabel}
              </div>
              <div className="font-mono font-bold text-slate-900">
                {inspection.batch_number}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex justify-between">
              <span className="text-xs uppercase text-slate-500 font-semibold">
                Inspection Date
              </span>
              <span className="font-mono font-semibold text-slate-900">
                {inspection.inspection_date}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-xs uppercase text-slate-500 font-semibold">
                Compliance Score
              </span>
              <span className="font-mono font-bold text-emerald-700">
                {inspection.overall_score}% (
                {inspection.recommendation.toUpperCase()})
              </span>
            </div>
            <div className="pt-1">
              <div className="text-xs uppercase text-slate-500 font-semibold mb-1">
                Applicable Standards
              </div>
              <div className="flex flex-wrap gap-1">
                {branch.standards.map((s) => (
                  <span
                    key={s}
                    className="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-800"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Checklist Summary Table */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Verified Regulatory Checkpoints
          </h2>
          <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
            <thead className="bg-slate-100 text-slate-700 uppercase">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Section</th>
                <th className="px-3 py-2.5 font-semibold">Checkpoint</th>
                <th className="px-3 py-2.5 font-semibold">Measured</th>
                <th className="px-3 py-2.5 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2.5 text-slate-600">{item.section}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-900">
                    {item.title}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-700">
                    {item.measurementValue
                      ? `${item.measurementValue} ${item.measurementUnit ?? ""}`
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className="inline-flex items-center gap-1 font-bold uppercase text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.result}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Sign-Off Block */}
        <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200 text-sm">
          <div className="p-4 rounded-xl border border-slate-200">
            <div className="text-xs uppercase text-slate-500 font-semibold">
              Conducted By (Field Inspector)
            </div>
            <div className="font-bold text-slate-900 mt-1">
              {inspection.inspector_name}
            </div>
            <div className="font-mono text-xs text-slate-600">
              Allocated ID: {inspection.inspector_username}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200">
            <div className="text-xs uppercase text-slate-500 font-semibold">
              Certified By (Branch Supervisor)
            </div>
            <div className="font-bold text-slate-900 mt-1">
              {inspection.supervisor_name ?? "Branch Supervisor"}
            </div>
            <div className="font-mono text-xs text-slate-600">
              Allocated ID: {inspection.supervisor_username}
            </div>
          </div>
        </div>

        {/* Verification Footer */}
        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
          <div>
            Verification Digest:{" "}
            <code className="font-mono text-slate-700">{verificationHash}</code>
          </div>
          <div>
            Issued:{" "}
            {inspection.reviewed_at
              ? new Date(inspection.reviewed_at).toLocaleString()
              : new Date(inspection.updated_at).toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}
