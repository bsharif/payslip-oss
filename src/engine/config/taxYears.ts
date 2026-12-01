import type { TaxYearConfig } from "../types";

/**
 * Published UK figures.
 *
 * Every value here comes from HMRC / NHS Employers publications, not from any
 * third-party app. Figures marked VERIFY must be checked against the current
 * official tables before release — the engine is config-driven precisely so a
 * tax-year change is a data edit, not a code change.
 */

/**
 * Bands are expressed against TAXABLE income (after the personal allowance),
 * which is how HMRC publishes them. Do not convert them to allowance-inclusive
 * absolute thresholds: doing so double-counts the tapered allowance at the top
 * band.
 */
const englandWales2025: TaxYearConfig["incomeTax"]["bands"]["england_wales"] = [
  { label: "Basic rate", from: 0, to: 37_700, rate: 0.2 },
  { label: "Higher rate", from: 37_700, to: 112_570, rate: 0.4 },
  { label: "Additional rate", from: 112_570, rate: 0.45 },
];

const scotland2025: TaxYearConfig["incomeTax"]["bands"]["scotland"] = [
  { label: "Starter rate", from: 0, to: 14_876, rate: 0.19 },
  { label: "Scottish basic rate", from: 14_876, to: 26_561, rate: 0.2 },
  { label: "Intermediate rate", from: 26_561, to: 43_662, rate: 0.21 },
  { label: "Higher rate", from: 43_662, to: 75_000, rate: 0.42 },
  { label: "Advanced rate", from: 75_000, to: 125_140, rate: 0.45 },
  { label: "Top rate", from: 125_140, rate: 0.48 },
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
    plan1: { threshold: 24_990, rate: 0.09 },
    plan2: { threshold: 27_295, rate: 0.09 },
    plan4: { threshold: 31_395, rate: 0.09 },
    plan5: { threshold: 25_000, rate: 0.09 },
    postgrad: { threshold: 21_000, rate: 0.06 },
  },
  pensionTiers: {
    nhs: [
      { upTo: 32_279, rate: 0.052 },
      { upTo: 40_268, rate: 0.065 },
      { upTo: 50_392, rate: 0.083 },
      { upTo: 60_148, rate: 0.098 },
      { upTo: 71_494, rate: 0.107 },
      { upTo: 83_272, rate: 0.116 },
      { upTo: 97_664, rate: 0.125 },
      { upTo: 114_620, rate: 0.135 },
      { upTo: 137_590, rate: 0.145 },
      { upTo: 164_514, rate: 0.155 },
      { upTo: null, rate: 0.165 },
    ],
  },
};

/**
 * No rule set for 2026-27 yet.
 *
 * There deliberately is no placeholder here. A spread copy of the previous year
 * would return plausible numbers wearing the current year's label, which is the
 * worst possible failure for a tax calculator. `configForTaxYear` throws instead.
 *
 * To add it: verify every band, threshold and tier against HMRC / NHS Employers
 * for the year, add a `TaxYearConfig`, and add tests before registering it.
 */
export const CONFIGS: Record<string, TaxYearConfig> = {
  "2025-26": taxYear2025_26,
};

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
