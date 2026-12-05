// Creates the first System admin (001 T028; plan section 3.2). Run once per environment:
//   pnpm bootstrap:admin <email> "<full name>" --position <code> [--locale en|vi] [--env-file <file>]
// The email is given at run time and never stored in the repo. Uses the secret key, so the
// rows are written without a user: audit.log records them with actor_id null.
import { createInterface } from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types.ts";
import {
    BOOTSTRAP_USAGE,
    isFakeEmail,
    parseBootstrapArgs,
    readFileOrNull,
    resolveTarget,
} from "./ops.mts";

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

const parsed = parseBootstrapArgs(process.argv.slice(2));
if (!parsed.ok) fail(`${parsed.error}\n\n${BOOTSTRAP_USAGE}`);
const args = parsed.args;

const resolved = resolveTarget(args.envFile, process.env, readFileOrNull);
if (!resolved.ok) fail(resolved.error);
const target = resolved.target;

console.log(
    `Target: ${target.host} (${target.isLocal ? "Supabase local" : "hosted project"}, from ${target.source})`,
);

if (!target.isLocal) {
    if (isFakeEmail(args.email)) {
        fail(
            "Fake accounts (@vision-fake.test) belong to Supabase local only.",
        );
    }
    // A hosted project: make the person running this name it, so a wrong file is caught.
    if (!args.yes) {
        if (!process.stdin.isTTY) fail("Not a terminal: add --yes to confirm.");
        const rl = createInterface({
            input: process.stdin,
            output: process.stdout,
        });
        const answer = await rl.question(
            `Type the host name to create the System admin there: `,
        );
        rl.close();
        if (answer.trim() !== target.host)
            fail("Cancelled: nothing was changed.");
    }
}

const admin = createClient<Database>(target.url, target.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
});

const { data: existing, error: lookupError } = await admin
    .from("profiles")
    .select("id")
    .eq("email", args.email)
    .maybeSingle();
if (lookupError) fail(`Could not read profiles: ${lookupError.code}`);
if (existing) fail("This email already has an account: nothing was changed.");

// Confirmed straight away, as for invited users (plan section 9, S4.1): with sign-up
// disabled, Supabase sends sign-in codes only to confirmed users.
const { data: created, error: createError } = await admin.auth.admin.createUser(
    {
        email: args.email,
        email_confirm: true,
        user_metadata: { locale: args.locale, full_name: args.fullName },
    },
);
if (createError || !created.user) {
    fail(
        createError?.code === "email_exists"
            ? "This email already has an Auth account without a profile: remove it in the dashboard first."
            : `Could not create the Auth user: ${createError?.code ?? "no user"}`,
    );
}
const id = created.user.id;

const saveError = await (async () => {
    const profile = await admin.from("profiles").insert({
        id,
        email: args.email,
        full_name: args.fullName,
        locale: args.locale,
        position_code: args.position,
        status: "invited",
    });
    if (profile.error) return profile.error;
    const responsibility = await admin
        .from("user_responsibilities")
        .insert({ user_id: id, responsibility_code: "system_admin" });
    return responsibility.error;
})();

if (saveError) {
    // Compensate: no half-created admin is left behind (the profile goes with the user).
    await admin.auth.admin.deleteUser(id);
    fail(`Could not save the profile, nothing was kept: ${saveError.code}`);
}

console.log(
    "Created the System admin. They sign in at /admin/login with the code emailed to them; their status becomes active then.",
);
