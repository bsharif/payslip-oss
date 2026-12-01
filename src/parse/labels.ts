/**
 * Canonical labels.
 *
 * UK NHS payslips print the same concepts with wildly different wording
 * ("NHS PENSION", "Pension Cont (Employee)", "EE Pension"). We normalise to a
 * small vocabulary so the engine and the UI only ever see one spelling.
 */
export type CanonicalLabel =
  | "basic_pay"
  | "enhancement"
  | "overtime"
  | "recruitment_retention"
  | "london_weighting"
  | "back_pay"
  | "sick_pay"
  | "maternity_pay"
  | "pension"
  | "income_tax"
  | "national_insurance"
  | "student_loan"
  | "salary_sacrifice"
  | "car_lease"
  | "union_fee"
  | "tax_credit"
  | "unknown";

interface Rule {
  readonly canonical: CanonicalLabel;
  readonly pattern: RegExp;
}

/** Order matters: first match wins, so put the specific ones first. */
const RULES: readonly Rule[] = [
  { canonical: "recruitment_retention", pattern: /recruit|retention|rtr\b|premium/i },
  { canonical: "london_weighting", pattern: /london\s*weight|high\s*cost\s*area|\bhca\b/i },
  { canonical: "enhancement", pattern: /enhanc|unsocial|ooh\b|out\s*of\s*hours|weekend|night\s*duty|bank\s*holiday/i },
  { canonical: "overtime", pattern: /overtime|\bot\b|additional\s*hours|extra\s*time/i },
  { canonical: "back_pay", pattern: /back\s*pay|backdat|arrears|pay\s*award|uplift/i },
  { canonical: "sick_pay", pattern: /sick|absence|sickness/i },
  { canonical: "maternity_pay", pattern: /maternity|smp\b|adoption|paternity|shared\s*parental/i },
  { canonical: "salary_sacrifice", pattern: /salary\s*sacrifice|sacrifice/i },
  { canonical: "car_lease", pattern: /car\s*lease|lease\s*car|cycle\s*to\s*work/i },
  { canonical: "student_loan", pattern: /student\s*loan|\bslc\b|plan\s*[1245]|post\s*grad/i },
  { canonical: "national_insurance", pattern: /national\s*insurance|\bn\.?i\.?\b|\bni\b/i },
  { canonical: "income_tax", pattern: /income\s*tax|\bpaye\b|\btax\b(?!\s*credit)/i },
  { canonical: "pension", pattern: /pension|\bpen\b|\bsuperann/i },
  { canonical: "union_fee", pattern: /union|subscription|bma\b|unison|rcn\b/i },
  { canonical: "tax_credit", pattern: /tax\s*credit|working\s*tax/i },
  { canonical: "basic_pay", pattern: /basic|substantive|normal\s*pay|contract(ed)?\s*pay/i },
];

/** Deductions reduce net pay; everything else is an earning. */
const DEDUCTION_LABELS: ReadonlySet<CanonicalLabel> = new Set<CanonicalLabel>([
  "pension",
  "income_tax",
  "national_insurance",
  "student_loan",
  "salary_sacrifice",
  "car_lease",
  "union_fee",
]);

export function normaliseLabel(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\./g, "").replace(/_/g, " ")
    .replace(/[^a-z0-9\s&/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function canonicaliseLabel(raw: string): CanonicalLabel {
  const text = normaliseLabel(raw);
  if (text === "") return "unknown";
  for (const rule of RULES) {
    if (rule.pattern.test(text)) return rule.canonical;
  }
  return "unknown";
}

export function isDeductionLabel(label: CanonicalLabel): boolean {
  return DEDUCTION_LABELS.has(label);
}
