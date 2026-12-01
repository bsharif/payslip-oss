#!/usr/bin/env node
import { parseArgs } from "node:util";
import {
  CONFIGS,
  calculateTakeHome,
  configForTaxYear,
  type Region,
  type StudentLoanPlan,
} from "../engine/index";

const gbp = (n: number) =>
  n.toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 2 });

const USAGE = `
payslip-oss — take-home estimate

  npm run estimate -- <grossAnnual> [options]

Options
  --region <england_wales|scotland>   default england_wales
  --plan <none|plan1|plan2|plan4|plan5|postgrad>
  --year <2025-26|2026-27>            default 2025-26
  --pension <pounds>                  override the NHS tier calculation
  --sacrifice <pounds>                salary sacrifice

Example
  npm run estimate -- 52000 --region scotland --plan plan2
`;

function fail(message: string): never {
  console.error(message);
  console.error(USAGE);
  process.exit(1);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    region: { type: "string", default: "england_wales" },
    plan: { type: "string", default: "none" },
    year: { type: "string", default: "2025-26" },
    pension: { type: "string" },
    sacrifice: { type: "string" },
    help: { type: "boolean", default: false },
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const gross = Number(positionals[0]);
if (!Number.isFinite(gross) || gross < 0) fail("Provide a gross annual salary in pounds.");

const region = values.region as Region;
if (region !== "england_wales" && region !== "scotland") fail(`Unknown region: ${values.region}`);

let config;
try {
  config = configForTaxYear(values.year);
} catch {
  console.error(
    `No verified figures for ${values.year}.\n` +
      `Available tax years: ${Object.keys(CONFIGS).join(", ")}.\n` +
      `A year is only added once its bands, thresholds and tiers are checked against ` +
      `HMRC / NHS Employers.`,
  );
  process.exit(1);
}
const result = calculateTakeHome({
  grossAnnual: gross,
  region,
  studentLoanPlan: values.plan as StudentLoanPlan,
  config,
  ...(values.pension !== undefined ? { pensionContribution: Number(values.pension) } : {}),
  ...(values.sacrifice !== undefined ? { salarySacrifice: Number(values.sacrifice) } : {}),
});

const row = (label: string, value: number) =>
  `  ${label.padEnd(24)}${gbp(value).padStart(14)}`;

console.log(`\n  Gross annual            ${gbp(result.gross)}`);
console.log(`  Tax year                ${config.id}  (${region.replace("_", "/")})`);
console.log("  " + "─".repeat(40));
console.log(row("Pension contribution", -result.pension));
if (result.salarySacrifice > 0) console.log(row("Salary sacrifice", -result.salarySacrifice));
console.log(row("Income tax", -result.incomeTax.totalTax));
console.log(row("National insurance", -result.nationalInsurance.total));
if (result.studentLoan.total > 0) console.log(row("Student loan", -result.studentLoan.total));
console.log("  " + "─".repeat(40));
console.log(row("Net annual", result.net));
console.log(row("Net monthly", result.monthlyNet));

console.log("\n  Tax bands");
for (const band of result.incomeTax.bands) {
  console.log(`   ${band.label.padEnd(22)}${gbp(band.taxable).padStart(12)} @ ${(band.rate * 100).toFixed(0)}%  → ${gbp(band.tax)}`);
}
console.log(`\n  Effective tax rate      ${result.incomeTax.effectiveRate.toFixed(1)}% of taxable pay\n`);
