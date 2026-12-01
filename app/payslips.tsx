import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { expoDb } from "../src/data/expoDb";
import { listPayslips, type Payslip } from "../src/data/repository";
import { Button, Card, money, Row, SectionLabel } from "../src/ui/components";
import { color, radius, space, type } from "../src/ui/theme";

export default function PayslipsScreen() {
  const router = useRouter();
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
        <Card tone="warn">
          <Text style={styles.error}>{error}</Text>
        </Card>
      ) : null}

      {payslips.length === 0 ? (
        <Card>
          <Text style={styles.title}>No payslips yet</Text>
          <Text style={styles.body}>
            Import one from the Import tab. Everything stays on this device.
          </Text>
          <View style={styles.cta}>
            <Button label="Import a payslip" onPress={() => router.push("/import")} />
          </View>
        </Card>
      ) : (
        <>
          <Card>
            <Text style={styles.count}>
              {payslips.length} payslip{payslips.length === 1 ? "" : "s"}
            </Text>
            <View style={styles.totals}>
              <View style={styles.totalCell}>
                <Text style={styles.totalLabel}>Gross</Text>
                <Text style={styles.totalValue}>{money(totalGross)}</Text>
              </View>
              <View style={styles.totalDivider} />
              <View style={styles.totalCell}>
                <Text style={styles.totalLabel}>Net</Text>
                <Text style={[styles.totalValue, { color: color.keep }]}>{money(totalNet)}</Text>
              </View>
            </View>
          </Card>

          <SectionLabel>History</SectionLabel>
          {payslips.map((p) => (
            <Card key={p.id} style={styles.item}>
              <View style={styles.itemHead}>
                <Text style={styles.itemDate}>{p.payDate}</Text>
                <View style={styles.yearPill}>
                  <Text style={styles.yearText}>{p.taxYear}</Text>
                </View>
              </View>
              <Row label="Gross" value={money(p.grossPence)} />
              <Row label="Net" value={p.netPence !== null ? money(p.netPence) : "unknown"} valueColor={color.keep} />
              <Text style={styles.itemFoot}>{p.lines.length} lines · imported {p.source}</Text>
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingBottom: 56 },
  title: { ...type.title, color: color.ink },
  body: { ...type.small, color: color.body, lineHeight: 19, marginTop: 4 },
  error: { ...type.body, color: color.warn },
  count: { ...type.section, color: color.muted },
  totals: { flexDirection: "row", alignItems: "center", marginTop: space.sm },
  totalCell: { flex: 1, gap: 2 },
  totalDivider: { width: StyleSheet.hairlineWidth, height: 38, backgroundColor: color.line, marginHorizontal: space.md },
  totalLabel: { ...type.tiny, color: color.muted, textTransform: "uppercase", letterSpacing: 0.6 },
  totalValue: { fontSize: 26, fontWeight: "700", color: color.ink, letterSpacing: -0.6, fontVariant: ["tabular-nums"] },
  cta: { marginTop: space.md },
  item: { marginTop: space.md },
  itemHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: space.xs },
  itemDate: { ...type.bodyStrong, color: color.ink, fontSize: 16 },
  yearPill: {
    backgroundColor: color.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  yearText: { ...type.tiny, color: color.accent, fontWeight: "700" },
  itemFoot: { ...type.tiny, color: color.muted, marginTop: space.xs },
});
