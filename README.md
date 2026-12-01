# payslip-oss

An open-source UK take-home pay and payslip analysis engine, built for NHS staff.

This project computes income tax, National Insurance, student loan repayments,
NHS pension contributions and net pay from published HMRC and NHS Employers
figures. It is **config-driven**: a tax-year change is a data edit, not a code
change.

## What this is, and is not

- **Is:** an independent implementation of UK statutory pay calculations, with
  tests, designed to back an app for people on NHS pay scales.
- **Is not:** a copy of, or derived from, any commercial app's source. No third
  party's code, text, assets or design appear in this repository, and no
  reverse-engineered code has been ported into it. See `NOTICE.md`.

## Status

| Area | State |
|---|---|
| Income tax (England/Wales + Scotland) | done, tested |
| National Insurance (Class 1 employee) | done, tested |
| Student loan (plans 1/2/4/5, postgrad) | done, tested |
| NHS pension contribution tiers | done, tested |
| Net take-home composition | done, tested |
| Tax-year config + boundary logic | done, tested |
| SQLite persistence | not started |
| App UI (Expo / React Native) | not started |
| Payslip PDF import | not started |
| Job planning / LTFT modelling | not started |

## Usage

```ts
import { calculateTakeHome, taxYear2025_26 } from "payslip-oss";

const result = calculateTakeHome({
  grossAnnual: 50_000,
  region: "england_wales",
  studentLoanPlan: "plan2",
  config: taxYear2025_26,
});

result.net;                    // 36,199.60
result.incomeTax.totalTax;     // 6,656
result.nationalInsurance.total;// 2,994.40
result.pension;                // 4,150 (8.3% NHS tier)
```

## Design decisions

**Bands are defined on taxable income, not on allowance-inclusive thresholds.**
HMRC publishes them that way. Expressing them as absolute gross thresholds and
subtracting a tapered allowance from both edges double-counts the lost allowance
at the top band; this engine avoids that.

**Order of deductions matters.** The NHS pension is a net-pay arrangement, so it
reduces taxable pay but not NIable pay. Salary sacrifice reduces both. Student
loan is assessed on gross.

**Allowance taper** is `floor(excess / 2)`, giving the familiar 60% marginal
zone between £100,000 and £125,140.

**No silent zeroes.** A missing config for a loan plan returns a zero deduction
*with* `threshold: null`, so callers can distinguish "no loan" from "unknown
plan". Do not render the latter as £0 without a warning.

## Verification

Figures are taken from HMRC and NHS Employers publications. `2026-27` is
currently carried forward from `2025-26` and **must be replaced with verified
official thresholds** before release — see the `VERIFY` marker in
`src/engine/config/taxYears.ts`.

```bash
npm install
npm test        # 20 tests
npm run typecheck
```

## Roadmap

1. SQLite schema for payslips, employers, expenses, job plans
2. Expo app shell with the estimate and payslip screens
3. Payslip PDF text extraction and label normalisation
4. Job planning, LTFT pro-rating, maternity pay
5. Year-end tax review helpers

## Licence

MIT for code written in this repository. See `LICENSE` and `NOTICE.md`.
