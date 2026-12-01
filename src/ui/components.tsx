import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { color, radius, shadow, space, type } from "./theme";

export const money = (n: number, dp = 2) =>
  "£" + n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });

export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

export function Card({
  children,
  style,
  tone = "plain",
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: "plain" | "accent" | "keep" | "warn";
}) {
  return <View style={[styles.card, tone !== "plain" && toneStyles[tone], style]}>{children}</View>;
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.section}>{children}</Text>;
}

export function Row({
  label,
  sub,
  value,
  emphasis,
  valueColor,
}: {
  label: string;
  sub?: string;
  value: string;
  emphasis?: boolean;
  valueColor?: string;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        <Text style={[styles.rowLabel, emphasis && styles.rowStrong]} numberOfLines={1}>
          {label}
        </Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      <Text style={[styles.rowValue, emphasis && styles.rowStrong, valueColor ? { color: valueColor } : null]}>
        {value}
      </Text>
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [styles.segment, active && styles.segmentActive, pressed && styles.pressed]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "quiet";
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        variant === "quiet" && styles.buttonQuiet,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, variant === "quiet" && styles.buttonTextQuiet]}>{label}</Text>
    </Pressable>
  );
}

/** Horizontal proportional bar. Segments that are zero are omitted. */
export function StackedBar({
  segments,
  height = 12,
}: {
  segments: { value: number; color: string }[];
  height?: number;
}) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  return (
    <View style={[styles.bar, { height, borderRadius: height / 2 }]}>
      {total <= 0 ? null : (
        segments
          .filter((s) => s.value > 0)
          .map((s, i) => (
            <View
              key={i}
              style={{
                flex: s.value / total,
                backgroundColor: s.color,
                borderTopLeftRadius: i === 0 ? height / 2 : 0,
                borderBottomLeftRadius: i === 0 ? height / 2 : 0,
              }}
            />
          ))
      )}
    </View>
  );
}

export function Legend({ items }: { items: { label: string; value: string; color: string }[] }) {
  return (
    <View style={styles.legend}>
      {items.map((i) => (
        <View key={i.label} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: i.color }]} />
          <Text style={styles.legendLabel}>{i.label}</Text>
          <Text style={styles.legendValue}>{i.value}</Text>
        </View>
      ))}
    </View>
  );
}

/** A tiny track showing one deduction as a share of gross. */
export function MiniBar({ fraction, color: barColor }: { fraction: number; color: string }) {
  const pct = Math.max(0, Math.min(1, fraction));
  return (
    <View style={styles.miniTrack}>
      <View style={[styles.miniFill, { width: `${pct * 100}%`, backgroundColor: barColor }]} />
    </View>
  );
}

const toneStyles: Record<"accent" | "keep" | "warn", ViewStyle> = {
  accent: { backgroundColor: color.accentSoft, borderColor: "#D3E0FD" },
  keep: { backgroundColor: color.keepSoft, borderColor: "#CBEAE0" },
  warn: { backgroundColor: color.warnSoft, borderColor: "#F3DFBE" },
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  card: {
    backgroundColor: color.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    padding: space.lg,
    gap: space.sm,
    ...shadow.card,
  },
  section: {
    ...type.section,
    color: color.muted,
    marginBottom: space.sm,
    marginTop: space.lg,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  rowLeft: { flex: 1, paddingRight: space.md },
  rowLabel: { ...type.body, color: color.body },
  rowSub: { ...type.tiny, color: color.muted, marginTop: 1 },
  rowValue: { ...type.body, ...type.number, color: color.ink },
  rowStrong: { fontWeight: "700", fontSize: 16, color: color.ink },
  chip: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#D8DFEA",
  },
  chipActive: { backgroundColor: color.ink, borderColor: color.ink },
  chipText: { fontSize: 14, fontWeight: "600", color: color.body },
  chipTextActive: { color: "#fff" },
  segmented: {
    flexDirection: "row",
    backgroundColor: "#E9EDF4",
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  segment: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.pill },
  segmentActive: { backgroundColor: color.card, ...shadow.card },
  segmentText: { fontSize: 14, fontWeight: "600", color: color.muted },
  segmentTextActive: { color: color.ink },
  button: {
    backgroundColor: color.accent,
    borderRadius: radius.md,
    paddingVertical: 15,
    alignItems: "center",
  },
  buttonQuiet: { backgroundColor: color.accentSoft },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  buttonTextQuiet: { color: color.accent },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.4 },
  bar: { flexDirection: "row", overflow: "hidden", backgroundColor: "#EDF0F5" },
  legend: { gap: 8, marginTop: space.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  legendLabel: { ...type.small, color: color.body, flex: 1 },
  legendValue: { ...type.small, ...type.number, color: color.ink, fontWeight: "600" },
  miniTrack: { height: 5, borderRadius: 3, backgroundColor: "#EDF0F5", overflow: "hidden", marginTop: 6 },
  miniFill: { height: "100%", borderRadius: 3 },
});
