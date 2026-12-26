/**
 * Brand colours for places that cannot read CSS variables (generated icons and images).
 * Must match src/styles/tokens.css.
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

/** Org chart boxes (`--org-*` in tokens.css), for the chart image. */
export const orgColors = {
    gold: "#856404",
    red: "#9b1c2c",
    blue: "#1d4ed8",
    green: "#2b7420",
    teal: "#0f766e",
    brown: "#92400e",
    pink: "#9d174d",
    purple: "#6d5a86",
    slate: "#56657a",
    alert: "#c02a1a",
    sky: "#24639a",
} as const;
