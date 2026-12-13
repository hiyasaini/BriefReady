import { CHECKLIST, DIMENSION_META } from "./checklist";
import { DIMENSIONS, type Dimension, type Finding, type FindingStatus } from "./schemas";

/**
 * SCOPE X-RAY SCORING (deterministic)
 * -----------------------------------
 * Every non-suggested finding is a scored item:
 *   Confirmed with verified evidence  = 1 point
 *   Unclear, or Confirmed but unverified = 0.5 points
 *   Missing                            = 0 points
 * Dimension clarity = points / items.
 *
 * Levels:
 *   High          ≥ 75%
 *   Partial       40–74%
 *   Low           < 40%
 *   Insufficient  nothing in the dimension is confirmed or even mentioned
 *
 * Because the checklist guarantees at least one item per dimension, a request
 * that says nothing about a dimension scores 0, never a misleading 100%.
 */

export const POINTS = { confirmed: 1, unclear: 0.5, missing: 0 } as const;

export type ClarityLevel = "high" | "partial" | "low" | "insufficient";

export interface DimensionScore {
  dimension: Dimension;
  label: string;
  description: string;
  score: number; // 0–100, integer
  level: ClarityLevel;
  confirmed: number;
  unclear: number;
  missing: number;
  total: number;
  explanation: string;
  findingIds: string[];
}

export interface ScopeScore {
  overall: number;
  overallLevel: ClarityLevel;
  dimensions: DimensionScore[];
  totals: { confirmed: number; unclear: number; missing: number; suggested: number };
}

/** The status a finding counts as for scoring: unverified "confirmed" is treated as unclear. */
export function effectiveStatus(f: Finding): FindingStatus {
  if (f.status === "confirmed" && f.verification !== "verified") return "unclear";
  return f.status;
}

export function levelFor(score: number, confirmed: number, unclear: number): ClarityLevel {
  if (confirmed === 0 && unclear === 0) return "insufficient";
  if (score >= 75) return "high";
  if (score >= 40) return "partial";
  return "low";
}

export const LEVEL_META: Record<ClarityLevel, { label: string; tone: string }> = {
  high: { label: "High clarity", tone: "confirmed" },
  partial: { label: "Partial clarity", tone: "unclear" },
  low: { label: "Low clarity", tone: "missing" },
  insufficient: { label: "Insufficient information", tone: "missing" },
};

function explain(d: Omit<DimensionScore, "explanation" | "label" | "description">): string {
  if (d.total === 0) return "No items were assessed in this dimension.";
  const parts: string[] = [];
  if (d.confirmed) parts.push(`${d.confirmed} confirmed`);
  if (d.unclear) parts.push(`${d.unclear} unclear`);
  if (d.missing) parts.push(`${d.missing} missing`);
  const calc = `(${d.confirmed} × 1 + ${d.unclear} × 0.5) ÷ ${d.total} = ${d.score}%`;
  if (d.level === "insufficient") return `${parts.join(", ")}. The request says nothing usable about this area yet. ${calc}.`;
  return `${parts.join(", ")} out of ${d.total} items. ${calc}.`;
}

export function scoreScope(findings: Finding[]): ScopeScore {
  const scored = findings.filter((f) => f.status !== "suggested");
  const dimensions = DIMENSIONS.map((dimension) => {
    const items = scored.filter((f) => f.dimension === dimension);
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    for (const f of items) {
      const s = effectiveStatus(f);
      if (s === "confirmed") confirmed++;
      else if (s === "unclear") unclear++;
      else missing++;
    }
    const total = items.length;
    const score = total === 0 ? 0 : Math.round(((confirmed * POINTS.confirmed + unclear * POINTS.unclear) / total) * 100);
    const level = levelFor(score, confirmed, unclear);
    const base = { dimension, score, level, confirmed, unclear, missing, total, findingIds: items.map((f) => f.id) };
    return { ...base, label: DIMENSION_META[dimension].label, description: DIMENSION_META[dimension].description, explanation: explain(base) };
  });

  const totalItems = dimensions.reduce((a, d) => a + d.total, 0);
  const c = dimensions.reduce((a, d) => a + d.confirmed, 0);
  const u = dimensions.reduce((a, d) => a + d.unclear, 0);
  const m = dimensions.reduce((a, d) => a + d.missing, 0);
  const overall = totalItems === 0 ? 0 : Math.round(((c + u * 0.5) / totalItems) * 100);
  return {
    overall,
    overallLevel: levelFor(overall, c, u),
    dimensions,
    totals: { confirmed: c, unclear: u, missing: m, suggested: findings.filter((f) => f.status === "suggested").length },
  };
}

export const CHECKLIST_SIZE = CHECKLIST.length;
