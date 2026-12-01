/** Money parsing for payslip text. Returns integer pence, or null. */

/**
 * Accepts the shapes that appear in real payslip PDFs:
 *   1,234.56    £1,234.56    1234.56-    -1,234.56    (1,234.56)
 * Trailing minus and parentheses both mean negative (deductions).
 */
export function parseAmount(raw: string): number | null {
  let text = raw.trim();
  if (text === "") return null;

  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  if (text.endsWith("-")) {
    negative = true;
    text = text.slice(0, -1);
  }
  if (text.startsWith("-")) {
    negative = true;
    text = text.slice(1);
  }

  text = text.replace(/[£$]/g, "").replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;

  const pence = Math.round(Number(text) * 100);
  return negative ? -pence : pence;
}

/**
 * Find every money-shaped token in a line, in order.
 * Requires two decimal places: payslips print pennies, and without this a label
 * like "Student Loan Plan 2" is read as a £2 amount.
 */
export function findAmounts(line: string): number[] {
  const matches = line.match(/\(?-?£?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{2})-?\)?/g) ?? [];
  return matches
    .map((m) => parseAmount(m))
    .filter((v): v is number => v !== null);
}
