import type { StudentLoanPlan, StudentLoanResult, TaxYearConfig } from "./types.js";

export interface StudentLoanInput {
  readonly grossAnnual: number;
  readonly plan?: StudentLoanPlan;
  readonly config: TaxYearConfig;
}

/** Plan 1/2/4/5 and postgraduate loan repayments (income-contingent, annualised). */
export function calculateStudentLoan(input: StudentLoanInput): StudentLoanResult {
  const { grossAnnual, plan = "none", config } = input;
  if (plan === "none") return { total: 0, threshold: null, rate: null };

  const rule = config.studentLoan[plan];
  if (!rule) return { total: 0, threshold: null, rate: null };

  const total = Math.max(0, grossAnnual - rule.threshold) * rule.rate;
  return { total, threshold: rule.threshold, rate: rule.rate };
}
