import { describe, expect, it } from "vitest";
import {
  calculateIncomeTax,
  calculateNationalInsurance,
  calculatePensionContribution,
  calculateStudentLoan,
  calculateTakeHome,
  configForTaxYear,
  taxYear2025_26,
  taxYear2026_27,
  taxYearIdFor,
} from "../src/engine/index";

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 2);

describe.each([
  ["2025-26", taxYear2025_26],
  ["2026-27", taxYear2026_27],
])("income tax (England/Wales), %s", (_id, cfg) => {
  it("charges nothing at the personal allowance", () => {
    close(calculateIncomeTax({ grossAnnual: 12_570, config: cfg }).totalTax, 0);
  });

  it("charges basic rate only", () => {
    close(calculateIncomeTax({ grossAnnual: 30_000, config: cfg }).totalTax, 3_486);
  });

  it("crosses into higher rate", () => {
    close(calculateIncomeTax({ grossAnnual: 60_000, config: cfg }).totalTax, 11_432);
  });

  it("tapers the allowance away by 125,140", () => {
    const r = calculateIncomeTax({ grossAnnual: 150_000, config: cfg });
    expect(r.allowance).toBe(0);
    close(r.totalTax, 54_331.5);
  });

  it("produces a 60% marginal rate in the taper zone", () => {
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

describe("income tax (Scotland) 2025-26", () => {
  it("uses the published starter and basic thresholds", () => {
    // 17,430 taxable: 2,827 @19% + 12,094 @20% + 2,509 @21%
    close(calculateIncomeTax({ grossAnnual: 30_000, region: "scotland", config: taxYear2025_26 }).totalTax, 3_482.82);
  });

  it("diverges from England/Wales at the same salary", () => {
    const scot = calculateIncomeTax({ grossAnnual: 60_000, region: "scotland", config: taxYear2025_26 }).totalTax;
    const ewe = calculateIncomeTax({ grossAnnual: 60_000, config: taxYear2025_26 }).totalTax;
    expect(scot).not.toBeCloseTo(ewe, 2);
  });
});

describe("income tax (Scotland) 2026-27", () => {
  it("uses the widened starter band", () => {
    // 17,430 taxable: 3,967 @19% + 12,989 @20% + 474 @21%
    close(calculateIncomeTax({ grossAnnual: 30_000, region: "scotland", config: taxYear2026_27 }).totalTax, 3_451.07);
  });

  it("is cheaper than 2025-26 at the same salary because of the wider bands", () => {
    const y25 = calculateIncomeTax({ grossAnnual: 30_000, region: "scotland", config: taxYear2025_26 }).totalTax;
    const y26 = calculateIncomeTax({ grossAnnual: 30_000, region: "scotland", config: taxYear2026_27 }).totalTax;
    expect(y26).toBeLessThan(y25);
  });
});

describe("national insurance", () => {
  it("charges nothing below the primary threshold", () => {
    expect(calculateNationalInsurance({ grossAnnual: 12_000, config: taxYear2026_27 }).total).toBe(0);
  });

  it("charges the main rate between threshold and UEL", () => {
    close(calculateNationalInsurance({ grossAnnual: 30_000, config: taxYear2026_27 }).total, 1_394.4);
  });

  it("splits across the upper earnings limit", () => {
    close(calculateNationalInsurance({ grossAnnual: 60_000, config: taxYear2026_27 }).total, 3_210.6);
  });

  it("salary sacrifice reduces NIable pay", () => {
    const a = calculateNationalInsurance({ grossAnnual: 40_000, salarySacrifice: 5_000, config: taxYear2026_27 }).total;
    const b = calculateNationalInsurance({ grossAnnual: 35_000, config: taxYear2026_27 }).total;
    close(a, b);
  });
});

describe("student loan", () => {
  it("returns zero with no plan", () => {
    expect(calculateStudentLoan({ grossAnnual: 60_000, plan: "none", config: taxYear2026_27 }).total).toBe(0);
  });

  it("uses the 2025-26 plan 2 threshold", () => {
    // (35,000 - 28,470) * 9%
    close(calculateStudentLoan({ grossAnnual: 35_000, plan: "plan2", config: taxYear2025_26 }).total, 587.7);
  });

  it("pins every published threshold so a year cannot drift", () => {
    expect(taxYear2025_26.studentLoan.plan1.threshold).toBe(26_065);
    expect(taxYear2025_26.studentLoan.plan2.threshold).toBe(28_470);
    expect(taxYear2025_26.studentLoan.plan4.threshold).toBe(32_745);
    expect(taxYear2026_27.studentLoan.plan1.threshold).toBe(26_900);
    expect(taxYear2026_27.studentLoan.plan2.threshold).toBe(29_385);
    expect(taxYear2026_27.studentLoan.plan4.threshold).toBe(33_795);
  });

  it("uses the 2026-27 plan 2 threshold", () => {
    // (35,000 - 29,385) * 9%
    close(calculateStudentLoan({ grossAnnual: 35_000, plan: "plan2", config: taxYear2026_27 }).total, 505.35);
  });

  it("charges nothing below the threshold", () => {
    expect(calculateStudentLoan({ grossAnnual: 20_000, plan: "plan2", config: taxYear2026_27 }).total).toBe(0);
  });
});

describe("pension contributions", () => {
  it("uses the six-band 2025-26 table", () => {
    close(calculatePensionContribution({ pensionablePay: 30_000, config: taxYear2025_26 }).rate, 0.083);
    close(calculatePensionContribution({ pensionablePay: 55_000, config: taxYear2025_26 }).rate, 0.107);
    close(calculatePensionContribution({ pensionablePay: 200_000, config: taxYear2025_26 }).rate, 0.125);
  });

  it("uses the April-2026 table for 2026-27", () => {
    close(calculatePensionContribution({ pensionablePay: 30_000, config: taxYear2026_27 }).rate, 0.083);
    close(calculatePensionContribution({ pensionablePay: 40_000, config: taxYear2026_27 }).rate, 0.098);
    close(calculatePensionContribution({ pensionablePay: 80_000, config: taxYear2026_27 }).rate, 0.125);
  });

  it("treats the open top tier correctly", () => {
    const r = calculatePensionContribution({ pensionablePay: 500_000, config: taxYear2026_27 });
    expect(r.tierIndex).toBe(5);
  });
});

describe("take-home composition", () => {
  it("applies pension before tax but not before NI (2025-26)", () => {
    const r = calculateTakeHome({ grossAnnual: 50_000, config: taxYear2025_26 });
    close(r.pension, 4_900);          // 9.8% tier
    close(r.incomeTax.totalTax, 6_506);
    close(r.nationalInsurance.total, 2_994.4);
    close(r.net, 35_599.6);
  });

  it("computes the current year end to end (2026-27)", () => {
    const r = calculateTakeHome({ grossAnnual: 52_000, config: taxYear2026_27 });
    close(r.pension, 5_096);          // 9.8% of 52,000
    close(r.incomeTax.totalTax, 6_866.8);
    // (50,270 - 12,570) * 8% + (52,000 - 50,270) * 2%
    close(r.nationalInsurance.total, 3_050.6);
    close(r.net, 36_986.6);
  });

  it("nets to zero when gross is zero", () => {
    expect(calculateTakeHome({ grossAnnual: 0, config: taxYear2026_27 }).net).toBe(0);
  });
});

describe("tax year selection", () => {
  it("switches on 6 April", () => {
    expect(taxYearIdFor(new Date("2026-04-05T12:00:00Z"))).toBe("2025-26");
    expect(taxYearIdFor(new Date("2026-04-06T12:00:00Z"))).toBe("2026-27");
  });

  it("resolves the current year from a date", () => {
    expect(configForTaxYear(new Date("2026-12-01T00:00:00Z")).id).toBe("2026-27");
  });

  it("refuses a year with no verified rule set", () => {
    expect(() => configForTaxYear("2031-32")).toThrow(/No tax configuration/);
  });
});
