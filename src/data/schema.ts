/**
 * Schema v1.
 *
 * Money is stored in integer pence. Never floats: a payslip total that
 * accumulates 0.0000001p of drift is a support ticket waiting to happen.
 */
export const SCHEMA_VERSION = 1;

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS employer (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  trust_code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payslip (
  id          TEXT PRIMARY KEY,
  employer_id TEXT REFERENCES employer(id) ON DELETE SET NULL,
  pay_date    TEXT NOT NULL,
  tax_year    TEXT NOT NULL,
  gross_pence INTEGER NOT NULL CHECK (gross_pence >= 0),
  net_pence   INTEGER CHECK (net_pence IS NULL OR net_pence >= 0),
  period_start TEXT,
  period_end   TEXT,
  source      TEXT NOT NULL CHECK (source IN ('pdf','manual','import')),
  imported_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS payslip_tax_year_idx ON payslip(tax_year, pay_date);
CREATE INDEX IF NOT EXISTS payslip_employer_idx ON payslip(employer_id);

CREATE TABLE IF NOT EXISTS payslip_line (
  id               TEXT PRIMARY KEY,
  payslip_id       TEXT NOT NULL REFERENCES payslip(id) ON DELETE CASCADE,
  kind             TEXT NOT NULL CHECK (kind IN ('earning','deduction','employer')),
  raw_label        TEXT NOT NULL,
  canonical_label  TEXT,
  amount_pence     INTEGER NOT NULL,
  taxable          INTEGER NOT NULL DEFAULT 1 CHECK (taxable IN (0,1)),
  pensionable      INTEGER NOT NULL DEFAULT 0 CHECK (pensionable IN (0,1)),
  sort_order       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS payslip_line_payslip_idx ON payslip_line(payslip_id);

-- Learned mapping from a printed label to a canonical key. This is what makes
-- import improve over time instead of asking the same question twice.
CREATE TABLE IF NOT EXISTS label_mapping (
  raw_label       TEXT PRIMARY KEY,
  canonical_label TEXT NOT NULL,
  confidence      REAL NOT NULL DEFAULT 1.0 CHECK (confidence >= 0 AND confidence <= 1),
  updated_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expense (
  id           TEXT PRIMARY KEY,
  tax_year     TEXT NOT NULL,
  category     TEXT NOT NULL,
  description  TEXT,
  amount_pence INTEGER NOT NULL CHECK (amount_pence >= 0),
  deductible   INTEGER NOT NULL DEFAULT 0 CHECK (deductible IN (0,1)),
  incurred_on  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS expense_tax_year_idx ON expense(tax_year);
`;
