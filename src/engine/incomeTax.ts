import type { IncomeTaxResult, Region, TaxBandResult, TaxYearConfig } from "./types.js";

export interface IncomeTaxInput {
  /** Gross annual pay before deductions. */
  readonly grossAnnual: number;
  /** Net-pay pension contribution: reduces taxable pay. */
  readonly pensionContribution?: number;
  /** Salary sacrifice: reduces taxable pay. */
  readonly salarySacrifice?: number;
  readonly region?: Region;
  readonly config: TaxYearConfig;
}

/**
 * Statutory income tax for a UK tax year.
 *
 * Bands are applied to taxable income after the personal allowance, which
 * tapers by £1 for every £2 above the taper start.
 */
export function calculateIncomeTax(input: IncomeTaxInput): IncomeTaxResult {
  const {
    grossAnnual,
    pensionContribution = 0,
    salarySacrifice = 0,
    region = "england_wales",
    config,
  } = input;

  const taxableIncome = Math.max(0, grossAnnual - pensionContribution - salarySacrifice);
  const { personalAllowance, personalAllowanceTaperStart } = config.incomeTax;

  let allowance = personalAllowance;
  if (taxableIncome > personalAllowanceTaperStart) {
    const excess = taxableIncome - personalAllowanceTaperStart;
    allowance = Math.max(0, personalAllowance - Math.floor(excess / 2));
  }

  const bandsForRegion = config.incomeTax.bands[region] ?? config.incomeTax.bands.england_wales;
  let remaining = Math.max(0, taxableIncome - allowance);
  let totalTax = 0;
  const bands: TaxBandResult[] = [];

  for (const band of bandsForRegion) {
    if (remaining <= 0) break;
    const upper = band.to ?? Number.POSITIVE_INFINITY;
    const width = upper - band.from;
    if (width <= 0) continue;

    const slice = Math.min(remaining, width);
    const tax = slice * band.rate;

    totalTax += tax;
    remaining -= slice;
    bands.push({ label: band.label, taxable: slice, tax, rate: band.rate });
  }

  return {
    totalTax,
    effectiveRate: taxableIncome > 0 ? (totalTax / taxableIncome) * 100 : 0,
    allowance,
    taxableIncome,
    bands,
  };
}
