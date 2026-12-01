import { describe, expect, it } from "vitest";
import { findAmounts, parseAmount } from "../src/parse/amount.js";
import { canonicaliseLabel, isDeductionLabel } from "../src/parse/labels.js";
import { parseDate, parsePayslipText } from "../src/parse/payslip.js";

describe("amounts", () => {
  it("parses the shapes found on payslips", () => {
    expect(parseAmount("1,234.56")).toBe(123_456);
    expect(parseAmount("£1,234.56")).toBe(123_456);
    expect(parseAmount("1234.56-")).toBe(-123_456);
    expect(parseAmount("-1,234.56")).toBe(-123_456);
    expect(parseAmount("(1,234.56)")).toBe(-123_456);
    expect(parseAmount("0.01")).toBe(1);
  });

  it("rejects non-money", () => {
    expect(parseAmount("PENSION")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("12.345")).toBeNull();
  });

  it("finds multiple amounts in order", () => {
    expect(findAmounts("BASIC 4,000.00 48,000.00 1,200.00")).toEqual([400_000, 4_800_000, 120_000]);
  });
});

describe("dates", () => {
  it("parses the common formats", () => {
    expect(parseDate("28/05/2026")).toBe("2026-05-28");
    expect(parseDate("28-05-2026")).toBe("2026-05-28");
    expect(parseDate("2026-05-28")).toBe("2026-05-28");
    expect(parseDate("28 May 2026")).toBe("2026-05-28");
  });

  it("returns null for rubbish", () => {
    expect(parseDate("not a date")).toBeNull();
  });
});

describe("labels", () => {
  it("collapses the many spellings of the same concept", () => {
    expect(canonicaliseLabel("NHS PENSION")).toBe("pension");
    expect(canonicaliseLabel("Pension Cont (Employee)")).toBe("pension");
    expect(canonicaliseLabel("EE Pension")).toBe("pension");

    expect(canonicaliseLabel("PAYE TAX")).toBe("income_tax");
    expect(canonicaliseLabel("Income Tax")).toBe("income_tax");

    expect(canonicaliseLabel("N.I.")).toBe("national_insurance");
    expect(canonicaliseLabel("Student Loan Plan 2")).toBe("student_loan");
  });

  it("does not confuse recruitment premia with basic pay", () => {
    expect(canonicaliseLabel("Recruitment & Retention Premium")).toBe("recruitment_retention");
    expect(canonicaliseLabel("Unsocial Hours")).toBe("enhancement");
    expect(canonicaliseLabel("Basic Pay")).toBe("basic_pay");
  });

  it("classifies deductions", () => {
    expect(isDeductionLabel("pension")).toBe(true);
    expect(isDeductionLabel("basic_pay")).toBe(false);
  });
});

const FIXTURE = `
NHS Trust Payroll
Pay Date 28/05/2026    Period 01/05/2026 - 31/05/2026

Payments
Basic Pay                        4,000.00    48,000.00
Unsocial Hours                     250.00     3,000.00
Recruitment & Retention            100.00     1,200.00
Total Gross Pay                  4,350.00    52,200.00

Deductions
NHS Pension                        426.30     5,115.60
PAYE Tax                           682.14     8,185.68
National Insurance                 305.06     3,660.72
Student Loan Plan 2                222.34     2,668.08

Net Pay                          2,714.16    32,569.92

Year to date
Taxable Pay                     52,200.00
`;

describe("payslip parsing", () => {
  const result = parsePayslipText(FIXTURE);

  it("recovers the header facts", () => {
    expect(result.payDate).toBe("2026-05-28");
    expect(result.periodStart).toBe("2026-05-01");
    expect(result.periodEnd).toBe("2026-05-31");
  });

  it("recovers gross and net in pence", () => {
    expect(result.grossPence).toBe(435_000);
    expect(result.netPence).toBe(271_416);
  });

  it("classifies earnings and deductions", () => {
    const byLabel = Object.fromEntries(result.lines.map((l) => [l.canonical, l]));
    expect(byLabel.basic_pay?.amountPence).toBe(400_000);
    expect(byLabel.enhancement?.amountPence).toBe(25_000);
    expect(byLabel.recruitment_retention?.amountPence).toBe(10_000);

    expect(byLabel.pension?.kind).toBe("deduction");
    expect(byLabel.pension?.amountPence).toBe(-42_630);
    expect(byLabel.student_loan?.amountPence).toBe(-22_234);
  });

  it("ignores the year-to-date block", () => {
    expect(result.lines.some((l) => l.canonical === "income_tax" && l.amountPence > 0)).toBe(false);
    expect(result.lines).toHaveLength(7);
  });

  it("is confident on a well-formed payslip", () => {
    expect(result.confidence).toBe(1);
    expect(result.warnings).toHaveLength(0);
  });
});

describe("degraded input", () => {
  it("warns instead of inventing a gross", () => {
    const r = parsePayslipText("Something unrelated\n123.45");
    expect(r.grossPence).toBeNull();
    expect(r.warnings.join(" ")).toContain("Gross pay not found");
    expect(r.confidence).toBe(0);
  });

  it("reports skipped unrecognised lines", () => {
    const r = parsePayslipText("Payments\nBasic Pay 2,000.00\nMystery Widget 50.00");
    expect(r.warnings.join(" ")).toContain("unrecognised label");
  });

  it("derives gross from earnings when no total is printed", () => {
    const r = parsePayslipText("Payments\nBasic Pay 2,000.00\nUnsocial Hours 100.00");
    expect(r.grossPence).toBe(210_000);
    expect(r.warnings.join(" ")).toContain("derived by summing");
  });
});
