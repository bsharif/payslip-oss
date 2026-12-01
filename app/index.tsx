import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  calculateTakeHome,
  CONFIGS,
  configForTaxYear,
  type Region,
  type StudentLoanPlan,
  type TaxYearConfig,
} from "../src/engine/index";
import {
  Card,
  Chip,
  Legend,
  MiniBar,
  money,
  Row,
  SectionLabel,
  Segmented,
  StackedBar,
} from "../src/ui/components";
import { bandRamp, color, radius, space, type } from "../src/ui/theme";

// Current tax year from the device date. A year only exists once its figures are
// verified, so fall back to the newest one we have rather than guessing.
let CONFIG: TaxYearConfig;
let CONFIG_NOTE: string | null = null;
try {
  CONFIG = configForTaxYear(new Date());
} catch {
  const ids = Object.keys(CONFIGS).sort();
  CONFIG = configForTaxYear(ids[ids.length - 1] as string);
  CONFIG_NOTE = `Showing ${CONFIG.id} figures`;
}

const REGIONS: { key: Region; label: string }[] = [
  { key: "england_wales", label: "England & Wales" },
  { key: "scotland", label: "Scotland" },
];

const PLANS: { key: StudentLoanPlan; label: string }[] = [
  { key: "none", label: "None" },
  { key: "plan1", label: "Plan 1" },
  { key: "plan2", label: "Plan 2" },
  { key: "plan4", label: "Plan 4" },
  { key: "plan5", label: "Plan 5" },
  { key: "postgrad", label: "Postgrad" },
];

const SALARY_PRESETS = [30_000, 40_000, 52_000, 70_000, 100_000];

