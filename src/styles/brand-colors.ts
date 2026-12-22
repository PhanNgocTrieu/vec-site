/**
 * Brand colours for places that cannot read CSS variables (generated icons and images).
 * Must match src/styles/tokens.css: tests/unit/design-tokens.test.ts checks this.
 */
export const brandColors = {
    navy: "#1b2a4e",
    gold: "#e0a326",
    goldText: "#8a6314",
    onDark: "#ffffff",
} as const;

/** Admin text, lines and soft fill (`admin-theme` in tokens.css), for the program sheet image. */
export const adminColors = {
    ink: "#121826",
    inkMuted: "#4a5468",
    line: "#dde2ee",
    surfaceMuted: "#eceff6",
} as const;

/** The org chart palette (--org-1 … --org-6 in tokens.css, plan D28), in order. */
export const orgColors = [
    "#8a6314",
    "#1b2a4e",
    "#0f766e",
    "#9f1239",
    "#6d28d9",
    "#1d4ed8",
] as const;
