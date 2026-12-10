"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, FileText, Save, Send, XCircle } from "lucide-react";
import type { BranchDefinition } from "@/lib/branches";
import type { ChecklistResponseItem, InspectionRow } from "@/lib/db";
import { computeComplianceSummary } from "@/lib/scoring";

interface ChecklistEditorProps {
  branch: BranchDefinition;
  editingInspection: InspectionRow | null;
  onCancelEdit: () => void;
  onSaved: (inspection: InspectionRow) => void;
}

function buildInitialItems(
  branch: BranchDefinition,
  editing: InspectionRow | null
): ChecklistResponseItem[] {
  let savedItems: ChecklistResponseItem[] = [];
  if (editing) {
    try {
      const saved = JSON.parse(editing.checklist_json);
      if (Array.isArray(saved)) savedItems = saved;
    } catch {
      // fall back to fresh template
    }
  }
  return branch.checklist.map((item) => {
    const saved = savedItems.find((entry) => entry?.id === item.id);
    return {
      id: item.id,
      section: item.section,
      title: item.title,
      severity: item.severity,
      result: saved && ["pass", "fail", "na"].includes(saved.result) ? saved.result : "na",
      measurementValue: typeof saved?.measurementValue === "string" ? saved.measurementValue : "",
      measurementUnit: item.measurementUnit,
      notes: typeof saved?.notes === "string" ? saved.notes : "",
    };
  });
}

