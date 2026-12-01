#!/usr/bin/env node
/**
 * Build a sample NHS-style payslip PDF for manual/automated testing.
 * Text is laid out line by line with Td moves so the extractor sees real structure.
 *
 *   node scripts/make-sample-pdf.mjs out.pdf
 */
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const out = process.argv[2] ?? "sample-payslip.pdf";

const lines = [
  "NHS Trust Payroll Services",
  "Pay Date 28/05/2026    Period 01/05/2026 - 31/05/2026",
  "",
  "Payments",
  "Basic Pay                    4,000.00    48,000.00",
  "Unsocial Hours                 250.00     3,000.00",
  "Recruitment & Retention        100.00     1,200.00",
  "Total Gross Pay              4,350.00    52,200.00",
  "",
  "Deductions",
  "NHS Pension                    426.30     5,115.60",
  "PAYE Tax                       702.14     8,425.68",
  "National Insurance             305.06     3,660.72",
  "Student Loan Plan 2            222.34     2,668.08",
  "",
  "Net Pay                      2,694.16    32,330.04",
  "",
  "Year to date",
  "Taxable Pay                 52,200.00",
];

// Pseudo-bold header lines by size, everything else uniform.
const content = [
  "BT",
  "/F1 10 Tf",
  "50 790 Td",
  ...lines.flatMap((line, i) => {
    if (i === 0) return [`(${line}) Tj`];
    return ["0 -16 Td", `(${line}) Tj`];
  }),
  "ET",
].join("\n");

const payload = deflateSync(Buffer.from(content, "latin1"));

const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
  `<< /Length ${payload.length} /Filter /FlateDecode >>\nstream\n${payload.toString("latin1")}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
];

let pdf = "%PDF-1.4\n";
const offsets = [];

objects.forEach((body, i) => {
  offsets.push(pdf.length);
  pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
});

const xrefStart = pdf.length;
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

writeFileSync(out, Buffer.from(pdf, "latin1"));
console.log(`wrote ${out} (${pdf.length} bytes)`);
