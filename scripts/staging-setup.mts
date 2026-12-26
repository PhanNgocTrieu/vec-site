// Prepares staging for a round of testing (docs/guides/staging-testing.md):
//   pnpm staging:setup --testers <file> [--reset [--no-fake-data]] [--deploy] [--env-file <file>] [--yes]
//
// - Without --reset nothing is deleted: the data testers made stays, and the script only adds
//   the accounts in the testers file or updates their position, language and System admin.
//   Run it again whenever a tester changes position or joins.
// - --reset wipes the staging database and rebuilds it from the migrations and the fake data
//   in fake-data/seed/ (start of a round, or cleaning up after one). It asks first.
// - --no-fake-data (with --reset) leaves the rebuilt database empty, for a staging that holds
//   the real member list (import it afterwards with `pnpm import:members`).
// - --deploy runs the "Deploy staging" workflow (needs the GitHub CLI, `gh`).
//
// The testers file holds real emails: keep it out of git (docs/private/ is git-ignored), never
// in the repo. One line per person, fields separated by commas, # starts a comment:
//   email, Full name, position, language, admin
// position: pastoral_team | core_team_leader | deacon | leader | staff; language: vi | en;
// admin (optional): the word "admin" gives the System admin responsibility, "sub-admin" the
// Sub-admin one (manages the system, but not the System admins).
//
// Accounts are created confirmed and without an email: testers sign in with Google (the test
// email service only reaches its owner). Output masks emails. Refuses the production project.
import { spawnSync } from "node:child_process";
import { parseEnv } from "node:util";
import { createInterface } from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/lib/supabase/database.types.ts";
import {
    FULL_NAME_MAX,
    POSITIONS,
    readFileOrNull,
    resolveTarget,
} from "./ops.mts";

const USAGE = `Usage: pnpm staging:setup --testers <file> [--reset [--no-fake-data]] [--deploy] [--env-file <file>] [--yes]

Prepares staging for testers. Default env file: .env.staging.local.
  --testers <file>  accounts to add or update (git-ignored file, e.g. docs/private/staging-testers.txt)
  --reset           wipe staging and load the fake data again (asks first)
  --no-fake-data    with --reset: leave the database empty (for real data)
  --deploy          run the "Deploy staging" workflow afterwards
  --yes             do not ask to type the host name (for scripts)`;

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

// --- Arguments ------------------------------------------------------------------------------
const argv = process.argv.slice(2).filter((a) => a !== "--");
let testersFile: string | undefined;
let envFile = ".env.staging.local";
let reset = false;
let fakeData = true;
let deploy = false;
let yes = false;
for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--reset") reset = true;
    else if (a === "--no-fake-data") fakeData = false;
    else if (a === "--deploy") deploy = true;
    else if (a === "--yes") yes = true;
    else if (a === "--testers") testersFile = argv[++i] ?? fail(USAGE);
    else if (a === "--env-file") envFile = argv[++i] ?? fail(USAGE);
    else fail(`Unknown argument ${a}\n\n${USAGE}`);
}
if (!testersFile && !reset && !deploy) fail(USAGE);
if (!fakeData && !reset) fail("--no-fake-data only goes with --reset.");

// --- Target: staging (or Supabase local to try it), never production ------------------------
const resolved = resolveTarget(envFile, process.env, readFileOrNull);
if (!resolved.ok) fail(resolved.error);
const target = resolved.target;
const envValues = parseEnv(readFileOrNull(envFile) ?? "");
const production = parseEnv(readFileOrNull(".env.production.local") ?? "");
const productionHost = (() => {
    try {
        return new URL(production.SUPABASE_URL ?? "").hostname;
    } catch {
        return null;
    }
})();
if (envValues.PROD_DATABASE_URL || target.host === productionHost)
    fail(`${envFile} points at production: staging:setup never runs there.`);
console.log(
    `Target: ${target.host} (${target.isLocal ? "Supabase local" : "staging"}, from ${target.source})`,
);

const mask = (email: string) => {
    const [user, domain] = email.split("@");
    return `${user.slice(0, 2)}***@${domain}`;
};

