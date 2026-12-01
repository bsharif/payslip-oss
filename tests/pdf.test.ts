import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { extractPdfText } from "../src/pdf/index";
import { parsePayslipText } from "../src/parse/payslip";

const CONTENT = `
BT
/F1 10 Tf
72 760 Td
(Pay Date 28/05/2026    Period 01/05/2026 - 31/05/2026) Tj
0 -16 Td
(Payments) Tj
0 -14 Td
(Basic Pay   4,000.00   48,000.00) Tj
0 -14 Td
(Unsocial Hours   250.00   3,000.00) Tj
0 -14 Td
(Total Gross Pay   4,350.00   52,200.00) Tj
0 -20 Td
(Deductions) Tj
0 -14 Td
(NHS Pension   426.30   5,115.60) Tj
0 -14 Td
(PAYE Tax   682.14   8,185.68) Tj
0 -14 Td
(National Insurance   305.06   3,660.72) Tj
0 -20 Td
(Net Pay   2,714.16   32,569.92) Tj
ET
`;

/** Minimal, structurally valid PDF. No xref table: the extractor scans streams. */
function buildPdf(content: string, compress: boolean): Uint8Array {
  const payload = compress ? deflateSync(Buffer.from(content, "latin1")) : Buffer.from(content, "latin1");
  const filter = compress ? " /Filter /FlateDecode" : "";

  const head =
    "%PDF-1.4\n" +
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n" +
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n" +
    "3 0 obj << /Type /Page /Parent 2 0 R /Contents 4 0 R /MediaBox [0 0 595 842] >> endobj\n";

  const dict = `4 0 obj << /Length ${payload.length}${filter} >>\nstream\n`;
  const tail = "\nendstream\nendobj\ntrailer << /Root 1 0 R >>\n%%EOF\n";

  return Buffer.concat([
    Buffer.from(head, "latin1"),
    Buffer.from(dict, "latin1"),
    payload,
    Buffer.from(tail, "latin1"),
  ]);
}

describe("PDF text extraction", () => {
  it("reads an uncompressed content stream", () => {
    const result = extractPdfText(buildPdf(CONTENT, false));
    expect(result.text).toContain("Basic Pay   4,000.00");
    expect(result.text).toContain("Net Pay");
    expect(result.pages).toBe(1);
    expect(result.warnings).toHaveLength(0);
  });

  it("inflates a Flate-compressed stream", () => {
    const result = extractPdfText(buildPdf(CONTENT, true));
    expect(result.compressed).toBe(1);
    expect(result.text).toContain("National Insurance   305.06");
  });

  it("produces the same text either way", () => {
    const plain = extractPdfText(buildPdf(CONTENT, false)).text.trim();
    const deflated = extractPdfText(buildPdf(CONTENT, true)).text.trim();
    expect(deflated).toBe(plain);
  });

  it("keeps lines separated so the parser can read sections", () => {
    const { text } = extractPdfText(buildPdf(CONTENT, true));
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    expect(lines).toContain("Payments");
    expect(lines).toContain("Deductions");
  });

  it("flags an encrypted PDF instead of guessing", () => {
    const src = "%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R /Encrypt 9 0 R >>\n";
    const result = extractPdfText(new Uint8Array(Buffer.from(src, "latin1")));
    expect(result.encrypted).toBe(true);
    expect(result.warnings.join(" ")).toMatch(/encrypted/i);
  });

  it("handles escaped parentheses and octal escapes", () => {
    const content = `BT 72 700 Td (Total \\(gross\\) \\2434,350.00) Tj ET`;
    const { text } = extractPdfText(buildPdf(content, false));
    expect(text).toContain("Total (gross) £4,350.00");
  });

  it("joins TJ arrays and keeps word gaps", () => {
    const content = `BT 72 700 Td [(Basic) -300 (Pay) -50 (4,000.00)] TJ ET`;
    const { text } = extractPdfText(buildPdf(content, false));
    expect(text.trim()).toBe("Basic Pay4,000.00");
  });
});

describe("PDF to payslip end to end", () => {
  it("extracts, then parses the totals", () => {
    const { text } = extractPdfText(buildPdf(CONTENT, true));
    const parsed = parsePayslipText(text);

    expect(parsed.grossPence).toBe(435_000);
    expect(parsed.netPence).toBe(271_416);
    expect(parsed.periodStart).toBe("2026-05-01");
    expect(parsed.periodEnd).toBe("2026-05-31");

    const byLabel = Object.fromEntries(parsed.lines.map((l) => [l.canonical, l]));
    expect(byLabel.pension?.amountPence).toBe(-42_630);
    expect(byLabel.income_tax?.amountPence).toBe(-68_214);
    expect(parsed.confidence).toBe(1);
  });
});
