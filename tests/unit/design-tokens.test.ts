import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { brandColors, orgColors } from "@/styles/brand-colors";

const root = join(__dirname, "..", "..");
const tokensCss = readFileSync(join(root, "src/styles/tokens.css"), "utf8");

function cssVar(name: string): string | undefined {
    return tokensCss.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
}

// Files allowed to contain raw colour values: the token sources and static icon assets.
const ALLOWED = new Set([
    "src/styles/tokens.css",
    "src/styles/brand-colors.ts",
    "src/app/icon.svg",
]);
const RAW_COLOUR =
    /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/;

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sourceFiles(path);
        return /\.(tsx?|css|svg)$/.test(name) ? [path] : [];
    });
}

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

/** A token's #rrggbb value, following var() references inside tokens.css. */
function hexOf(name: string): string {
    const value = cssVar(name);
    const ref = value?.match(/^var\(--([\w-]+)\)$/);
    if (ref) return hexOf(ref[1]);
    if (!value || !/^#[0-9a-f]{6}$/i.test(value)) {
        throw new Error(`--${name} is not a #rrggbb colour: ${value}`);
    }
    return value;
}

// Text / background pairs of the interface (specs/ui-system/foundations.md): >= 4.5:1.
const TEXT_PAIRS: [string, string][] = [
    ["ink", "canvas"],
    ["ink", "surface"],
    ["ink", "surface-muted"],
    ["ink-muted", "canvas"],
    ["ink-muted", "surface"],
    ["ink-muted", "surface-muted"],
    ["navy", "canvas"],
    ["navy", "surface-muted"],
    ["gold-text", "surface"],
    ["gold-text", "canvas"],
    ["gold-text", "gold-soft"],
    ["navy", "gold"],
    ["navy", "gold-soft"],
    ["surface", "navy"],
    ["surface", "navy-strong"],
    ["success-fg", "success-bg"],
    ["warning-fg", "warning-bg"],
    ["danger-fg", "danger-bg"],
    ["danger-fg", "surface"],
    ["info-fg", "info-bg"],
    ["neutral-fg", "neutral-bg"],
    ...[1, 2, 3, 4, 5, 6].map((i): [string, string] => [
        "surface",
        `accent-${i}`,
    ]),
];

describe("design tokens", () => {
    it.each(TEXT_PAIRS)(
        "--%s on --%s reaches 4.5:1 (WCAG AA)",
        (text, background) => {
            expect(
                contrast(hexOf(text), hexOf(background)),
            ).toBeGreaterThanOrEqual(4.5);
        },
    );

    it.each([
        ["brand-navy", brandColors.navy],
        ["brand-gold", brandColors.gold],
        ["brand-gold-text", brandColors.goldText],
        ["brand-on-dark", brandColors.onDark],
    ])("brand-colors.ts matches --%s in tokens.css", (name, value) => {
        expect(cssVar(name)?.toLowerCase()).toBe(value.toLowerCase());
    });

    it.each(orgColors.map((value, i) => [`org-${i + 1}`, value]))(
        "brand-colors.ts matches --%s in tokens.css (org chart, plan D28)",
        (name, value) => {
            expect(cssVar(name)?.toLowerCase()).toBe(value.toLowerCase());
        },
    );

    it("logo colours (brand-*) only in the logo and generated images (010 plan D2)", () => {
        const logoFiles = new Set([
            "src/app/globals.css",
            "src/components/brand/Logo.tsx",
        ]);
        const offenders = sourceFiles(join(root, "src"))
            .map((file) => relative(root, file))
            .filter((file) => !ALLOWED.has(file) && !logoFiles.has(file))
            .filter((file) =>
                /brand-(navy|gold|on-dark)/.test(
                    readFileSync(join(root, file), "utf8"),
                ),
            );
        expect(offenders).toEqual([]);
    });

    it("no raw colour values outside the token files", () => {
        const offenders = sourceFiles(join(root, "src"))
            .map((file) => relative(root, file))
            .filter((file) => !ALLOWED.has(file))
            .filter((file) =>
                RAW_COLOUR.test(readFileSync(join(root, file), "utf8")),
            );
        expect(offenders).toEqual([]);
    });
});