// --- Testers file ---------------------------------------------------------------------------
const testerSchema = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    fullName: z.string().trim().min(1).max(FULL_NAME_MAX),
    position: z.enum(POSITIONS),
    locale: z.enum(["vi", "en"]),
    admin: z.enum(["", "admin", "sub-admin"]),
});
type Tester = z.infer<typeof testerSchema>;

const testers: Tester[] = [];
if (testersFile) {
    const text = readFileOrNull(testersFile);
    if (text === null) fail(`Cannot read ${testersFile}.`);
    const problems: string[] = [];
    text.split(/\r?\n/).forEach((raw, i) => {
        const line = raw.replace(/#.*$/, "").trim();
        if (!line) return;
        const [email, fullName, position, locale = "vi", admin = ""] = line
            .split(",")
            .map((s) => s.trim());
        const parsed = testerSchema.safeParse({
            email,
            fullName,
            position,
            locale,
            admin: admin.toLowerCase(),
        });
        if (parsed.success) testers.push(parsed.data);
        else
            problems.push(
                `line ${i + 1}: ${parsed.error.issues.map((x) => x.path.join(".")).join(", ")} not valid`,
            );
    });
    if (problems.length)
        fail(
            `${testersFile} has lines that cannot be read (nothing was changed):\n  ${problems.join("\n  ")}\nExpected: email, Full name, position (${POSITIONS.join(" | ")}), vi | en, [admin | sub-admin]`,
        );
    if (!testers.length) fail(`${testersFile} has no testers.`);
    const emails = testers.map((t) => t.email);
    if (new Set(emails).size !== emails.length)
        fail(`${testersFile} lists an email twice.`);
    if (reset && !testers.some((t) => t.admin === "admin"))
        fail(
            "After --reset nobody could manage users: mark at least one line (yourself) with admin.",
        );
}

// --- Confirm --------------------------------------------------------------------------------
if (!target.isLocal && !yes) {
    if (!process.stdin.isTTY) fail("Not a terminal: add --yes to confirm.");
    const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    const what = reset
        ? `WIPE the staging database and ${fakeData ? "load the fake data again" : "leave it empty"}`
        : "update the tester accounts on staging (no data is deleted)";
    const answer = await rl.question(
        `This will ${what}. Type the host name to go on: `,
    );
    rl.close();
    if (answer.trim() !== target.host) fail("Cancelled: nothing was changed.");
}

const admin = createClient<Database>(target.url, target.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
});

// --- 1. Reset (optional) --------------------------------------------------------------------
if (reset) {
    console.log(
        `\n1. Reset: rebuilding the database from the migrations${fakeData ? " and the fake data" : ", without fake data"}…`,
    );
    const args = target.isLocal
        ? ["exec", "supabase", "db", "reset"]
        : (() => {
              const url = envValues.STAGING_DATABASE_URL;
              if (!url)
                  fail(`${envFile} needs STAGING_DATABASE_URL for --reset.`);
              return [
                  "exec",
                  "supabase",
                  "db",
                  "reset",
                  `--remote=${url}`,
                  "--yes",
              ];
          })();
    if (!fakeData) args.push("--no-seed");
    // A remote reset keeps Storage, and the migrations then fail on buckets that are still
    // there: remove them (with their files) first.
    if (!target.isLocal) {
        const { data: buckets, error } = await admin.storage.listBuckets();
        if (error) fail(`Cannot read the Storage buckets (${error.name}).`);
        for (const { id } of buckets) {
            const emptied = await admin.storage.emptyBucket(id);
            const removed = emptied.error
                ? emptied
                : await admin.storage.deleteBucket(id);
            if (removed.error) fail(`Cannot remove the bucket ${id}.`);
        }
    }
    // The connection string is a secret: it is passed, never printed.
    const run = spawnSync("pnpm", args, {
        stdio: ["ignore", "ignore", "inherit"],
    });
    if (run.status !== 0) fail("The reset failed: see the message above.");
    console.log("   done.");
} else {
    console.log("\n1. Reset: skipped (the data on staging stays).");
}

