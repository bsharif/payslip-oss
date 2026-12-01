import { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  calculateTakeHome,
  configForTaxYear,
  type Region,
  type StudentLoanPlan,
} from "../src/engine/index";

// Current tax year, derived from the device date. A year is only registered once
// its figures are verified, so this cannot silently fall back to a stale table.
const CONFIG = configForTaxYear(new Date());

const gbp = (n: number, dp = 2) =>
  "£" + n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });

const REGIONS: { key: Region; label: string }[] = [
  { key: "england_wales", label: "England & Wales" },
  { key: "scotland", label: "Scotland" },
];

const PLANS: { key: StudentLoanPlan; label: string }[] = [
  { key: "none", label: "None" },
  { key: "plan2", label: "Plan 2" },
  { key: "plan1", label: "Plan 1" },
  { key: "plan4", label: "Plan 4" },
  { key: "plan5", label: "Plan 5" },
  { key: "postgrad", label: "Postgrad" },
];

export default function EstimateScreen() {
  const [salary, setSalary] = useState("52000");
  const [region, setRegion] = useState<Region>("england_wales");
  const [plan, setPlan] = useState<StudentLoanPlan>("none");

  const gross = Number(salary.replace(/[^0-9.]/g, "")) || 0;

  const result = useMemo(
    () => calculateTakeHome({ grossAnnual: gross, region, studentLoanPlan: plan, config: CONFIG }),
    [gross, region, plan],
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.label}>Gross annual salary</Text>
      <View style={styles.inputRow}>
        <Text style={styles.prefix}>£</Text>
        <TextInput
          value={salary}
          onChangeText={setSalary}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder="52000"
          style={styles.input}
          selectionColor="#2f6fed"
        />
      </View>

      <Text style={styles.label}>Tax region</Text>
      <View style={styles.chips}>
        {REGIONS.map((r) => (
          <Chip key={r.key} label={r.label} active={region === r.key} onPress={() => setRegion(r.key)} />
        ))}
      </View>

      <Text style={styles.label}>Student loan</Text>
      <View style={styles.chips}>
        {PLANS.map((p) => (
          <Chip key={p.key} label={p.label} active={plan === p.key} onPress={() => setPlan(p.key)} />
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.heroLabel}>Net monthly</Text>
        <Text style={styles.hero}>{gbp(result.monthlyNet)}</Text>
        <Text style={styles.heroSub}>{gbp(result.net, 0)} a year · {CONFIG.id}</Text>
      </View>

      <View style={styles.card}>
        <Row label="Gross" value={gbp(result.gross)} />
        <Row label="Pension" value={"−" + gbp(result.pension)} />
        <Row label="Income tax" value={"−" + gbp(result.incomeTax.totalTax)} />
        <Row label="National insurance" value={"−" + gbp(result.nationalInsurance.total)} />
        {result.studentLoan.total > 0 ? (
          <Row label="Student loan" value={"−" + gbp(result.studentLoan.total)} />
        ) : null}
        <View style={styles.divider} />
        <Row label="Net annual" value={gbp(result.net)} bold />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Tax bands</Text>
        {result.incomeTax.bands.length === 0 ? (
          <Text style={styles.muted}>No taxable pay at this salary.</Text>
        ) : (
          result.incomeTax.bands.map((band) => (
            <View key={band.label} style={styles.bandRow}>
              <View style={styles.bandLeft}>
                <Text style={styles.bandLabel}>{band.label}</Text>
                <Text style={styles.muted}>
                  {gbp(band.taxable, 0)} at {(band.rate * 100).toFixed(0)}%
                </Text>
              </View>
              <Text style={styles.bandValue}>{gbp(band.tax)}</Text>
            </View>
          ))
        )}
        <Text style={styles.footnote}>
          Effective {result.incomeTax.effectiveRate.toFixed(1)}% of taxable pay. Estimates only, not tax advice.
        </Text>
      </View>
    </ScrollView>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.chipPressed]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowBold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.rowBold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f6f7f9" },
  content: { padding: 20, paddingBottom: 48, gap: 6 },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5b6472",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#d6dae1",
    paddingHorizontal: 14,
  },
  prefix: { fontSize: 22, color: "#8b93a1", marginRight: 6 },
  input: {
    flex: 1,
    fontSize: 26,
    fontWeight: "600",
    paddingVertical: Platform.OS === "ios" ? 14 : 10,
    color: "#11151c",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#d6dae1",
  },
  chipActive: { backgroundColor: "#2f6fed", borderColor: "#2f6fed" },
  chipPressed: { opacity: 0.7 },
  chipText: { fontSize: 14, color: "#3a4250", fontWeight: "500" },
  chipTextActive: { color: "#fff" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    marginTop: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#e3e6eb",
  },
  heroLabel: { fontSize: 13, color: "#5b6472", fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.6 },
  hero: { fontSize: 42, fontWeight: "700", color: "#11151c", marginTop: 4, letterSpacing: -1 },
  heroSub: { fontSize: 14, color: "#6b7383", marginTop: 2 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 7 },
  rowLabel: { fontSize: 15, color: "#3a4250" },
  rowValue: { fontSize: 15, color: "#11151c", fontVariant: ["tabular-nums"] },
  rowBold: { fontWeight: "700", fontSize: 16 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: "#e3e6eb", marginVertical: 8 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#11151c", marginBottom: 10 },
  bandRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 },
  bandLeft: { gap: 2 },
  bandLabel: { fontSize: 14, color: "#11151c", fontWeight: "600" },
  bandValue: { fontSize: 14, color: "#11151c", fontVariant: ["tabular-nums"] },
  muted: { fontSize: 13, color: "#6b7383" },
  footnote: { fontSize: 12, color: "#8b93a1", marginTop: 12, lineHeight: 17 },
});
