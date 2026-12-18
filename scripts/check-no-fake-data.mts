// Fails when the target database holds fake accounts (@vision-fake.test) (001 T028; plan
// section 7). Run after every production deploy:
//   pnpm check:no-fake-data [--env-file <file>]
// Prints counts only, never addresses.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types.ts";
import {
    FAKE_EMAIL_DOMAIN,
    FAKE_EVENT_IDS,
    FAKE_FINANCE_IDS,
    FAKE_PERSON_IDS,
    isFakeEmail,
    parseCheckArgs,
    readFileOrNull,
    resolveTarget,
} from "./ops.mts";

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

const parsed = parseCheckArgs(process.argv.slice(2));
if (!parsed.ok) {
    fail(
        `${parsed.error}\n\nUsage: pnpm check:no-fake-data [--env-file <file>]`,
    );
}
const resolved = resolveTarget(parsed.envFile, process.env, readFileOrNull);
if (!resolved.ok) fail(resolved.error);
const target = resolved.target;

const admin = createClient<Database>(target.url, target.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
});

const { count: profiles, error: profilesError } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .ilike("email", `%@${FAKE_EMAIL_DOMAIN}`);
if (profilesError) fail(`Could not read profiles: ${profilesError.code}`);

// People records (004): a fake email, or an id from fake-data/seed/03-members.sql.
const { count: people, error: peopleError } = await admin
    .from("people")
    .select("id", { count: "exact", head: true })
    .or(
        `email.ilike.%@${FAKE_EMAIL_DOMAIN},and(id.gte.${FAKE_PERSON_IDS.first},id.lte.${FAKE_PERSON_IDS.last})`,
    );
if (peopleError) fail(`Could not read people: ${peopleError.code}`);

// Finance (006): the fake funds and money accounts of fake-data/seed/10-finance.sql.
let finance = 0;
for (const table of ["funds", "money_accounts"] as const) {
    const { count, error } = await admin
        .from(table)
        .select("id", { count: "exact", head: true })
        .gte("id", FAKE_FINANCE_IDS.first)
        .lte("id", FAKE_FINANCE_IDS.last);
    if (error) fail(`Could not read ${table}: ${error.code}`);
    finance += count ?? 0;
}

// Events: fake ids.
const { count: events, error: eventsError } = await admin
    .from("events")
    .select("id", { count: "exact", head: true })
    .gte("id", FAKE_EVENT_IDS.first)
    .lte("id", FAKE_EVENT_IDS.last);
if (eventsError) fail(`Could not read events: ${eventsError.code}`);

// Auth users too: an Auth account can exist without a profile.
let authUsers = 0;
for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
        page,
        perPage: 1000,
    });
    if (error) fail(`Could not list Auth users: ${error.code}`);
    authUsers += data.users.filter(
        (u) => u.email && isFakeEmail(u.email),
    ).length;
    if (data.users.length < 1000) break;
}

if (profiles || authUsers || people || finance || events) {
    fail(
        `FAIL ${target.host}: fake data found (${profiles ?? 0} profiles, ${authUsers} Auth users, ${people ?? 0} people, ${finance} funds or money accounts, ${events ?? 0} events). Fake data must never reach this database.`,
    );
}
console.log(
    `OK   ${target.host}: no fake accounts, people, finance, newcomer or event data.`,
);
