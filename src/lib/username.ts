import {
  BRANCHES,
  BranchSlug,
  getBranchFromUsername,
  isValidBranchSlug,
} from "./branches";

/**
 * Extracts deterministic 2-letter uppercase initials from a user's full name.
 * Example: "John Doe" -> "JD", "Ananya Rao Sharma" -> "AS", "Deepu" -> "DE".
 */
export function extractInitials(fullName: string): string {
  const cleaned = fullName
    .replace(/[^a-zA-Z\s-]/g, " ")
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);

  if (cleaned.length === 0) {
    return "XX";
  }

  if (cleaned.length === 1) {
    const word = cleaned[0].toUpperCase();
    return (word.slice(0, 2) + "X").slice(0, 2);
  }

  const first = cleaned[0][0] ?? "X";
  const last = cleaned[cleaned.length - 1][0] ?? "X";
  return `${first}${last}`.toUpperCase();
}

/**
 * Normalizes a region code entered during registration into 2-4 uppercase letters.
 */
export function normalizeRegionCode(region: string): string {
  const clean = region.replace(/[^a-zA-Z]/g, "").toUpperCase();
  if (!clean) return "GL";
  return clean.slice(0, 4);
}

/**
 * Builds the deterministic username stem before the 2-digit sequence suffix.
 * Example: ("food", "IN", "John Doe") -> "FOOD-IN-JD"
 */
export function buildUsernamePrefix(
  branchSlug: BranchSlug,
  regionCode: string,
  fullName: string
): string {
  const branch = BRANCHES[branchSlug];
  const region = normalizeRegionCode(regionCode);
  const initials = extractInitials(fullName);
  return `${branch.prefix}-${region}-${initials}`;
}

/**
 * Generates a live registration preview username before collision checking.
 * Example: "FOOD-IN-JD01"
 */
export function buildPreviewUsername(
  branchSlug: string,
  regionCode: string,
  fullName: string
): string {
  const safeSlug: BranchSlug = isValidBranchSlug(branchSlug)
    ? branchSlug
    : "general";
  const stem = buildUsernamePrefix(safeSlug, regionCode, fullName);
  return `${stem}01`;
}

/**
 * Formats a final allocated username given the stem and sequence number.
 */
export function formatAllocatedUsername(stem: string, sequence: number): string {
  const padded = String(sequence).padStart(2, "0");
  return `${stem}${padded}`;
}

/**
 * Resolves the target dashboard route directly from an allocated username.
 * Returns null if the username does not carry a recognized branch prefix.
 */
export function resolveRouteFromUsername(username: string): string | null {
  const branch = getBranchFromUsername(username);
  return branch ? `/branch/${branch.slug}` : null;
}
