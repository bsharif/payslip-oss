import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { expoDb } from "../src/data/expoDb";
import { readPickedBytes } from "../src/import/readFile";
import { saveParsedPayslip } from "../src/import/persist";
import { extractPdfText } from "../src/pdf";
import { parsePayslipText, type ParsedPayslip } from "../src/parse/payslip";
import { Button, Card, money, Row, SectionLabel } from "../src/ui/components";
import { color, radius, space, type } from "../src/ui/theme";

type Stage = "idle" | "reading" | "review" | "saving";

export default function ImportScreen() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("idle");
  const [parsed, setParsed] = useState<ParsedPayslip | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function pick() {
    setError(null);
    setParsed(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset) return;
      setFileName(asset.name ?? "payslip.pdf");
      setStage("reading");

      const bytes = await readPickedBytes(asset);
      const extracted = extractPdfText(bytes);

      if (extracted.encrypted) {
        setError("That PDF is encrypted, so its text cannot be read. Try the version from your payroll portal.");
        setStage("idle");
        return;
      }

      const next = parsePayslipText(extracted.text);
      setParsed(next);
      setStage("review");
      if (!next.grossPence) {
        setError("No gross pay found. This payslip layout is not recognised yet.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
      setStage("idle");
    }
  }

  function save() {
    if (!parsed?.grossPence) return;
    setStage("saving");
    try {
      saveParsedPayslip(expoDb, parsed);
      setParsed(null);
      setStage("idle");
      setFileName("");
      router.push("/payslips");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
      setStage("review");
    }
  }

  const busy = stage === "reading" || stage === "saving";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>On device</Text>
        </View>
        <Text style={styles.title}>Import a payslip PDF</Text>
        <Text style={styles.body}>
          Text is read on this device. Nothing is uploaded, and the file is never sent anywhere.
        </Text>
        {busy ? (
          <View style={styles.loading}>
            <ActivityIndicator color={color.accent} />
            <Text style={styles.body}>{stage === "reading" ? "Reading…" : "Saving…"}</Text>
          </View>
        ) : (
          <Button label={fileName ? "Choose a different PDF" : "Choose PDF"} onPress={pick} />
        )}
        {fileName ? <Text style={styles.fileName}>{fileName}</Text> : null}
      </Card>

      {error ? (
        <Card tone="warn">
          <Text style={styles.errorText}>{error}</Text>
        </Card>
      ) : null}

      {parsed ? (
        <>
          <SectionLabel>Found on this payslip</SectionLabel>
          <Card>
            <View style={styles.totals}>
              <View style={styles.totalCell}>
                <Text style={styles.totalLabel}>Gross</Text>
                <Text style={styles.totalValue}>
                  {parsed.grossPence !== null ? money(parsed.grossPence) : "—"}
                </Text>
              </View>
              <View style={styles.totalDivider} />
              <View style={styles.totalCell}>
                <Text style={styles.totalLabel}>Net</Text>
                <Text style={[styles.totalValue, { color: color.keep }]}>
                  {parsed.netPence !== null ? money(parsed.netPence) : "—"}
                </Text>
              </View>
            </View>

            <Row label="Pay date" value={parsed.payDate ?? "not found"} />
            <Row
              label="Period"
              value={
                parsed.periodStart || parsed.periodEnd
                  ? `${parsed.periodStart ?? "?"} → ${parsed.periodEnd ?? "?"}`
                  : "not found"
              }
            />
            <Row label="Confidence" value={`${Math.round(parsed.confidence * 100)}%`} />

            {parsed.warnings.map((w) => (
              <Text key={w} style={styles.warning}>
                • {w}
              </Text>
            ))}
          </Card>

          <SectionLabel>{parsed.lines.length} lines read</SectionLabel>
          <Card>
            {parsed.lines.map((line, i) => (
              <View key={`${line.rawLabel}-${i}`} style={styles.lineRow}>
                <View style={styles.lineLeft}>
                  <Text style={styles.lineLabel}>{line.rawLabel}</Text>
                  <Text style={styles.lineSub}>{line.canonical}</Text>
                </View>
                <Text style={[styles.lineAmount, line.kind === "deduction" && { color: color.spend }]}>
                  {money(line.amountPence)}
                </Text>
              </View>
            ))}
          </Card>

          <View style={styles.actions}>
            <Button
              label={stage === "saving" ? "Saving…" : "Save payslip"}
              onPress={save}
              disabled={!parsed.grossPence || stage === "saving"}
            />
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingBottom: 56, gap: space.md },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: color.keepSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgeText: { ...type.tiny, color: color.keep, fontWeight: "700" },
  title: { ...type.title, color: color.ink, marginTop: 2 },
  body: { ...type.small, color: color.body, lineHeight: 19 },
  loading: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  fileName: { ...type.tiny, color: color.muted },
  errorText: { ...type.body, color: color.warn, lineHeight: 20 },
  totals: { flexDirection: "row", alignItems: "center", marginBottom: space.sm },
  totalCell: { flex: 1, gap: 2 },
  totalDivider: { width: StyleSheet.hairlineWidth, height: 38, backgroundColor: color.line, marginHorizontal: space.md },
  totalLabel: { ...type.tiny, color: color.muted, textTransform: "uppercase", letterSpacing: 0.6 },
  totalValue: { fontSize: 26, fontWeight: "700", color: color.ink, letterSpacing: -0.6, fontVariant: ["tabular-nums"] },
  warning: { ...type.tiny, color: color.warn, lineHeight: 18 },
  lineRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7 },
  lineLeft: { flex: 1, paddingRight: space.md },
  lineLabel: { ...type.bodyStrong, color: color.ink },
  lineSub: { ...type.tiny, color: color.muted, marginTop: 1 },
  lineAmount: { ...type.bodyStrong, ...type.number, color: color.ink },
  actions: { marginTop: space.lg },
});
