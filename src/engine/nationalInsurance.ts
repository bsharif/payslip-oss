import type { NationalInsuranceResult, TaxYearConfig } from "./types.js";

export interface NationalInsuranceInput {
  readonly grossAnnual: number;
  /** Salary sacrifice reduces NIable pay; net-pay pension does not. */
  readonly salarySacrifice?: number;
  readonly config: TaxYearConfig;
}

/** Class 1 employee (primary) contributions, annualised. */
export function calculateNationalInsurance(input: NationalInsuranceInput): NationalInsuranceResult {
  const { grossAnnual, salarySacrifice = 0, config } = input;
  const niable = Math.max(0, grossAnnual - salarySacrifice);
  const { primaryThreshold, upperEarningsLimit, rateBetween, rateAbove } = config.nationalInsurance;

  if (niable <= primaryThreshold) return { total: 0, between: 0, above: 0 };

  const between = Math.max(0, Math.min(niable, upperEarningsLimit) - primaryThreshold) * rateBetween;
  const above = Math.max(0, niable - upperEarningsLimit) * rateAbove;

  return { total: between + above, between, above };
}
