import { Platform, StyleSheet } from "react-native";

export const colors = {
  navy: "#003969",
  navyDeep: "#002B50",
  navyInk: "#001B33",
  blue: "#005EB8",
  blueDark: "#004A93",
  pale: "#E6F0FA",
  tint: "#F4F8FC",
  paper: "#F7F9FB",
  white: "#FFFFFF",
  grey: "#58595B",
  greyLight: "#8A8D90",
  line: "#D8E2EC",
  red: "#B02727",
  redPale: "#FBECEC",
  amber: "#8A5A00",
  amberPale: "#FFF5DF",
  green: "#1D6B45",
  greenPale: "#E7F4EC",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

const systemFont = Platform.select({
  ios: "System",
  android: "Roboto",
  default: "system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
});

export const typography = {
  font: systemFont,
  display: { fontSize: 32, lineHeight: 38, fontWeight: "700" as const, letterSpacing: -0.6 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "700" as const, letterSpacing: -0.3 },
  subtitle: { fontSize: 18, lineHeight: 24, fontWeight: "600" as const },
  body: { fontSize: 16, lineHeight: 23 },
  bodySmall: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "600" as const },
  caption: { fontSize: 12, lineHeight: 17 },
} as const;

export const radius = 3;

export const globalStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
  },
});
