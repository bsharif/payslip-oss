import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { expoDb } from "../src/data/expoDb";
import { saveParsedPayslip } from "../src/import/persist";
import { extractPdfText } from "../src/pdf";
import { parsePayslipText, type ParsedPayslip } from "../src/parse/payslip";

const gbp = (pence: number) =>
  "£" + (pence / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Stage = "idle" | "reading" | "review" | "saving";

export default function ImportScreen() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("idle");
  const [parsed, setParsed] = useState<ParsedPayslip | null>(null);
  const [fileName, setFileName] = useState<string>("");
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

      const file = new File(asset.uri);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const extracted = extractPdfText(bytes);

      if (extracted.encrypted) {
        setError("That PDF is encrypted, so its text cannot be read. Try the version from your payroll portal.");
        setStage("idle");
        return;
      }

      const result_ = parsePayslipText(extracted.text);
      setParsed(result_);
      setStage("review");

      if (!result_.grossPence) {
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
      router.push("/payslips");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
      setStage("review");
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Import a payslip</Text>
        <Text style={styles.muted}>
          PDF only. Your payslip is read on this device and never uploaded.
        </Text>
        <Pressable
          onPress={pick}
          disabled={stage === "reading" || stage === "saving"}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          {stage === "reading" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Choose PDF</Text>
          )}
        </Pressable>
        {fileName ? <Text style={styles.fileName}>{fileName}</Text> : null}
      </View>

      {error ? (
        <View style={[styles.card, styles.errorCard]}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {parsed ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Check these numbers</Text>
            <Row label="Gross" value={parsed.grossPence !== null ? gbp(parsed.grossPence) : "not found"} />
            <Row label="Net" value={parsed.netPence !== null ? gbp(parsed.netPence) : "not found"} />
            <Row label="Pay date" value={parsed.payDate ?? "not found"} />
            <Row
              label="Period"
              value={
                parsed.periodStart || parsed.periodEnd
                  ? `${parsed.periodStart ?? "?"} to ${parsed.periodEnd ?? "?"}`
                  : "not found"
              }
            />
            <Row label="Confidence" value={`${Math.round(parsed.confidence * 100)}%`} />
            {parsed.warnings.map((w) => (
              <Text key={w} style={styles.warning}>
                • {w}
              </Text>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Lines read ({parsed.lines.length})</Text>
            {parsed.lines.map((line, i) => (
              <View key={`${line.rawLabel}-${i}`} style={styles.lineRow}>
                <View style={styles.lineLeft}>
                  <Text style={styles.lineLabel}>{line.rawLabel}</Text>
                  <Text style={styles.muted}>{line.canonical}</Text>
                </View>
                <Text style={[styles.lineAmount, line.kind === "deduction" && styles.deduction]}>
                  {gbp(line.amountPence)}
                </Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={save}
            disabled={!parsed.grossPence || stage === "saving"}
            style={({ pressed }) => [
              styles.button,
              styles.saveButton,
              (!parsed.grossPence || stage === "saving") && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.buttonText}>
              {stage === "saving" ? "Saving…" : "Save payslip"}
            </Text>
          </Pressable>
        </>
      ) : null}
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f6f7f9" },
  content: { padding: 20, paddingBottom: 48, gap: 18 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#e3e6eb",
    gap: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#11151c" },
  muted: { fontSize: 13, color: "#6b7383", lineHeight: 18 },
  button: {
    backgroundColor: "#2f6fed",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 6,
  },
  saveButton: { marginTop: 0 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  fileName: { fontSize: 12, color: "#6b7383" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  rowLabel: { fontSize: 15, color: "#3a4250" },
  rowValue: { fontSize: 15, color: "#11151c", fontVariant: ["tabular-nums"] },
  warning: { fontSize: 13, color: "#a15c00", lineHeight: 18 },
  errorCard: { borderColor: "#f0c2c2", backgroundColor: "#fdf3f3" },
  errorText: { fontSize: 14, color: "#a12b2b", lineHeight: 20 },
  lineRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 },
  lineLeft: { flex: 1, paddingRight: 12 },
  lineLabel: { fontSize: 14, color: "#11151c", fontWeight: "500" },
  lineAmount: { fontSize: 14, color: "#11151c", fontVariant: ["tabular-nums"] },
  deduction: { color: "#a12b2b" },
});
