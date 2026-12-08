// Text report of one or more pages (problems + accessibility tree), so the UI can be
// checked without reading screenshots. Supabase local only, signed in as a fake account.
// Usage: pnpm check:ui <path> [<path>...] [--as <fakeUsers key>] [--mobile] [--full] [--screenshot]
// Exits 1 when a problem is found (horizontal scroll, cut-off text, axe serious/critical,
// console error, HTTP 4xx/5xx).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        as: { type: "string" },
        mobile: { type: "boolean", default: false },
        full: { type: "boolean", default: false },
        screenshot: { type: "boolean", default: false },
    },
});

if (!positionals.length || positionals.some((p) => !p.startsWith("/"))) {
    console.error(
        "Usage: pnpm check:ui <path> [<path>...] [--as secretary] [--mobile] [--full] [--screenshot]",
    );
    process.exit(2);
}

const report = join(tmpdir(), `vec-ui-check-${process.pid}.txt`);
rmSync(report, { force: true });

const run = spawnSync(
    "pnpm",
    [
        "-s",
        "exec",
        "playwright",
        "test",
        "-c",
        "playwright.inspect.config.ts",
        "--project",
        values.mobile ? "mobile" : "desktop",
    ],
    {
        encoding: "utf8",
        env: {
            ...process.env,
            UI_PATHS: positionals.join("\n"),
            UI_AS: values.as ?? "",
            UI_REPORT: report,
            UI_MAX_LINES: values.full ? "100000" : "80",
            UI_SCREENSHOT: values.screenshot ? "1" : "0",
        },
    },
);

if (existsSync(report)) {
    const text = readFileSync(report, "utf8");
    process.stdout.write(text);
    rmSync(report, { force: true });
    if (run.status !== 0) {
        console.error(run.stdout.slice(-2000), run.stderr.slice(-2000));
        process.exit(1);
    }
    process.exit(/problem\(s\) found\.\n$/.test(text) ? 1 : 0);
}
console.error(run.stdout.slice(-3000), run.stderr.slice(-3000));
process.exit(1);