export function ChecklistEditor({
  branch,
  editingInspection,
  onCancelEdit,
  onSaved,
}: ChecklistEditorProps) {
  const [facilityName, setFacilityName] = useState(
    editingInspection?.facility_name ?? ""
  );
  const [facilityLocation, setFacilityLocation] = useState(
    editingInspection?.facility_location ?? ""
  );
  const [batchNumber, setBatchNumber] = useState(
    editingInspection?.batch_number ?? ""
  );
  const [inspectionDate, setInspectionDate] = useState(
    editingInspection?.inspection_date ?? new Date().toISOString().slice(0, 10)
  );
  const [inspectorNotes, setInspectorNotes] = useState(
    editingInspection?.inspector_notes ?? ""
  );
  const [items, setItems] = useState<ChecklistResponseItem[]>(() =>
    buildInitialItems(branch, editingInspection)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => computeComplianceSummary(items), [items]);
  const templateById = useMemo(
    () => new Map(branch.checklist.map((t) => [t.id, t])),
    [branch]
  );

  function updateItem(
    index: number,
    patch: Partial<ChecklistResponseItem>
  ) {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  async function handleSave(submitNow: boolean) {
    setError(null);
    setSaving(true);
    try {
      const endpoint = editingInspection
        ? `/api/inspections/${editingInspection.id}`
        : "/api/inspections";
      const method = editingInspection ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityName,
          facilityLocation,
          batchNumber,
          inspectionDate,
          inspectorNotes,
          checklist: items,
          submitNow,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save inspection report.");
        setSaving(false);
        return;
      }
      onSaved(data.inspection);
    } catch {
      setError("Network error while saving inspection report.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-slate-700" />
            {editingInspection
              ? `Edit Report ${editingInspection.inspection_code}`
              : `New ${branch.shortName} Inspection Report`}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Complete the {branch.shortName.toLowerCase()} regulatory checklist
            and record measured values.
          </p>
        </div>

        {/* Live Compliance Score Meter */}
        <div className="flex items-center gap-4 px-4 py-2.5 rounded-xl bg-slate-900 text-white shrink-0">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Compliance Score
            </div>
            <div className="text-2xl font-bold font-mono">{summary.score}%</div>
          </div>
          <div className="h-8 w-px bg-slate-700" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Recommendation
            </div>
            <div
              className={`text-sm font-bold uppercase ${
                summary.recommendation === "pass"
                  ? "text-emerald-400"
                  : summary.recommendation === "conditional"
                    ? "text-amber-400"
                    : "text-rose-400"
              }`}
            >
              {summary.recommendation}
            </div>
          </div>
        </div>
      </div>

      {editingInspection?.review_comments && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          <div className="font-semibold">Supervisor Revision Notes:</div>
          <p className="mt-1">{editingInspection.review_comments}</p>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* Metadata Fields */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
            {branch.sampleEntityLabel}
          </label>
          <input
            type="text"
            required
            placeholder="Facility or supplier name"
            value={facilityName}
            onChange={(e) => setFacilityName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
            Site Location
          </label>
          <input
            type="text"
            required
            placeholder="City, State / Zone"
            value={facilityLocation}
            onChange={(e) => setFacilityLocation(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
            {branch.sampleBatchLabel}
          </label>
          <input
            type="text"
            required
            placeholder="e.g. LOT-2026-881"
            value={batchNumber}
            onChange={(e) => setBatchNumber(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
            Inspection Date
          </label>
          <input
            type="date"
            required
            value={inspectionDate}
            onChange={(e) => setInspectionDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      {/* Checklist Items */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Domain Checklist Checkpoints ({items.length})
          </h3>
          <span className="text-xs text-slate-500">
            Passed: {summary.passedCount} · Failed: {summary.failedCount} ·
            Critical Fails: {summary.criticalFailures}
          </span>
        </div>

        {items.map((item, idx) => {
          const tpl = templateById.get(item.id);
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-4 space-y-3 transition ${
                item.result === "fail"
                  ? "border-rose-300 bg-rose-50/40"
                  : "border-slate-200 bg-slate-50/50"
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {item.section}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        item.severity === "critical"
                          ? "bg-rose-100 text-rose-800"
                          : item.severity === "major"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {item.severity}
                    </span>
                  </div>
                  <h4 className="font-semibold text-slate-900 text-sm">
                    {item.title}
                  </h4>
                  {tpl?.description && (
                    <p className="text-xs text-slate-600">{tpl.description}</p>
                  )}
                </div>

                {/* Result Selector */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {(["pass", "fail", "na"] as const).map((opt) => {
                    const selected = item.result === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateItem(idx, { result: opt })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase transition inline-flex items-center gap-1 ${
                          selected
                            ? opt === "pass"
                              ? "bg-emerald-600 text-white"
                              : opt === "fail"
                                ? "bg-rose-600 text-white"
                                : "bg-slate-700 text-white"
                            : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {opt === "pass" && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {opt === "fail" && <XCircle className="w-3.5 h-3.5" />}
                        {opt === "na" ? "N/A" : opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-12 gap-3">
                {tpl?.measurementLabel && (
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {tpl.measurementLabel} ({tpl.measurementUnit})
                      {tpl.expectedRange ? ` · Target: ${tpl.expectedRange}` : ""}
                    </label>
                    <input
                      type="text"
                      placeholder={`Enter ${tpl.measurementUnit}`}
                      value={item.measurementValue}
                      onChange={(e) =>
                        updateItem(idx, { measurementValue: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                )}
                <div
                  className={
                    tpl?.measurementLabel ? "sm:col-span-8" : "sm:col-span-12"
                  }
                >
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Checkpoint Evidence / Field Observations
                  </label>
                  <input
                    type="text"
                    placeholder="Record observed readings, sample IDs, or non-conformance details..."
                    value={item.notes}
                    onChange={(e) => updateItem(idx, { notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary Notes */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
          Overall Inspector Summary & Corrective Actions
        </label>
        <textarea
          rows={3}
          placeholder="Summarize overall compliance posture, calibration status, and any follow-up requirements..."
          value={inspectorNotes}
          onChange={(e) => setInspectorNotes(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-200">
        {editingInspection && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Cancel Edit
          </button>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(false)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          Save as Draft
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(true)}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm disabled:opacity-60 ${branch.theme.button}`}
        >
          <Send className="w-4 h-4" />
          {saving ? "Submitting..." : "Submit for Supervisor Review"}
        </button>
      </div>
    </div>
  );
}
