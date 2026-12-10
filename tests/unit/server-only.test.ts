import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The secret-key client and the session helpers must never reach the browser bundle.
// `import "server-only"` makes `next build` fail if a client component imports them;
// this test keeps the marker in place and catches direct imports from "use client" files.
const root = join(__dirname, "..", "..");
const serverOnlyModules = [
    "src/lib/supabase/admin.ts",
    "src/lib/supabase/server.ts",
    "src/lib/auth/session.ts",
    "src/lib/auth/permissions.ts",
    "src/lib/auth/sign-in.ts",
    "src/lib/auth/account.ts",
    "src/lib/email.ts",
    "src/lib/contact.ts",
    "src/lib/finance/file-storage.ts",
];

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sourceFiles(path);
        return /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
}

describe("server-only modules", () => {
    it.each(serverOnlyModules)("%s imports server-only first", (file) => {
        const source = readFileSync(join(root, file), "utf8");
        expect(source.trimStart().startsWith('import "server-only";')).toBe(
            true,
        );
    });

    const clientFiles = sourceFiles(join(root, "src")).filter((path) =>
        /^\s*["']use client["']/.test(readFileSync(path, "utf8")),
    );

    it.each(clientFiles.map((p) => [relative(root, p)]))(
        "%s does not import a server-only module",
        (file) => {
            const source = readFileSync(join(root, file), "utf8");
            expect(source).not.toMatch(
                /@\/lib\/(supabase\/(admin|server)|auth\/)/,
            );
        },
    );

    it("the secret key is never exposed as a NEXT_PUBLIC_ variable", () => {
        for (const path of sourceFiles(join(root, "src"))) {
            expect(readFileSync(path, "utf8")).not.toMatch(
                /NEXT_PUBLIC_[A-Z_]*SECRET/,
            );
        }
    });
});
