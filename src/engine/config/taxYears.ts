import type { TaxYearConfig } from "../types";

/**
 * Verified UK figures.
 *
 * Every value below is taken from a primary publication, not from any third-party
 * app. Sources are recorded per block. Figures reproduced under the Open
 * Government Licence v3.0.
 *
 * Bands are expressed against TAXABLE income (after the personal allowance),
 * which is how the statutory computation works. Do not convert them to
 * allowance-inclusive thresholds: doing so double-counts the tapered allowance
 * at the top band.
 */

// ---------------------------------------------------------------------------
// 2025-26
// Sources:
//   gov.uk/income-tax-rates/previous-tax-years
//   gov.uk/scottish-income-tax/2025-to-2026-tax-year
//   gov.uk/national-insurance-rates-letters
//   gov.uk/guidance/rates-and-thresholds-for-employers-2025-to-2026
//   nhsbsa.nhs.uk/member-hub/cost-being-scheme (previous rates, from 1 Apr 2025)
// ---------------------------------------------------------------------------

const englandWales2025: TaxYearConfig["incomeTax"]["bands"]["england_wales"] = [
  { label: "Basic rate", from: 0, to: 37_700, rate: 0.2 },
  { label: "Higher rate", from: 37_700, to: 112_570, rate: 0.4 },
  { label: "Additional rate", from: 112_570, rate: 0.45 },
];

/** Scottish bands are published gross; these are gross minus the £12,570 allowance. */
const scotland2025: TaxYearConfig["incomeTax"]["bands"]["scotland"] = [
  { label: "Starter rate", from: 0, to: 2_827, rate: 0.19 },
  { label: "Scottish basic rate", from: 2_827, to: 14_921, rate: 0.2 },
  { label: "Intermediate rate", from: 14_921, to: 31_092, rate: 0.21 },
  { label: "Higher rate", from: 31_092, to: 62_430, rate: 0.42 },
  { label: "Advanced rate", from: 62_430, to: 112_570, rate: 0.45 },
  { label: "Top rate", from: 112_570, rate: 0.48 },
];

export const taxYear2025_26: TaxYearConfig = {
  id: "2025-26",
  incomeTax: {
    personalAllowance: 12_570,
    personalAllowanceTaperStart: 100_000,
    bands: { england_wales: englandWales2025, scotland: scotland2025 },
  },
  nationalInsurance: {
    primaryThreshold: 12_570,
    upperEarningsLimit: 50_270,
    rateBetween: 0.08,
    rateAbove: 0.02,
  },
  studentLoan: {
    plan1: { threshold: 26_065, rate: 0.09 },
    plan2: { threshold: 28_470, rate: 0.09 },
    plan4: { threshold: 32_745, rate: 0.09 },
    plan5: { threshold: 25_000, rate: 0.09 },
    postgrad: { threshold: 21_000, rate: 0.06 },
  },
  pensionTiers: {
    nhs: [
      { upTo: 13_259, rate: 0.052 },
      { upTo: 27_797, rate: 0.065 },
      { upTo: 33_868, rate: 0.083 },
      { upTo: 50_845, rate: 0.098 },
      { upTo: 65_190, rate: 0.107 },
      { upTo: null, rate: 0.125 },
    ],
  },
};

// ---------------------------------------------------------------------------
// 2026-27 (current year: 6 April 2026 - 5 April 2027)
// Sources:
//   gov.uk/income-tax-rates
//   gov.uk/scottish-income-tax
//   gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027
//     (published 30 Jan 2026, last updated 1 Dec 2026)
//   nhsbsa.nhs.uk/member-hub/cost-being-scheme (rates from 1 Apr 2026)
// ---------------------------------------------------------------------------

const englandWales2026: TaxYearConfig["incomeTax"]["bands"]["england_wales"] = [
  { label: "Basic rate", from: 0, to: 37_700, rate: 0.2 },
  { label: "Higher rate", from: 37_700, to: 112_570, rate: 0.4 },
  { label: "Additional rate", from: 112_570, rate: 0.45 },
];

const scotland2026: TaxYearConfig["incomeTax"]["bands"]["scotland"] = [
  { label: "Starter rate", from: 0, to: 3_967, rate: 0.19 },
  { label: "Scottish basic rate", from: 3_967, to: 16_956, rate: 0.2 },
  { label: "Intermediate rate", from: 16_956, to: 31_092, rate: 0.21 },
  { label: "Higher rate", from: 31_092, to: 62_430, rate: 0.42 },
  { label: "Advanced rate", from: 62_430, to: 112_570, rate: 0.45 },
  { label: "Top rate", from: 112_570, rate: 0.48 },
];

export const taxYear2026_27: TaxYearConfig = {
  id: "2026-27",
  incomeTax: {
    personalAllowance: 12_570,
    personalAllowanceTaperStart: 100_000,
    bands: { england_wales: englandWales2026, scotland: scotland2026 },
  },
  nationalInsurance: {
    primaryThreshold: 12_570,
    upperEarningsLimit: 50_270,
    rateBetween: 0.08,
    rateAbove: 0.02,
  },
  studentLoan: {
    plan1: { threshold: 26_900, rate: 0.09 },
    plan2: { threshold: 29_385, rate: 0.09 },
    plan4: { threshold: 33_795, rate: 0.09 },
    plan5: { threshold: 25_000, rate: 0.09 },
    postgrad: { threshold: 21_000, rate: 0.06 },
  },
  pensionTiers: {
    nhs: [
      { upTo: 13_259, rate: 0.052 },
      { upTo: 28_854, rate: 0.065 },
      { upTo: 35_155, rate: 0.083 },
      { upTo: 52_778, rate: 0.098 },
      { upTo: 67_668, rate: 0.107 },
      { upTo: null, rate: 0.125 },
    ],
  },
};

export const CONFIGS: Record<string, TaxYearConfig> = {
  "2025-26": taxYear2025_26,
  "2026-27": taxYear2026_27,
};

/**
 * Pension tiers are reviewed on 1 April, tax years start on 6 April. The tier
 * table therefore changes five days after the tax year begins, so the first five
 * days of a tax year use the previous table. This engine applies a single table
 * per tax year and does not model that five-day window.
 */

/** Current tax year for a date, as an id such as "2025-26" (UK year runs 6 Apr - 5 Apr). */
export function taxYearIdFor(date: Date): string {
  const y = date.getFullYear();
  const startYear = date.getMonth() > 3 || (date.getMonth() === 3 && date.getDate() >= 6) ? y : y - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

export function configForTaxYear(idOrDate: string | Date): TaxYearConfig {
  const id = typeof idOrDate === "string" ? idOrDate : taxYearIdFor(idOrDate);
  const cfg = CONFIGS[id];
  if (!cfg) throw new Error(`No tax configuration for ${id}`);
  return cfg;
}
