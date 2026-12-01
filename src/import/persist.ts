import type { Db } from "../data/db";
import { createPayslip, type Payslip, type PayslipInput } from "../data/repository";
import type { ParsedPayslip } from "../parse/payslip";

/** UK tax year containing an ISO date (year runs 6 April - 5 April). */
export function taxYearFor(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const y = d.getUTCFullYear();
  const startYear = d.getUTCMonth() > 3 || (d.getUTCMonth() === 3 && d.getUTCDate() >= 6) ? y : y - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/**
 * Map a parsed payslip onto the stored shape.
 * Throws rather than storing a payslip with no gross pay.
 */
export function toPayslipInput(parsed: ParsedPayslip): PayslipInput {
  if (parsed.grossPence === null) {
    throw new Error("Cannot save a payslip with no gross pay.");
  }

  const payDate = parsed.payDate ?? new Date().toISOString().slice(0, 10);

  return {
    payDate,
    taxYear: taxYearFor(parsed.periodEnd ?? payDate),
    grossPence: parsed.grossPence,
    netPence: parsed.netPence,
    periodStart: parsed.periodStart,
    periodEnd: parsed.periodEnd,
    source: "pdf",
    lines: parsed.lines.map((line, index) => ({
      kind: line.kind,
      rawLabel: line.rawLabel,
      canonicalLabel: line.canonical,
      amountPence: Math.abs(line.amountPence),
      taxable: line.kind === "earning",
      pensionable: line.canonical === "basic_pay",
      sortOrder: index,
    })),
  };
}

export function saveParsedPayslip(db: Db, parsed: ParsedPayslip): Payslip {
  return createPayslip(db, toPayslipInput(parsed));
}
