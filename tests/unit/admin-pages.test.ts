import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Admin pages read the session and the user's language per request. Under Cache Components
// each page segment must opt out of instant-navigation validation, or the dev server reports
// "uncached data during prerendering" on every request (see plan section 9, S3.1).
const root = join(__dirname, "..", "..");
const adminDir = join(root, "src/app/(admin)/admin");

function pages(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return pages(path);
        return /^(page|layout)\.tsx$/.test(name) ? [path] : [];
    });
}

describe("admin pages", () => {
    it.each(pages(adminDir).map((p) => [relative(root, p)]))(
        "%s exports instant = false",
        (file) => {
            const source = readFileSync(join(root, file), "utf8");
            expect(source).toMatch(/export const instant = false;/);
        },
    );
});
