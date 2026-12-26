// Imports the church's member list (Excel) into public.people. Run it on a target database:
//   pnpm import:members <file.xlsx> [--sheet member_list] [--env-file <file>] [--apply] [--yes]
// Without --apply nothing is written: it only reports what would happen. People who are already
// in the database (same name and birth date, or same phone) are skipped, so it can be run again
// after fixing the file. A record that was only created from an admin account does not count:
// the database moves the account to the imported member with the same email and removes that
// record (migration account_person). The file holds real personal data: keep it outside git (docs/private/
// is git-ignored) and never copy names into the repo, a log or a ticket. The report names rows
// by Excel row number only. Uses the secret key, so audit.log records the rows with actor null.
import { createInterface } from "node:readline/promises";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { readSheet } from "read-excel-file/node";
import type { Database } from "../src/lib/supabase/database.types.ts";
import { parseMemberSheet, plain } from "./members-excel.mts";
import { readFileOrNull, resolveTarget } from "./ops.mts";

const USAGE = `Usage: pnpm import:members <file.xlsx> [--sheet <name>] [--env-file <file>] [--apply] [--yes]

Reads the member list and imports it into public.people. Without --apply it only reports.`;

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

const argv = process.argv.slice(2).filter((a) => a !== "--");
let file: string | undefined;
let sheet = "member_list";
let envFile: string | undefined;
let apply = false;
let yes = false;
for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") apply = true;
    else if (a === "--yes") yes = true;
    else if (a === "--sheet") sheet = argv[++i] ?? fail(USAGE);
    else if (a === "--env-file") envFile = argv[++i] ?? fail(USAGE);
    else if (a.startsWith("--")) fail(`Unknown option ${a}\n\n${USAGE}`);
    else if (!file) file = a;
    else fail(USAGE);
}
if (!file) fail(USAGE);

const resolved = resolveTarget(envFile, process.env, readFileOrNull);
if (!resolved.ok) fail(resolved.error);
const target = resolved.target;
console.log(
    `Target: ${target.host} (${target.isLocal ? "Supabase local" : "hosted project"}, from ${target.source})`,
);

const buffer = readFileSync(file);
let cells: unknown[][];
try {
    cells = (await readSheet(buffer, sheet)) as unknown[][];
} catch {
    fail(`Cannot read the sheet "${sheet}" in the file.`);
}
const parsed = parseMemberSheet(cells);
if (parsed.missingColumns.length)
    fail(`The sheet misses the column: ${parsed.missingColumns.join(", ")}.`);

const admin = createClient<Database>(target.url, target.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
});

// Who is already there: name + birth date, or phone.
const known = new Set<string>();
const accountEmails = new Set<string>();
for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
        .from("people")
        .select("full_name, birth_date, phone, email, from_account, profile_id")
        .range(from, from + 999);
    if (error) fail(`Cannot read people (${error.code}).`);
    for (const p of data) {
        if (p.from_account && p.profile_id) {
            if (p.email) accountEmails.add(String(p.email).toLowerCase());
            continue;
        }
        known.add(`n:${plain(p.full_name)}|${p.birth_date ?? ""}`);
        if (p.phone) known.add(`p:${p.phone.replace(/\D/g, "")}`);
    }
    if (data.length < 1000) break;
}

const toAdd: typeof parsed.people = [];
const skipped: number[] = [];
const seen = new Set<string>();
for (const row of parsed.people) {
    const p = row.person;
    const keys = [`n:${plain(p.full_name)}|${p.birth_date ?? ""}`];
    if (p.phone) keys.push(`p:${p.phone.replace(/\D/g, "")}`);
    if (keys.some((k) => known.has(k) || seen.has(k)))
        skipped.push(row.excelRow);
    else {
        toAdd.push(row);
        keys.forEach((k) => seen.add(k));
    }
}

const empty = (f: keyof (typeof parsed.people)[number]["person"]) =>
    parsed.people.filter((r) => r.person[f] === null).length;
console.log(`\nRows read: ${parsed.people.length}`);
console.log(`To add: ${toAdd.length}`);
console.log(
    `  of which have the email of an admin account, linked to it: ${toAdd.filter((r) => r.person.email && accountEmails.has(r.person.email)).length}`,
);
console.log(
    `Skipped, already in the database (same name and birth date, or phone): ${skipped.length}${skipped.length ? ` (Excel rows ${skipped.join(", ")})` : ""}`,
);
console.log(
    `Left blank (shown as "-"): birth date ${empty("birth_date")}, phone ${empty("phone")}, email ${empty("email")}, address ${empty("address")}, baptism ${empty("baptism")}`,
);
if (parsed.problems.length) {
    console.log(`\nValues that could not be read (left blank):`);
    for (const p of parsed.problems)
        console.log(`  Excel row ${p.excelRow}, ${p.field}: ${p.reason}`);
}

if (!apply) {
    console.log("\nDry run: nothing was written. Add --apply to import.");
    process.exit(0);
}
if (!toAdd.length) {
    console.log("\nNothing to add.");
    process.exit(0);
}
if (!target.isLocal && !yes) {
    if (!process.stdin.isTTY) fail("Not a terminal: add --yes to confirm.");
    const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    const answer = await rl.question(
        `Type the host name to import ${toAdd.length} people there: `,
    );
    rl.close();
    if (answer.trim() !== target.host) fail("Cancelled: nothing was changed.");
}

let added = 0;
for (let i = 0; i < toAdd.length; i += 50) {
    const chunk = toAdd.slice(i, i + 50).map((r) => r.person);
    const { error } = await admin.from("people").insert(chunk);
    if (error) {
        console.error(
            `Stopped after ${added} people: the database refused rows ${i + 1}-${i + chunk.length} of the new ones (${error.code}).`,
        );
        process.exit(1);
    }
    added += chunk.length;
}
console.log(`\nImported ${added} people.`);