// --- 2. Tester accounts ---------------------------------------------------------------------
if (testers.length) {
    console.log(`\n2. Accounts (${testers.length}):`);
    let failed = 0;
    for (const t of testers) {
        const label = `${mask(t.email)} · ${t.position}${t.admin === "admin" ? " · System admin" : t.admin ? " · Sub-admin" : ""}`;
        const { data: existing, error: lookupError } = await admin
            .from("profiles")
            .select("id")
            .eq("email", t.email)
            .maybeSingle();
        if (lookupError) fail(`Cannot read profiles (${lookupError.code}).`);

        let id = existing?.id;
        if (id) {
            const { error } = await admin
                .from("profiles")
                .update({
                    full_name: t.fullName,
                    position_code: t.position,
                    locale: t.locale,
                })
                .eq("id", id);
            if (error) {
                console.log(`   ✗ ${label}: not updated (${error.code})`);
                failed++;
                continue;
            }
        } else {
            const { data: created, error } = await admin.auth.admin.createUser({
                email: t.email,
                email_confirm: true,
                user_metadata: { locale: t.locale, full_name: t.fullName },
            });
            if (error || !created.user) {
                console.log(
                    `   ✗ ${label}: not created (${error?.code ?? "no user"})`,
                );
                failed++;
                continue;
            }
            id = created.user.id;
            const { error: profileError } = await admin
                .from("profiles")
                .insert({
                    id,
                    email: t.email,
                    full_name: t.fullName,
                    locale: t.locale,
                    position_code: t.position,
                    status: "invited",
                });
            if (profileError) {
                // No half-created account is left behind.
                await admin.auth.admin.deleteUser(id);
                console.log(
                    `   ✗ ${label}: not created (${profileError.code})`,
                );
                failed++;
                continue;
            }
        }

        // System admin, sub-admin: add or remove, so the file is the truth.
        const wanted =
            t.admin === "admin"
                ? "system_admin"
                : t.admin === "sub-admin"
                  ? "sub_admin"
                  : null;
        const { data: held, error: readError } = await admin
            .from("user_responsibilities")
            .select("responsibility_code")
            .eq("user_id", id)
            .in("responsibility_code", ["system_admin", "sub_admin"]);
        if (readError)
            fail(`Cannot read responsibilities (${readError.code}).`);
        const codes = held.map((r) => r.responsibility_code);
        const extra = codes.filter((code) => code !== wanted);
        let changeError = null;
        if (wanted && !codes.includes(wanted))
            ({ error: changeError } = await admin
                .from("user_responsibilities")
                .insert({ user_id: id, responsibility_code: wanted }));
        if (!changeError && extra.length)
            ({ error: changeError } = await admin
                .from("user_responsibilities")
                .delete()
                .eq("user_id", id)
                .in("responsibility_code", extra));
        if (changeError) {
            console.log(
                `   ✗ ${label}: responsibility not changed (${changeError.code})`,
            );
            failed++;
            continue;
        }
        console.log(`   ✓ ${label}${existing ? " (updated)" : " (added)"}`);
    }
    if (failed)
        console.log(`   ${failed} account(s) could not be set: see above.`);
} else {
    console.log("\n2. Accounts: no testers file given.");
}

// --- 3. Deploy (optional) -------------------------------------------------------------------
if (deploy) {
    console.log('\n3. Running the "Deploy staging" workflow…');
    const run = spawnSync(
        "gh",
        ["workflow", "run", "staging.yml", "--ref", "main"],
        {
            stdio: "inherit",
        },
    );
    console.log(
        run.status === 0
            ? "   started: GitHub → Actions → Deploy staging (a few minutes)."
            : "   could not start it: run it by hand (GitHub → Actions → Deploy staging → Run workflow).",
    );
} else {
    console.log("\n3. Deploy: skipped.");
}

// --- Summary --------------------------------------------------------------------------------
const count = async (table: "people" | "profiles" | "plans" | "funds") => {
    const { count: n, error } = await admin
        .from(table)
        .select("*", { count: "exact", head: true });
    return error ? "?" : String(n);
};
console.log(
    `\nOn ${target.host}: ${await count("people")} people, ${await count("plans")} programs, ${await count("funds")} funds, ${await count("profiles")} accounts.`,
);
console.log(
    "Next: send testers the staging address (docs/guides/staging-testing.md, 1.4); they sign in with Google using the email above.",
);
