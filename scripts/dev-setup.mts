// One command to get a machine ready for development, after `pnpm install`:
//   pnpm dev:setup [--force-env] [--no-browser]
// Checks Node and Docker, creates supabase/.env (placeholder Google values), starts Supabase
// local (migrations + fake seed on the first start), writes .env.local from it and installs
// the Playwright browser. Safe to run again: each step is skipped when already done.
// Supabase local only: it never reads or writes staging or production. macOS and Linux;
// Windows developers run it inside WSL2 (docs/guides/development.md).
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { localEnvFile, readSupabaseLocal } from "./supabase-local.mts";

const args = new Set(process.argv.slice(2));
const forceEnv = args.has("--force-env");
const skipBrowser = args.has("--no-browser");

const step = (text: string) => console.log(`\n▶ ${text}`);
const ok = (text: string) => console.log(`  ✓ ${text}`);
function fail(text: string): never {
    console.error(`  ✗ ${text}`);
    process.exit(1);
}
/** Runs a command with its output shown; true when it succeeded. */
const run = (cmd: string, cmdArgs: string[]) =>
    spawnSync(cmd, cmdArgs, { stdio: "inherit" }).status === 0;

if (process.platform === "win32") {
    fail(
        "Windows is not supported directly: open the repo inside WSL2 (Ubuntu) and run `pnpm dev:setup` there. See docs/guides/development.md, section 1.",
    );
}
const isWsl =
    process.platform === "linux" &&
    existsSync("/proc/version") &&
    /microsoft/i.test(readFileSync("/proc/version", "utf8"));

// 1. Node 26 (README: requirements).
step("Node.js");
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 26) {
    fail(
        `Node ${process.versions.node} found; this repo needs Node 26 or newer.`,
    );
}
ok(`Node ${process.versions.node}`);

// 2. Docker must be running: Supabase local lives in containers.
step("Docker");
const docker = spawnSync("docker", ["info"], { stdio: "ignore" });
if (docker.error || docker.status !== 0) {
    fail(
        docker.error
            ? "Docker is not installed. Install Docker Desktop (macOS, Windows + WSL2) or Docker Engine (Linux)."
            : isWsl
              ? "Docker is not reachable from WSL: start Docker Desktop and turn on Settings → Resources → WSL integration for this distribution."
              : process.platform === "linux"
                ? "Docker is not running or needs sudo: `sudo systemctl start docker`, and `sudo usermod -aG docker $USER` then sign out and in."
                : "Docker is not running: start Docker Desktop.",
    );
}
ok("Docker is running");

// 3. supabase/.env: Supabase local reads the Google OAuth client from it at start. Placeholder
// values are enough to start; real ones are only needed to try Google sign-in locally.
step("supabase/.env");
if (existsSync("supabase/.env")) {
    ok("already there (kept as is)");
} else {
    copyFileSync("supabase/.env.example", "supabase/.env");
    const text = readFileSync("supabase/.env", "utf8")
        .replace(
            /^SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=$/m,
            "SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=placeholder-not-for-google-sign-in",
        )
        .replace(
            /^SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=$/m,
            "SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=placeholder",
        );
    writeFileSync("supabase/.env", text);
    ok(
        "created with placeholder Google values (email sign-in works; Google sign-in needs real ones)",
    );
}

// 4. Supabase local. The first start downloads the images (a few minutes), applies every
// migration and loads fake-data/seed/.
step("Supabase local");
let local = readSupabaseLocal();
if (local) {
    ok("already running (its data is kept)");
} else {
    console.log(
        "  Starting… the first time downloads Docker images and takes a few minutes.",
    );
    if (!run("pnpm", ["exec", "supabase", "start"])) {
        fail(
            "`supabase start` failed. Another Supabase local may hold ports 54321-54324: run `pnpm db:stop` in that folder, then try again.",
        );
    }
    local = readSupabaseLocal();
    if (!local) fail("Supabase local started but `supabase status` fails.");
    ok("started with migrations and fake data");
}

// 5. .env.local from Supabase local. An existing file is kept when it already points at this
// Supabase local; otherwise --force-env replaces it.
step(".env.local");
const wanted = localEnvFile(local);
if (!existsSync(".env.local")) {
    writeFileSync(".env.local", wanted);
    ok("written from Supabase local");
} else {
    const current = readFileSync(".env.local", "utf8");
    const upToDate =
        current.includes(`NEXT_PUBLIC_SUPABASE_URL=${local.apiUrl}`) &&
        current.includes(
            `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${local.publishableKey}`,
        ) &&
        current.includes(`SUPABASE_SECRET_KEY=${local.secretKey}`);
    if (upToDate) {
        ok("already matches Supabase local (kept as is)");
    } else if (forceEnv) {
        writeFileSync(".env.local", wanted);
        ok("replaced with the values of Supabase local (--force-env)");
    } else {
        fail(
            ".env.local exists but does not match Supabase local. Run `pnpm dev:setup --force-env` to replace it.",
        );
    }
}

// 6. Chromium for Playwright (e2e and pnpm check:ui). On Linux and WSL the system libraries
// need sudo, so that part is only suggested.
step("Playwright browser");
if (skipBrowser) {
    ok("skipped (--no-browser)");
} else if (run("pnpm", ["exec", "playwright", "install", "chromium"])) {
    ok("Chromium installed");
    if (process.platform === "linux") {
        console.log(
            "  If e2e later reports missing libraries: `pnpm exec playwright install-deps chromium` (asks for sudo).",
        );
    }
} else {
    console.warn(
        "  ! Could not install Chromium; run `pnpm exec playwright install chromium` later (needed for e2e and check:ui).",
    );
}

console.log(`
Ready. Next:
  pnpm dev                     http://localhost:3000
  Sign in at /admin/login with a fake account, e.g. sysadmin@vision-fake.test;
  the 6-digit code is in Mailpit: ${local.mailpitUrl}
  Accounts and roles: fake-data/README.md · Studio: http://127.0.0.1:54323
`);
