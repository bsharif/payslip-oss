import type { Db } from "./db.js";

export type PayslipSource = "pdf" | "manual" | "import";
export type LineKind = "earning" | "deduction" | "employer";

export interface Employer {
  id: string;
  name: string;
  trustCode: string | null;
  createdAt: string;
}

export interface PayslipLine {
  id: string;
  payslipId: string;
  kind: LineKind;
  rawLabel: string;
  canonicalLabel: string | null;
  amountPence: number;
  taxable: boolean;
  pensionable: boolean;
  sortOrder: number;
}

export interface Payslip {
  id: string;
  employerId: string | null;
  payDate: string;
  taxYear: string;
  grossPence: number;
  netPence: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  source: PayslipSource;
  importedAt: string;
  lines: PayslipLine[];
}

export interface PayslipLineInput {
  kind: LineKind;
  rawLabel: string;
  canonicalLabel?: string | null;
  amountPence: number;
  taxable?: boolean;
  pensionable?: boolean;
  sortOrder?: number;
}

export interface PayslipInput {
  employerId?: string | null;
  payDate: string;
  taxYear: string;
  grossPence: number;
  netPence?: number | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  source: PayslipSource;
  lines?: PayslipLineInput[];
}

export interface Expense {
  id: string;
  taxYear: string;
  category: string;
  description: string | null;
  amountPence: number;
  deductible: boolean;
  incurredOn: string;
}

const nowIso = () => new Date().toISOString();

let counter = 0;
/** Portable id: no crypto.randomUUID dependency (absent in some RN runtimes). */
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function poundsToPence(pounds: number): number {
  return Math.round(pounds * 100);
}

export function penceToPounds(pence: number): number {
  return pence / 100;
}

export function initDb(db: Db, schemaSql: string): void {
  db.exec(schemaSql);
  db.run("INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('schema_version', '1')");
}

export function createEmployer(db: Db, name: string, trustCode: string | null = null): Employer {
  const employer: Employer = { id: newId("emp"), name, trustCode, createdAt: nowIso() };
  db.run("INSERT INTO employer (id, name, trust_code, created_at) VALUES (?, ?, ?, ?)", [
    employer.id,
    employer.name,
    employer.trustCode,
    employer.createdAt,
  ]);
  return employer;
}

export function listEmployers(db: Db): Employer[] {
  return db
    .all<{ id: string; name: string; trust_code: string | null; created_at: string }>(
      "SELECT id, name, trust_code, created_at FROM employer ORDER BY name",
    )
    .map((r) => ({ id: r.id, name: r.name, trustCode: r.trust_code, createdAt: r.created_at }));
}

