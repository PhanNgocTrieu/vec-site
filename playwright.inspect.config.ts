import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// Config for `pnpm check:ui` (scripts/check-ui.mts): same server and Supabase local as
// the e2e tests, but runs only the text report in tests/ui-inspect/.
export default defineConfig({
    ...base,
    testDir: "tests/ui-inspect",
    fullyParallel: false,
    retries: 0,
    reporter: "null",
    outputDir: "test-results/ui-inspect/output",
    projects: [
        { name: "desktop", use: { ...devices["Desktop Chrome"] } },
        { name: "mobile", use: { ...devices["Pixel 7"] } },
    ],
});
