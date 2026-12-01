import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../src/data/db.js";
import { createNodeDb } from "../src/data/nodeDb.js";
import {
  createEmployer,
  createExpense,
  createPayslip,
  initDb,
  listEmployers,
  listExpenses,
  listPayslips,
  poundsToPence,
  resolveLabel,
  sumDeductiblePence,
  upsertLabelMapping,
} from "../src/data/repository.js";
import { SCHEMA_SQL } from "../src/data/schema.js";

let db: Db;

beforeEach(() => {
  db = createNodeDb();
  initDb(db, SCHEMA_SQL);
});

describe("employers", () => {
  it("creates and lists", () => {
    createEmployer(db, "Guy's and St Thomas'");
    createEmployer(db, "Newcastle upon Tyne Hospitals");
    expect(listEmployers(db).map((e) => e.name)).toEqual([
      "Guy's and St Thomas'",
      "Newcastle upon Tyne Hospitals",
    ]);
  });
});

describe("payslips", () => {
  it("stores a payslip with line items in pence", () => {
    const employer = createEmployer(db, "NHS Trust");
    const slip = createPayslip(db, {
      employerId: employer.id,
      payDate: "2026-05-28",
      taxYear: "2026-27",
      grossPence: poundsToPence(4_500),
      netPence: poundsToPence(3_100),
      source: "pdf",
      lines: [
        { kind: "earning", rawLabel: "BASIC PAY", amountPence: 400_000, taxable: true, pensionable: true },
        { kind: "deduction", rawLabel: "NHS PENSION", amountPence: 33_200 },
      ],
    });

    expect(slip.grossPence).toBe(450_000);
    expect(slip.lines).toHaveLength(2);

    const [stored] = listPayslips(db, "2026-27");
    expect(stored?.lines[0]?.rawLabel).toBe("BASIC PAY");
    expect(stored?.lines[0]?.pensionable).toBe(true);
    expect(stored?.lines[0]?.sortOrder).toBe(0);
    expect(stored?.lines[1]?.sortOrder).toBe(1);
  });

  it("filters by tax year", () => {
    createPayslip(db, { payDate: "2026-04-28", taxYear: "2026-27", grossPence: 1000, source: "manual" });
    createPayslip(db, { payDate: "2026-03-28", taxYear: "2025-26", grossPence: 2000, source: "manual" });
    expect(listPayslips(db, "2025-26")).toHaveLength(1);
    expect(listPayslips(db)).toHaveLength(2);
  });

  it("rolls back the whole payslip if a line is invalid", () => {
    expect(() =>
      createPayslip(db, {
        payDate: "2026-05-28",
        taxYear: "2026-27",
        grossPence: 1000,
        source: "manual",
        lines: [{ kind: "invalid" as never, rawLabel: "X", amountPence: 1 }],
      }),
    ).toThrow();

    expect(listPayslips(db)).toHaveLength(0);
  });

  it("cascades line deletion with the payslip", () => {
    const slip = createPayslip(db, {
      payDate: "2026-05-28",
      taxYear: "2026-27",
      grossPence: 1000,
      source: "manual",
      lines: [{ kind: "earning", rawLabel: "BASIC", amountPence: 1000 }],
    });
    db.run("DELETE FROM payslip WHERE id = ?", [slip.id]);
    const orphans = db.all("SELECT * FROM payslip_line WHERE payslip_id = ?", [slip.id]);
    expect(orphans).toHaveLength(0);
  });
});

describe("label learning", () => {
  it("remembers a mapping case- and whitespace-insensitively", () => {
    upsertLabelMapping(db, "  Basic Pay ", "basic_pay");
    expect(resolveLabel(db, "BASIC PAY")).toBe("basic_pay");
    expect(resolveLabel(db, "unknown label")).toBeNull();
  });

  it("overwrites the previous mapping", () => {
    upsertLabelMapping(db, "PENSION", "pension");
    upsertLabelMapping(db, "pension", "nhs_pension");
    expect(resolveLabel(db, "Pension")).toBe("nhs_pension");
  });
});

describe("expenses", () => {
  it("sums only deductible expenses for the tax year", () => {
    createExpense(db, {
      taxYear: "2026-27",
      category: "GMC fee",
      description: null,
      amountPence: 49_900,
      deductible: true,
      incurredOn: "2026-06-01",
    });
    createExpense(db, {
      taxYear: "2026-27",
      category: "Commute",
      description: "not deductible",
      amountPence: 12_000,
      deductible: false,
      incurredOn: "2026-06-02",
    });
    createExpense(db, {
      taxYear: "2025-26",
      category: "Exam",
      description: null,
      amountPence: 60_000,
      deductible: true,
      incurredOn: "2026-02-01",
    });

    expect(listExpenses(db, "2026-27")).toHaveLength(2);
    expect(sumDeductiblePence(db, "2026-27")).toBe(49_900);
    expect(sumDeductiblePence(db, "2025-26")).toBe(60_000);
  });
});
