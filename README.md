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
| Tax-year config + boundary logic | done, tested (2025-26, 2026-27) |
| SQLite schema + repositories | done, tested |
| Command-line estimator | done |
| Payslip text parser (labels, amounts, sections) | done, tested |
| App UI — estimate screen (Expo SDK 58) | done, bundles |
| App UI — import + payslip list screens | done, bundles |
| App UI — expenses / job planning | not started |
| PDF binary → text extraction | done, tested |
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

## Command line

```bash
npm run estimate -- 52000 --region scotland --plan plan2
```

```
  Gross annual            £52,000.00
  Pension contribution        -£5,096.00
  Income tax                  -£6,795.77
  National insurance          -£3,050.60
  Student loan                -£2,223.45
  ────────────────────────────────────────
  Net annual                  £34,834.18
```

Options: `--region`, `--plan`, `--year`, `--pension`, `--sacrifice`.

## Privacy

Payslip data never leaves the device. This is a design constraint, not a
setting:

- the engine is arithmetic over **bundled** tax tables — no pay-scale API call
- the parser and the PDF extractor are pure JavaScript (pako for inflation), so
  they run inside React Native with no native module and no server
- storage is a local SQLite file via `expo-sqlite`

`tests/privacy.test.ts` **fails the build** if `src/` or `app/` ever references
`fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `axios` or node `http`/`net`.
Adding networking would be a deliberate, reviewable change to that test.

The one deliberate exception to "no network" is nothing at all: the app currently
makes zero requests. Tax tables ship in the binary and are updated by release.

## PDF import

```ts
const { text, encrypted, warnings } = extractPdfText(bytes);
const payslip = parsePayslipText(text);
```

Handles Flate-compressed content streams with `Tj`, `TJ`, `'`, `"`, `Td`, `TD`,
`Tm` and `T*`, plus escaped parentheses and octal escapes. Compressed and
uncompressed PDFs produce identical text (tested).

Not supported, and reported rather than guessed: encrypted PDFs, Type3 fonts,
and glyphs that require a `ToUnicode` CMap.

## Design

A small in-repo design system (`src/ui/theme.ts` + `src/ui/components.tsx`):
tokens for colour, type, spacing and elevation; `Card`, `Row`, `Chip`,
`Segmented`, `Button`, `StackedBar`, `Legend` and `MiniBar`. No UI framework and
no icon library beyond Expo's bundled vector icons — it is a handful of
primitives that stay consistent because they share one palette.

Two details worth keeping:

- The hero bar and the "where it goes" bar are the same data seen twice: one
  trimmed, one with a legend.
- Per-deduction bars are scaled against the **largest deduction**, not gross. A
  9.8% pension bar drawn against 100% gross is an invisible sliver.

## Screens

1. **Estimate** — salary, region, student loan plan; live breakdown and bands.
2. **Import** — choose a PDF, extract text on device, parse, review the numbers,
   then save. Refuses to save if no gross pay was found.
3. **Payslips** — stored payslips with totals, read from SQLite.

## Run the app

```bash
npm start          # expo start (native + web)
npm run web        # browser
```

Or build a static web bundle and serve it with the required headers:

```bash
npx expo export --platform web --output-dir web-build
node scripts/serve-web.mjs 8080   # http://localhost:8080
```

### Verifying the import flow in a browser

```bash
node scripts/make-sample-pdf.mjs /tmp/payslip.pdf   # synthetic Flate-compressed payslip
```

Then use the Import tab. Note that `expo-file-system`'s `File` class is
native-only — on web it throws `this.validatePath is not a function`. The picker
hands back a browser `File` instead, so `src/import/readFile.ts` picks the right
reader per platform.

Headless browsers auto-cancel the file dialog, so drive the flow with a headed
browser if automating it.

The headers matter: `expo-sqlite` on web runs SQLite as WASM and needs
`SharedArrayBuffer`, which browsers only expose under cross-origin isolation
(`Cross-Origin-Opener-Policy` + `Cross-Origin-Embedder-Policy`). `metro.config.js`
also adds `wasm` to Metro's asset extensions, without which the web bundle fails
to resolve `wa-sqlite.wasm`.


```bash
npm start        # expo start
npm run ios      # or: expo start --ios
```

The estimate screen recalculates as you type: salary, region (England/Wales or
Scotland), student loan plan, monthly net hero figure, deduction breakdown and
the tax bands that produced it.

Verified by `npx expo export --platform ios` (2.5 MB Hermes bundle).

## Data layer

SQLite schema with repositories over a narrow `Db` interface, so the same code
runs on `node:sqlite` in tests/CI and on `expo-sqlite` on device.

