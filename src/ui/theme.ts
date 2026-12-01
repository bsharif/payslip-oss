/**
 * Design tokens.
 *
 * One place for colour, type, space and elevation so screens stay consistent.
 * Palette is deliberately "financial" rather than clinical: a deep ink for
 * figures, a calm blue for structure, green only for money you keep.
 */

export const color = {
  ink: "#0B1220",
  inkSoft: "#1E293B",
  body: "#475569",
  muted: "#7C8798",
  line: "#E5E9F0",
  bg: "#F4F6FA",
  card: "#FFFFFF",
  accent: "#2F6FED",
  accentSoft: "#EAF0FE",
  keep: "#0B8F62",
  keepSoft: "#E7F5EF",
  spend: "#C23B3B",
  spendSoft: "#FBEAEA",
  warn: "#A15C00",
  warnSoft: "#FDF3E3",
} as const;

/** Sequential ramp for tax bands, light to dark by rate. */
export const bandRamp = ["#2F6FED", "#5B8DEF", "#8FB2F7", "#BDD1FB", "#DCE7FD"] as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

export const type = {
  hero: { fontSize: 44, fontWeight: "700", letterSpacing: -1.4 },
  title: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
  section: { fontSize: 13, fontWeight: "700", letterSpacing: 0.7, textTransform: "uppercase" },
  body: { fontSize: 15, fontWeight: "400" },
  bodyStrong: { fontSize: 15, fontWeight: "600" },
  small: { fontSize: 13, fontWeight: "400" },
  tiny: { fontSize: 12, fontWeight: "500" },
  number: { fontVariant: ["tabular-nums"] },
} as const;

export const shadow = {
  card: {
    shadowColor: "#0B1220",
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
} as const;
