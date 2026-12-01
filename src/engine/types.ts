/** Core domain types. Rates are fractions (0.2 = 20%), money in whole pence-free pounds. */

export type Region = "england_wales" | "scotland";

export type StudentLoanPlan =
  | "none"
  | "plan1"
  | "plan2"
  | "plan4"
  | "plan5"
  | "postgrad";

/** A marginal band expressed as absolute annual thresholds (allowance-inclusive). */
export interface TaxBand {
  readonly label: string;
  /** Lower threshold, gross annual pay. */
  readonly from: number;
  /** Upper threshold; omit for the top band. */
  readonly to?: number;
  /** Marginal rate, e.g. 0.2 */
  readonly rate: number;
}

export interface IncomeTaxConfig {
  readonly personalAllowance: number;
  /** Income at which the allowance starts reducing (£1 per £2). */
  readonly personalAllowanceTaperStart: number;
  readonly bands: Record<Region, readonly TaxBand[]>;
}

export interface NationalInsuranceConfig {
  readonly primaryThreshold: number;
  readonly upperEarningsLimit: number;
  readonly rateBetween: number;
  readonly rateAbove: number;
}

export interface StudentLoanRule {
  readonly threshold: number;
  readonly rate: number;
}

/** One NHS pension contribution tier. `upTo: null` marks the top band. */
export interface PensionTier {
  readonly upTo: number | null;
  readonly rate: number;
}

export interface TaxYearConfig {
  /** e.g. "2025-26" */
  readonly id: string;
  readonly incomeTax: IncomeTaxConfig;
  readonly nationalInsurance: NationalInsuranceConfig;
  readonly studentLoan: Record<Exclude<StudentLoanPlan, "none">, StudentLoanRule>;
  /** Contribution tiers keyed by pension scheme. */
  readonly pensionTiers: Record<string, readonly PensionTier[]>;
}

export interface TaxBandResult {
  readonly label: string;
  readonly taxable: number;
  readonly tax: number;
  readonly rate: number;
}

export interface IncomeTaxResult {
  readonly totalTax: number;
  /** Tax as a percentage of taxable pay. */
  readonly effectiveRate: number;
  readonly allowance: number;
  readonly taxableIncome: number;
  readonly bands: readonly TaxBandResult[];
}

export interface NationalInsuranceResult {
  readonly total: number;
  readonly between: number;
  readonly above: number;
}

export interface StudentLoanResult {
  readonly total: number;
  readonly threshold: number | null;
  readonly rate: number | null;
}

export interface TakeHomeInput {
  readonly grossAnnual: number;
  /** Employee pension contribution (net-pay: reduces taxable pay). */
  readonly pensionContribution?: number;
  /** Salary sacrifice (reduces taxable pay and NIable pay). */
  readonly salarySacrifice?: number;
  readonly region?: Region;
  readonly studentLoanPlan?: StudentLoanPlan;
  readonly pensionScheme?: string;
  readonly config: TaxYearConfig;
}

export interface TakeHomeResult {
  readonly gross: number;
  readonly pension: number;
  readonly salarySacrifice: number;
  readonly incomeTax: IncomeTaxResult;
  readonly nationalInsurance: NationalInsuranceResult;
  readonly studentLoan: StudentLoanResult;
  readonly net: number;
  readonly monthlyNet: number;
}