export function createPayslip(db: Db, input: PayslipInput): Payslip {
  const id = newId("slip");
  const importedAt = nowIso();

  db.exec("BEGIN");
  try {
    db.run(
      `INSERT INTO payslip
         (id, employer_id, pay_date, tax_year, gross_pence, net_pence,
          period_start, period_end, source, imported_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.employerId ?? null,
        input.payDate,
        input.taxYear,
        input.grossPence,
        input.netPence ?? null,
        input.periodStart ?? null,
        input.periodEnd ?? null,
        input.source,
        importedAt,
      ],
    );

    const lines: PayslipLine[] = [];
    (input.lines ?? []).forEach((line, index) => {
      const lineId = newId("line");
      db.run(
        `INSERT INTO payslip_line
           (id, payslip_id, kind, raw_label, canonical_label, amount_pence,
            taxable, pensionable, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          lineId,
          id,
          line.kind,
          line.rawLabel,
          line.canonicalLabel ?? null,
          line.amountPence,
          line.taxable === false ? 0 : 1,
          line.pensionable === true ? 1 : 0,
          line.sortOrder ?? index,
        ],
      );
      lines.push({
        id: lineId,
        payslipId: id,
        kind: line.kind,
        rawLabel: line.rawLabel,
        canonicalLabel: line.canonicalLabel ?? null,
        amountPence: line.amountPence,
        taxable: line.taxable !== false,
        pensionable: line.pensionable === true,
        sortOrder: line.sortOrder ?? index,
      });
    });

    db.exec("COMMIT");
    return {
      id,
      employerId: input.employerId ?? null,
      payDate: input.payDate,
      taxYear: input.taxYear,
      grossPence: input.grossPence,
      netPence: input.netPence ?? null,
      periodStart: input.periodStart ?? null,
      periodEnd: input.periodEnd ?? null,
      source: input.source,
      importedAt,
      lines,
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

interface PayslipRow {
  id: string;
  employer_id: string | null;
  pay_date: string;
  tax_year: string;
  gross_pence: number;
  net_pence: number | null;
  period_start: string | null;
  period_end: string | null;
  source: PayslipSource;
  imported_at: string;
}

interface LineRow {
  id: string;
  payslip_id: string;
  kind: LineKind;
  raw_label: string;
  canonical_label: string | null;
  amount_pence: number;
  taxable: number;
  pensionable: number;
  sort_order: number;
}

const toPayslipLine = (r: LineRow): PayslipLine => ({
  id: r.id,
  payslipId: r.payslip_id,
  kind: r.kind,
  rawLabel: r.raw_label,
  canonicalLabel: r.canonical_label,
  amountPence: r.amount_pence,
  taxable: r.taxable === 1,
  pensionable: r.pensionable === 1,
  sortOrder: r.sort_order,
});

export function listPayslips(db: Db, taxYear?: string): Payslip[] {
  const rows = taxYear
    ? db.all<PayslipRow>(
        "SELECT * FROM payslip WHERE tax_year = ? ORDER BY pay_date DESC",
        [taxYear],
      )
    : db.all<PayslipRow>("SELECT * FROM payslip ORDER BY pay_date DESC");

  return rows.map((r) => ({
    id: r.id,
    employerId: r.employer_id,
    payDate: r.pay_date,
    taxYear: r.tax_year,
    grossPence: r.gross_pence,
    netPence: r.net_pence,
    periodStart: r.period_start,
    periodEnd: r.period_end,
    source: r.source,
    importedAt: r.imported_at,
    lines: db
      .all<LineRow>("SELECT * FROM payslip_line WHERE payslip_id = ? ORDER BY sort_order", [r.id])
      .map(toPayslipLine),
  }));
}

/** Remember that a printed label maps to a canonical key. */
export function upsertLabelMapping(db: Db, rawLabel: string, canonicalLabel: string, confidence = 1): void {
  db.run(
    `INSERT INTO label_mapping (raw_label, canonical_label, confidence, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(raw_label) DO UPDATE SET
       canonical_label = excluded.canonical_label,
       confidence      = excluded.confidence,
       updated_at      = excluded.updated_at`,
    [rawLabel.trim().toLowerCase(), canonicalLabel, Math.min(1, Math.max(0, confidence)), nowIso()],
  );
}

export function resolveLabel(db: Db, rawLabel: string): string | null {
  const row = db.get<{ canonical_label: string }>(
    "SELECT canonical_label FROM label_mapping WHERE raw_label = ?",
    [rawLabel.trim().toLowerCase()],
  );
  return row?.canonical_label ?? null;
}

export function createExpense(db: Db, input: Omit<Expense, "id">): Expense {
  const expense: Expense = { id: newId("exp"), ...input };
  db.run(
    `INSERT INTO expense (id, tax_year, category, description, amount_pence, deductible, incurred_on)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      expense.id,
      expense.taxYear,
      expense.category,
      expense.description,
      expense.amountPence,
      expense.deductible ? 1 : 0,
      expense.incurredOn,
    ],
  );
  return expense;
}

export function listExpenses(db: Db, taxYear: string): Expense[] {
  return db
    .all<{
      id: string;
      tax_year: string;
      category: string;
      description: string | null;
      amount_pence: number;
      deductible: number;
      incurred_on: string;
    }>("SELECT * FROM expense WHERE tax_year = ? ORDER BY incurred_on", [taxYear])
    .map((r) => ({
      id: r.id,
      taxYear: r.tax_year,
      category: r.category,
      description: r.description,
      amountPence: r.amount_pence,
      deductible: r.deductible === 1,
      incurredOn: r.incurred_on,
    }));
}

export function sumDeductiblePence(db: Db, taxYear: string): number {
  const row = db.get<{ total: number | null }>(
    "SELECT SUM(amount_pence) AS total FROM expense WHERE tax_year = ? AND deductible = 1",
    [taxYear],
  );
  return row?.total ?? 0;
}
