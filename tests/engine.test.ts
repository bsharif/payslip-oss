import { describe, expect, it } from "vitest";
import {
  calculateIncomeTax,
  calculateNationalInsurance,
  calculatePensionContribution,
  calculateStudentLoan,
  calculateTakeHome,
  taxYear2025_26 as cfg,
  configForTaxYear,
  taxYearIdFor,
} from "../src/engine/index";

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 2);

describe("income tax (England/Wales)", () => {
  it("charges nothing at the personal allowance", () => {
    close(calculateIncomeTax({ grossAnnual: 12_570, config: cfg }).totalTax, 0);
  });

  it("charges basic rate only", () => {
    close(calculateIncomeTax({ grossAnnual: 30_000, config: cfg }).totalTax, 3_486);
  });

  it("crosses into higher rate", () => {
    // 47,430 taxable - 12,570 = 34,730? no: 37,700 @20 + 9,730 @40
    close(calculateIncomeTax({ grossAnnual: 60_000, config: cfg }).totalTax, 11_432);
  });

  it("taper removes the allowance entirely above 125,140", () => {
    const r = calculateIncomeTax({ grossAnnual: 150_000, config: cfg });
    expect(r.allowance).toBe(0);
    close(r.totalTax, 54_331.5);
  });

  it("the taper produces an effective 60% marginal rate", () => {
    const at100k = calculateIncomeTax({ grossAnnual: 100_000, config: cfg }).totalTax;
    const at110k = calculateIncomeTax({ grossAnnual: 110_000, config: cfg }).totalTax;
    close(at110k - at100k, 6_000);
  });

  it("reduces taxable pay for a net-pay pension", () => {
    const withPension = calculateIncomeTax({ grossAnnual: 60_000, pensionContribution: 5_000, config: cfg });
    const without = calculateIncomeTax({ grossAnnual: 55_000, config: cfg });
    close(withPension.totalTax, without.totalTax);
  });
});

describe("income tax (Scotland)", () => {
  it("uses the starter band", () => {
    // 17,430 taxable: 14,876 @19% + 2,554 @20%
    close(calculateIncomeTax({ grossAnnual: 30_000, region: "scotland", config: cfg }).totalTax, 3_337.24);
  });

  it("diverges from England/Wales at the same salary", () => {
    const scot = calculateIncomeTax({ grossAnnual: 60_000, region: "scotland", config: cfg }).totalTax;
    const ewe = calculateIncomeTax({ grossAnnual: 60_000, config: cfg }).totalTax;
    expect(scot).not.toBeCloseTo(ewe, 2);
  });
});

describe("national insurance", () => {
  it("charges nothing below the primary threshold", () => {
    expect(calculateNationalInsurance({ grossAnnual: 12_000, config: cfg }).total).toBe(0);
  });

  it("charges the main rate between threshold and UEL", () => {
    close(calculateNationalInsurance({ grossAnnual: 30_000, config: cfg }).total, 1_394.4);
  });

  it("splits across the upper earnings limit", () => {
    close(calculateNationalInsurance({ grossAnnual: 60_000, config: cfg }).total, 3_210.6);
  });

  it("salary sacrifice reduces NIable pay", () => {
    const a = calculateNationalInsurance({ grossAnnual: 40_000, salarySacrifice: 5_000, config: cfg }).total;
    const b = calculateNationalInsurance({ grossAnnual: 35_000, config: cfg }).total;
    close(a, b);
  });
});

describe("student loan", () => {
  it("returns zero with no plan", () => {
    expect(calculateStudentLoan({ grossAnnual: 60_000, plan: "none", config: cfg }).total).toBe(0);
  });

  it("applies the plan 2 threshold", () => {
    close(calculateStudentLoan({ grossAnnual: 35_000, plan: "plan2", config: cfg }).total, 693.45);
  });

  it("charges nothing below the threshold", () => {
    expect(calculateStudentLoan({ grossAnnual: 20_000, plan: "plan2", config: cfg }).total).toBe(0);
  });
});

describe("pension contributions", () => {
  it("selects the tier by pensionable pay", () => {
    close(calculatePensionContribution({ pensionablePay: 30_000, config: cfg }).rate, 0.052);
    close(calculatePensionContribution({ pensionablePay: 55_000, config: cfg }).rate, 0.098);
    close(calculatePensionContribution({ pensionablePay: 200_000, config: cfg }).rate, 0.165);
  });

  it("treats the open top tier correctly", () => {
    const r = calculatePensionContribution({ pensionablePay: 500_000, config: cfg });
    expect(r.tierIndex).toBe((cfg.pensionTiers.nhs ?? []).length - 1);
  });
});

describe("take-home composition", () => {
  it("applies pension before tax but not before NI", () => {
    const r = calculateTakeHome({ grossAnnual: 50_000, config: cfg });
    close(r.pension, 4_150);
    close(r.incomeTax.totalTax, 6_656);
    close(r.nationalInsurance.total, 2_994.4);
    close(r.net, 36_199.6);
  });

  it("nets to zero when gross is zero", () => {
    const r = calculateTakeHome({ grossAnnual: 0, config: cfg });
    expect(r.net).toBe(0);
  });
});

describe("unverified tax years", () => {
  it("refuses to compute a year with no verified rule set", () => {
    expect(() => configForTaxYear("2026-27")).toThrow(/No tax configuration for 2026-27/);
  });

  it("never returns last year's figures under this year's label", () => {
    // Regression guard: a spread-copy placeholder would pass this silently.
    let result: unknown = null;
    try {
      result = calculateTakeHome({ grossAnnual: 52_000, config: configForTaxYear("2026-27") });
    } catch {
      result = "threw";
    }
    expect(result).toBe("threw");
  });
});

describe("tax year boundaries", () => {
  it("switches on 6 April", () => {
    expect(taxYearIdFor(new Date("2026-04-05T12:00:00Z"))).toBe("2025-26");
    expect(taxYearIdFor(new Date("2026-04-06T12:00:00Z"))).toBe("2026-27");
  });
});
