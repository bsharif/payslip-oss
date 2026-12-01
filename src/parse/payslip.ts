import { findAmounts } from "./amount.js";
import { canonicaliseLabel, isDeductionLabel, type CanonicalLabel } from "./labels.js";

export interface ParsedLine {
  readonly rawLabel: string;
  readonly canonical: CanonicalLabel;
  readonly kind: "earning" | "deduction";
  readonly amountPence: number;
}

export interface ParsedPayslip {
  readonly payDate: string | null;
  readonly periodStart: string | null;
  readonly periodEnd: string | null;
  readonly grossPence: number | null;
  readonly netPence: number | null;
  readonly lines: readonly ParsedLine[];
  readonly warnings: readonly string[];
  /** 0..1, based on how much of the expected structure was recovered. */
  readonly confidence: number;
}

type Section = "earning" | "deduction" | "ytd" | "unknown";

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

/** Parses dd/mm/yyyy, dd-mm-yyyy, yyyy-mm-dd and "28 May 2026" into ISO dates. */
export function parseDate(raw: string): string | null {
  const text = raw.trim();

  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const slash = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/);
  if (slash) {
    const [, d, m, y] = slash;
    return `${y}-${(m ?? "").padStart(2, "0")}-${(d ?? "").padStart(2, "0")}`;
  }

  const named = text.match(/\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/);
  if (named) {
    const [, d, name, y] = named;
    const index = MONTHS.indexOf((name ?? "").toLowerCase());
    if (index >= 0) return `${y}-${String(index + 1).padStart(2, "0")}-${(d ?? "").padStart(2, "0")}`;
  }

  return null;
}

const HEADER = {
  earning: /^(payments?|earnings?|allowances?|income|pay\s*details?)$/i,
  deduction: /^(deductions?|stoppages|statutory\s*deductions?)$/i,
  ytd: /^(year\s*to\s*date|ytd|totals?|cumulative)$/i,
};

const isGross = (label: string) => /^(total\s*)?gross/i.test(label.trim());
const isNet = (label: string) => /^(net\s*pay|net\s*amount|take\s*home)/i.test(label.trim());

/**
 * Parse text extracted from a payslip PDF into structured facts.
 *
 * Deliberately conservative: anything it cannot classify is dropped and
 * reported as a warning rather than silently guessed. A wrong number is worse
 * than a missing one.
 */
export function parsePayslipText(text: string): ParsedPayslip {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0);

  const warnings: string[] = [];
  const parsed: ParsedLine[] = [];
  let section: Section = "unknown";
  let payDate: string | null = null;
  let periodStart: string | null = null;
  let periodEnd: string | null = null;
  let grossPence: number | null = null;
  let netPence: number | null = null;
  let unknownLabels = 0;

  for (const line of lines) {
    if (HEADER.earning.test(line)) { section = "earning"; continue; }
    if (HEADER.deduction.test(line)) { section = "deduction"; continue; }
    if (HEADER.ytd.test(line)) { section = "ytd"; continue; }

    if (/pay\s*date/i.test(line) && !payDate) payDate = parseDate(line);

    const periodMatch = /(period|week\s+ending|month\s+ending|period\s+ending)/i.exec(line);
    if (periodMatch) {
      const segment = line.slice(periodMatch.index + periodMatch[0].length);
      const dates =
        segment.match(/\b(?:\d{1,2}[/.]\d{1,2}[/.]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]+\s+\d{4})\b/g) ?? [];
      if (dates.length >= 2) {
        periodStart ??= parseDate(dates[0] ?? "");
        periodEnd ??= parseDate(dates[1] ?? "");
      } else if (dates.length === 1) {
        periodEnd ??= parseDate(dates[0] ?? "");
      }
    }

    const amounts = findAmounts(line);
    if (amounts.length === 0) continue;

    const firstAmountIndex = line.search(/\(?-?£?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}/);
    const rawLabel = firstAmountIndex > 0 ? line.slice(0, firstAmountIndex).trim() : "";
    const amount = amounts[0] ?? 0;

    if (section === "ytd") continue;
    if (rawLabel === "") continue;

    if (isGross(rawLabel)) { grossPence ??= Math.abs(amount); continue; }
    if (isNet(rawLabel)) { netPence ??= Math.abs(amount); continue; }

    const canonical = canonicaliseLabel(rawLabel);
    if (canonical === "unknown") {
      unknownLabels += 1;
      continue;
    }

    const kind: "earning" | "deduction" =
      section === "deduction" || (section === "unknown" && isDeductionLabel(canonical))
        ? "deduction"
        : section === "earning"
          ? "earning"
          : isDeductionLabel(canonical)
            ? "deduction"
            : "earning";

    const signed = kind === "deduction" ? -Math.abs(amount) : Math.abs(amount);
    parsed.push({ rawLabel, canonical, kind, amountPence: signed });
  }

  if (grossPence === null) {
    const earnings = parsed.filter((l) => l.kind === "earning").reduce((sum, l) => sum + l.amountPence, 0);
    if (earnings > 0) {
      grossPence = earnings;
      warnings.push("Gross pay was not printed; derived by summing recognised earnings.");
    }
  }
  if (grossPence === null) warnings.push("Gross pay not found.");
  if (netPence === null) warnings.push("Net pay not found.");
  if (unknownLabels > 0) {
    warnings.push(`${unknownLabels} line(s) had an unrecognised label and were skipped.`);
  }

  const score =
    (grossPence !== null ? 0.35 : 0) +
    (netPence !== null ? 0.35 : 0) +
    (parsed.length > 0 ? 0.2 : 0) +
    (payDate !== null || periodEnd !== null ? 0.1 : 0);

  return {
    payDate,
    periodStart,
    periodEnd,
    grossPence,
    netPence,
    lines: parsed,
    warnings,
    confidence: Math.round(score * 100) / 100,
  };
}
