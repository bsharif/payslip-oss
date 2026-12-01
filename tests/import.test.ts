import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../src/data/db";
import { createNodeDb } from "../src/data/nodeDb";
import { initDb, listPayslips } from "../src/data/repository";
import { SCHEMA_SQL } from "../src/data/schema";
import { saveParsedPayslip, taxYearFor, toPayslipInput } from "../src/import/persist";
import { parsePayslipText } from "../src/parse/payslip";

const FIXTURE = `
Pay Date 28/05/2026    Period 01/05/2026 - 31/05/2026
Payments
Basic Pay           4,000.00   48,000.00
Unsocial Hours        250.00    3,000.00
Total Gross Pay     4,350.00   52,200.00
Deductions
NHS Pension           426.30    5,115.60
PAYE Tax              682.14    8,185.68
National Insurance    305.06    3,660.72
Net Pay             2,714.16   32,569.92
`;

let db: Db;
beforeEach(() => {
  db = createNodeDb();
  initDb(db, SCHEMA_SQL);
});

describe("tax year resolution", () => {
  it("switches on 6 April", () => {
    expect(taxYearFor("2026-04-05")).toBe("2025-26");
    expect(taxYearFor("2026-04-06")).toBe("2026-27");
    expect(taxYearFor("2027-01-15")).toBe("2026-27");
  });
});

describe("importing a parsed payslip", () => {
  it("maps parsed facts onto the stored shape", () => {
    const parsed = parsePayslipText(FIXTURE);
    const input = toPayslipInput(parsed);

    expect(input.grossPence).toBe(435_000);
    expect(input.netPence).toBe(271_416);
    expect(input.taxYear).toBe("2026-27");
    expect(input.payDate).toBe("2026-05-28");
    // totals are consumed, not stored as lines: 3 earnings + 3 deductions minus
    // the two total rows = 5 classified lines
    expect(input.lines).toHaveLength(5);

    const basic = input.lines?.find((l) => l.rawLabel === "Basic Pay");
    expect(basic?.kind).toBe("earning");
    expect(basic?.pensionable).toBe(true);
    expect(basic?.amountPence).toBe(400_000);

    const pension = input.lines?.find((l) => l.rawLabel === "NHS Pension");
    expect(pension?.kind).toBe("deduction");
    // stored as a positive magnitude; direction is carried by `kind`
    expect(pension?.amountPence).toBe(42_630);
  });

  it("round-trips through SQLite", () => {
    const saved = saveParsedPayslip(db, parsePayslipText(FIXTURE));
    expect(saved.grossPence).toBe(435_000);

    const [stored] = listPayslips(db, "2026-27");
    expect(stored?.id).toBe(saved.id);
    expect(stored?.lines).toHaveLength(5);
    expect(stored?.source).toBe("pdf");
  });

  it("refuses to save a payslip with no gross pay", () => {
    const parsed = parsePayslipText("Something unrelated\n123.45");
    expect(() => toPayslipInput(parsed)).toThrow(/no gross pay/i);
  });
});
