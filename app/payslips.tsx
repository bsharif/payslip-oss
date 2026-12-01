import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { expoDb } from "../src/data/expoDb";
import { listPayslips, type Payslip } from "../src/data/repository";

const gbp = (pence: number) =>
  "£" + (pence / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function PayslipsScreen() {
  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      try {
        setPayslips(listPayslips(expoDb));
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not read stored payslips.");
      }
    }, []),
  );

  const totalGross = payslips.reduce((sum, p) => sum + p.grossPence, 0);
  const totalNet = payslips.reduce((sum, p) => sum + (p.netPence ?? 0), 0);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? (
        <View style={styles.card}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : null}

      {payslips.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.title}>No payslips yet</Text>
          <Text style={styles.muted}>
            Use the Import tab to add one. Everything stays on this device.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.title}>{payslips.length} payslip{payslips.length === 1 ? "" : "s"}</Text>
            <Row label="Gross total" value={gbp(totalGross)} />
            <Row label="Net total" value={gbp(totalNet)} />
          </View>

          {payslips.map((p) => (
            <View key={p.id} style={styles.card}>
              <Row label={p.payDate} value={gbp(p.grossPence)} bold />
              <Text style={styles.muted}>
                {p.taxYear} · {p.lines.length} lines · net {p.netPence !== null ? gbp(p.netPence) : "unknown"}
              </Text>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.bold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f6f7f9" },
  content: { padding: 20, paddingBottom: 48, gap: 12 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#e3e6eb",
    gap: 6,
  },
  title: { fontSize: 16, fontWeight: "700", color: "#11151c" },
  muted: { fontSize: 13, color: "#6b7383" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  rowLabel: { fontSize: 15, color: "#3a4250" },
  rowValue: { fontSize: 15, color: "#11151c", fontVariant: ["tabular-nums"] },
  bold: { fontWeight: "700", fontSize: 16 },
  error: { fontSize: 14, color: "#a12b2b" },
});
