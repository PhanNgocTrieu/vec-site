import { defineConfig, devices } from "@playwright/test";
import { readSupabaseLocal } from "./scripts/supabase-local.mts";

// Supabase local values for the tests and the dev server (never staging/production).
const local = readSupabaseLocal();
if (local) {
    process.env.SUPABASE_URL ??= local.apiUrl;
    process.env.SUPABASE_PUBLISHABLE_KEY ??= local.publishableKey;
    process.env.SUPABASE_SECRET_KEY ??= local.secretKey;
    process.env.MAILPIT_URL ??= local.mailpitUrl;
} else {
    console.warn(
        "Supabase local is not running (pnpm db:start); tests that need it are skipped.",
    );
}

const port = Number(process.env.E2E_PORT ?? 3000);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
    testDir: "tests/e2e",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    reporter: process.env.CI ? "github" : "list",
    use: {
        baseURL,
        trace: "on-first-retry",
    },
    // *.exclusive.spec.ts change shared seeded accounts for a moment: they run alone,
    // after every other test has finished.
    projects: [
        // Once before the others: see tests/e2e/contact.setup.ts.
        { name: "setup", testMatch: /\.setup\.ts$/ },
        {
            name: "desktop",
            use: { ...devices["Desktop Chrome"] },
            testIgnore: /\.exclusive\.spec\.ts$/,
            dependencies: ["setup"],
        },
        {
            name: "mobile",
            use: { ...devices["Pixel 7"] },
            testIgnore: /\.exclusive\.spec\.ts$/,
            dependencies: ["setup"],
        },
        {
            name: "exclusive",
            use: { ...devices["Desktop Chrome"] },
            testMatch: /\.exclusive\.spec\.ts$/,
            dependencies: ["desktop", "mobile"],
            // One at a time: several of them change the same seeded rows (group leads).
            workers: 1,
        },
    ],
    webServer: {
        command: process.env.CI
            ? `pnpm start --port ${port}`
            : `pnpm dev --port ${port}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
            NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_URL ?? "",
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
                process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
        },
    },
});
