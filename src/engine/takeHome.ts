import { calculateIncomeTax } from "./incomeTax.js";
import { calculateNationalInsurance } from "./nationalInsurance.js";
import { calculatePensionContribution } from "./pension.js";
import { calculateStudentLoan } from "./studentLoan.js";
import type { TakeHomeInput, TakeHomeResult } from "./types.js";

/**
 * Compose the statutory deductions.
 *
 * Ordering that matters:
 *  - the pension contribution is a net-pay arrangement, so it reduces taxable
 *    pay but NOT NIable pay;
 *  - salary sacrifice reduces both;
 *  - student loan is assessed on gross pay.
 */
export function calculateTakeHome(input: TakeHomeInput): TakeHomeResult {
  const {
    grossAnnual,
    salarySacrifice = 0,
    region = "england_wales",
    studentLoanPlan = "none",
    pensionScheme = "nhs",
    config,
  } = input;

  const pension =
    input.pensionContribution ?? calculatePensionContribution({ pensionablePay: grossAnnual, scheme: pensionScheme, config }).contribution;

  const incomeTax = calculateIncomeTax({
    grossAnnual,
    pensionContribution: pension,
    salarySacrifice,
    region,
    config,
  });

  const nationalInsurance = calculateNationalInsurance({ grossAnnual, salarySacrifice, config });
  const studentLoan = calculateStudentLoan({ grossAnnual, plan: studentLoanPlan, config });

  const net = grossAnnual - pension - incomeTax.totalTax - nationalInsurance.total - studentLoan.total;

  return {
    gross: grossAnnual,
    pension,
    salarySacrifice,
    incomeTax,
    nationalInsurance,
    studentLoan,
    net,
    monthlyNet: net / 12,
  };
}
