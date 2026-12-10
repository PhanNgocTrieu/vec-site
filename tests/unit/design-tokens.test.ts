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

describe("design tokens", () => {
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