```ts
initDb(db, SCHEMA_SQL);
createEmployer(db, "NHS Trust");
createPayslip(db, { payDate, taxYear, grossPence, source: "pdf", lines });
upsertLabelMapping(db, "Basic Pay", "basic_pay");   // import learns
```

Design notes: money is **integer pence** everywhere; payslip headers and lines
are written in a transaction; `label_mapping` records what a printed label
actually meant, so a second import of the same payslip layout needs no guesses.

## Payslip parsing

Turns extracted payslip text into structured facts. It never guesses silently:

```ts
parsePayslipText(text);
// {
//   payDate: "2026-05-28",
//   periodStart: "2026-05-01", periodEnd: "2026-05-31",
//   grossPence: 435000, netPence: 271416,
//   lines: [{ rawLabel: "NHS Pension", canonical: "pension",
//             kind: "deduction", amountPence: -42630 }, ...],
//   warnings: [], confidence: 1
// }
```

Behaviour worth knowing:

- **Money needs pennies.** Requiring two decimal places stops `Student Loan
  Plan 2` being read as a £2 amount. This was a real bug caught by tests.
- **Year-to-date blocks are skipped**, so YTD figures never double-count into
  the current period.
- **Unknown labels are dropped and counted** in `warnings`, not mapped to a
  guess. `label_mapping` in the database is how the second import of a given
  payroll layout stops warning.
- **Missing gross is derived** by summing recognised earnings, and says so.
- `confidence` is 0–1; below 0.8 the UI should ask the user to confirm numbers.

Still needed: extracting text from the PDF itself (the parser takes text).

## Design decisions

**Bands are defined on taxable income, not on allowance-inclusive thresholds.**
HMRC publishes them that way, so the code reads like the source table and is easy
to check.

This is a presentation choice, not a behavioural difference. A band list stored
as total income and shifted by the allowance is algebraically identical: the
allowance cancels in `(to - allowance) - (from - allowance)`. Verified numerically
either side of the taper (£30k, £60k, £100k, £105k, £110k, £125,140, £130k, £150k,
£250k) — all agree to the penny. An earlier version of this file claimed the
alternative representation double-counted the taper; that was wrong.

**Order of deductions matters.** The NHS pension is a net-pay arrangement, so it
reduces taxable pay but not NIable pay. Salary sacrifice reduces both. Student
loan is assessed on gross.

**Allowance taper** is `floor(excess / 2)`, giving the familiar 60% marginal
zone between £100,000 and £125,140.

**No silent zeroes.** A missing config for a loan plan returns a zero deduction
*with* `threshold: null`, so callers can distinguish "no loan" from "unknown
plan". Do not render the latter as £0 without a warning.

## Data verification log

Checked against primary sources, not against any other app:

| Figure | Source | Result |
|---|---|---|
| Income tax 2025-26, 2026-27 (E&W, Scotland) | gov.uk income-tax-rates, scottish-income-tax | verified |
| NI thresholds and rates | gov.uk rates and thresholds for employers | verified |
| Student loans (plans 1/2/4/5, postgrad) | same | verified |
| NHS pension tiers (6 bands) | NHSBSA / NHS Employers | verified |
| SMP, SSP | gov.uk rates and thresholds for employers | verified |
| AfC 2026-27 (bands 2-9) | NHS Employers pay poster | verified |
| Medical: FY1 nodal point 1 (£41,226), consultant top (£150,569) | Pay circular M&D 1/2026, BMA | verified |
| Supplements, premias, academic rates | — | **not verified** |

Three data bugs were found this way after the tests were already green: Scottish
2025-26 bands (2024-25 values), pension tiers (an obsolete 11-band table) and
2025-26 student loan thresholds (2024-25 values). The tests were passing because
the expectations had been written from the same incorrect assumptions.

## Verification

Every figure is taken from a primary publication and recorded with its source in
`src/engine/config/taxYears.ts`:

- `gov.uk/income-tax-rates` and `gov.uk/scottish-income-tax`
- `gov.uk/guidance/rates-and-thresholds-for-employers-<year>`
- `nhsbsa.nhs.uk/member-hub/cost-being-scheme` (member contribution tiers)

Figures are reproduced under the Open Government Licence v3.0.

A tax year is only added to the registry once verified. There are no placeholder
years: `configForTaxYear` throws rather than returning a previous year's numbers
under a new label.

**Known limitation:** NHS pension tiers are reviewed on 1 April while tax years
start on 6 April, so the first five days of a tax year use the previous tier
table. This engine applies one table per tax year.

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
