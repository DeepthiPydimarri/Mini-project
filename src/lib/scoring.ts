import { BRANCHES, type BranchSlug } from "./branches";
import type {
  ChecklistResponseItem,
  InspectionRecommendation,
} from "./db";

export function validatedChecklist(branch: BranchSlug, input: unknown, submitting: boolean): ChecklistResponseItem[] | null {
  const template = BRANCHES[branch].checklist;
  if (!Array.isArray(input) || input.length !== template.length) return null;
  const items: ChecklistResponseItem[] = [];
  for (const { id, section, title, severity, measurementUnit } of template) {
    const response = input.find((entry) => entry?.id === id);
    if (!response || !["pass", "fail", "na"].includes(response.result) ||
        typeof response.measurementValue !== "string" || typeof response.notes !== "string") return null;
    items.push({ id, section, title, severity, measurementUnit, result: response.result,
      measurementValue: response.measurementValue, notes: response.notes });
  }
  if (submitting && items.every((item) => item.result === "na")) return null;
  return items;
}

export interface ComplianceSummary {
  score: number;
  recommendation: InspectionRecommendation;
  passedCount: number;
  failedCount: number;
  naCount: number;
  criticalFailures: number;
}

/**
 * Computes deterministic compliance score and pass/conditional/fail recommendation
 * from an inspection's checklist responses.
 */
export function computeComplianceSummary(
  items: ChecklistResponseItem[]
): ComplianceSummary {
  let passedCount = 0;
  let failedCount = 0;
  let naCount = 0;
  let criticalFailures = 0;

  for (const item of items) {
    if (item.result === "pass") {
      passedCount += 1;
    } else if (item.result === "fail") {
      failedCount += 1;
      if (item.severity === "critical") {
        criticalFailures += 1;
      }
    } else {
      naCount += 1;
    }
  }

  const applicable = passedCount + failedCount;
  const score =
    applicable === 0 ? 0 : Math.round((passedCount / applicable) * 100);

  let recommendation: InspectionRecommendation = "pass";
  if (criticalFailures > 0 || score < 70) {
    recommendation = "fail";
  } else if (failedCount > 0 || score < 90) {
    recommendation = "conditional";
  }

  return {
    score,
    recommendation,
    passedCount,
    failedCount,
    naCount,
    criticalFailures,
  };
}