export default function EstimateScreen() {
  const [salary, setSalary] = useState("52000");
  const [region, setRegion] = useState<Region>("england_wales");
  const [plan, setPlan] = useState<StudentLoanPlan>("none");

  const gross = Number(salary.replace(/[^0-9.]/g, "")) || 0;

  const result = useMemo(
    () => calculateTakeHome({ grossAnnual: gross, region, studentLoanPlan: plan, config: CONFIG }),
    [gross, region, plan],
  );

  const deductions = result.pension + result.incomeTax.totalTax + result.nationalInsurance.total + result.studentLoan.total;
  const keepFraction = gross > 0 ? result.net / gross : 0;
  // Scale the per-deduction bars against the largest one, not gross: a 9.8%
  // pension bar against 100% gross is an invisible sliver.
  const largest = Math.max(result.pension, result.incomeTax.totalTax, result.nationalInsurance.total, result.studentLoan.total, 1);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>Net monthly</Text>
        <Text style={styles.heroValue}>{money(result.monthlyNet)}</Text>
        <Text style={styles.heroSub}>
          {money(result.net, 0)} a year · {CONFIG.id}
        </Text>

        <View style={styles.heroBar}>
          <StackedBar
            height={10}
            segments={[
              { value: result.net, color: color.keep },
              { value: result.pension, color: bandRamp[3] },
              { value: result.incomeTax.totalTax, color: bandRamp[2] },
              { value: result.nationalInsurance.total, color: bandRamp[1] },
              { value: result.studentLoan.total, color: bandRamp[0] },
            ]}
          />
        </View>
        <View style={styles.heroMeta}>
          <Text style={styles.heroMetaText}>{Math.round(keepFraction * 100)}% of gross</Text>
          <Text style={styles.heroMetaText}>{money(deductions, 0)} deducted</Text>
        </View>
      </View>

      {CONFIG_NOTE ? (
        <Card tone="warn" style={styles.noteCard}>
          <Text style={styles.noteText}>{CONFIG_NOTE}</Text>
        </Card>
      ) : null}

      <SectionLabel>Gross salary</SectionLabel>
      <Card>
        <View style={styles.inputRow}>
          <Text style={styles.currency}>£</Text>
          <TextInput
            value={salary}
            onChangeText={setSalary}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="52000"
            style={styles.input}
            selectionColor={color.accent}
            accessibilityLabel="Gross annual salary"
          />
          <Text style={styles.perYear}>a year</Text>
        </View>
        <View style={styles.presets}>
          {SALARY_PRESETS.map((p) => (
            <Chip key={p} label={`${p / 1000}k`} active={gross === p} onPress={() => setSalary(String(p))} />
          ))}
        </View>
      </Card>

      <SectionLabel>Region</SectionLabel>
      <Segmented options={REGIONS} value={region} onChange={setRegion} />

      <SectionLabel>Student loan</SectionLabel>
      <View style={styles.chips}>
        {PLANS.map((p) => (
          <Chip key={p.key} label={p.label} active={plan === p.key} onPress={() => setPlan(p.key)} />
        ))}
      </View>

      <SectionLabel>Where it goes</SectionLabel>
      <Card>
        <StackedBar
          height={14}
          segments={[
            { value: result.net, color: color.keep },
            { value: result.pension, color: bandRamp[3] },
            { value: result.incomeTax.totalTax, color: bandRamp[2] },
            { value: result.nationalInsurance.total, color: bandRamp[1] },
            { value: result.studentLoan.total, color: bandRamp[0] },
          ]}
        />
        <Legend
          items={[
            { label: "Take home", value: money(result.net), color: color.keep },
            { label: "Pension", value: money(result.pension), color: bandRamp[3] },
            { label: "Income tax", value: money(result.incomeTax.totalTax), color: bandRamp[2] },
            { label: "National insurance", value: money(result.nationalInsurance.total), color: bandRamp[1] },
            ...(result.studentLoan.total > 0
              ? [{ label: "Student loan", value: money(result.studentLoan.total), color: bandRamp[0] }]
              : []),
          ]}
        />
      </Card>

      <SectionLabel>Deductions</SectionLabel>
      <Card>
        <View>
          <Row label="Pension" sub={`${(result.pension / Math.max(gross, 1) * 100).toFixed(1)}% of gross`} value={money(result.pension)} />
          <MiniBar fraction={result.pension / largest} color={bandRamp[3]} />
        </View>
        <View>
          <Row
            label="Income tax"
            sub={`effective ${result.incomeTax.effectiveRate.toFixed(1)}% of taxable`}
            value={money(result.incomeTax.totalTax)}
          />
          <MiniBar fraction={result.incomeTax.totalTax / largest} color={bandRamp[2]} />
        </View>
        <View>
          <Row label="National insurance" value={money(result.nationalInsurance.total)} />
          <MiniBar fraction={result.nationalInsurance.total / largest} color={bandRamp[1]} />
        </View>
        {result.studentLoan.total > 0 ? (
          <View>
            <Row label="Student loan" value={money(result.studentLoan.total)} />
            <MiniBar fraction={result.studentLoan.total / largest} color={bandRamp[0]} />
          </View>
        ) : null}
        <View style={styles.totalRow}>
          <Row label="Take home" value={money(result.net)} emphasis valueColor={color.keep} />
        </View>
      </Card>

      <SectionLabel>Tax bands</SectionLabel>
      <Card>
        {result.incomeTax.bands.length === 0 ? (
          <Text style={styles.empty}>No taxable pay at this salary.</Text>
        ) : (
          <>
            <StackedBar
              height={12}
              segments={result.incomeTax.bands.map((b, i) => ({ value: b.taxable, color: bandRamp[i] ?? bandRamp[4] }))}
            />
            <Legend
              items={result.incomeTax.bands.map((b, i) => ({
                label: `${b.label} · ${(b.rate * 100).toFixed(0)}%`,
                value: money(b.tax),
                color: bandRamp[i] ?? bandRamp[4],
              }))}
            />
            <Text style={styles.footnote}>
              Personal allowance {money(result.incomeTax.allowance, 0)}. Estimates only, not tax advice.
            </Text>
          </>
        )}
      </Card>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingBottom: 56 },
  heroCard: {
    backgroundColor: color.ink,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: 2,
  },
  heroLabel: { ...type.section, color: "#8FA3C8" },
  heroValue: { ...type.hero, color: "#fff", marginTop: 2 },
  heroSub: { ...type.small, color: "#9FB0CE", marginTop: 2 },
  heroBar: { marginTop: space.lg },
  heroMeta: { flexDirection: "row", justifyContent: "space-between", marginTop: space.sm },
  heroMetaText: { ...type.tiny, color: "#8FA3C8" },
  noteCard: { marginTop: space.md, paddingVertical: space.md },
  noteText: { ...type.small, color: color.warn, fontWeight: "600" },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  currency: { ...type.title, color: color.muted, paddingBottom: 6 },
  input: {
    flex: 1,
    fontSize: 34,
    fontWeight: "700",
    color: color.ink,
    letterSpacing: -1,
    paddingVertical: 2,
    fontVariant: ["tabular-nums"],
  },
  perYear: { ...type.small, color: color.muted, paddingBottom: 8 },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line, marginTop: space.sm, paddingTop: space.sm },
  empty: { ...type.body, color: color.muted },
  footnote: { ...type.tiny, color: color.muted, marginTop: space.md, lineHeight: 17 },
});
