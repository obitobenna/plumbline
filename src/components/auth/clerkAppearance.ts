/**
 * Clerk appearance for Plumbline.
 *
 * Clerk derives hover/active shades from its colour variables, which only
 * works with concrete colour values — CSS variables leave buttons blank. So
 * each theme gets its own literal palette (mirroring globals.css), and the
 * themed components in ./ClerkThemed.tsx pick one from the active theme.
 */

const shared = {
  fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
  borderRadius: "8px",
} as const;

export const clerkBaseAppearance = { variables: shared } as const;

const dark = {
  ...shared,
  colorPrimary: "#8b5cf6",
  colorPrimaryForeground: "#ffffff",
  colorBackground: "#121a27",
  colorForeground: "#f5f7fa",
  colorMutedForeground: "#98a4b5",
  colorMuted: "#172131",
  colorInput: "#080b12",
  colorInputForeground: "#f5f7fa",
  colorNeutral: "#f5f7fa",
  colorBorder: "rgba(255, 255, 255, 0.11)",
  colorRing: "#8b5cf6",
  colorDanger: "#f06b78",
  colorSuccess: "#22c58b",
  colorWarning: "#f4b860",
  colorShadow: "#000000",
} as const;

const light = {
  ...shared,
  colorPrimary: "#7c4df0",
  colorPrimaryForeground: "#ffffff",
  colorBackground: "#ffffff",
  colorForeground: "#0b1220",
  colorMutedForeground: "#667085",
  colorMuted: "#eef1f5",
  colorInput: "#f5f6f8",
  colorInputForeground: "#0b1220",
  colorNeutral: "#0b1220",
  colorBorder: "rgba(15, 23, 42, 0.12)",
  colorRing: "#7c4df0",
  colorDanger: "#d1364a",
  colorSuccess: "#0e8a5f",
  colorWarning: "#b26b00",
  colorShadow: "#101828",
} as const;

export function clerkAppearanceFor(theme: "light" | "dark") {
  return { variables: theme === "light" ? light : dark };
}
