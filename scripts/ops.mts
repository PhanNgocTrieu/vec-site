// Shared by the operations scripts (001 T028): reading their arguments and choosing the
// database they work on. Pure functions, so they can be unit tested.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { z } from "zod";

export const POSITIONS = [
    "pastoral_team",
    "core_team_leader",
    "deacon",
    "leader",
    "staff",
] as const;
export const FAKE_EMAIL_DOMAIN = "vision-fake.test";
/** Ids of the fake people in fake-data/seed/03-members.sql: bbbbbbbb-0000-4000-8000-…. */
export const FAKE_PERSON_IDS = {
    first: "bbbbbbbb-0000-4000-8000-000000000000",
    last: "bbbbbbbb-0000-4000-8000-ffffffffffff",
} as const;
/** Ids of the fake finance rows in fake-data/seed/10-finance.sql: eeeeeeee-0000-4000-8000-…. */
export const FAKE_FINANCE_IDS = {
    first: "eeeeeeee-0000-4000-8000-000000000000",
    last: "eeeeeeee-0000-4000-8000-ffffffffffff",
} as const;
/** Newcomers, events and registrations of fake-data/seed/11-attendance.sql, 12-events.sql (005). */
export const FAKE_ATTENDANCE_IDS = {
    first: "99999999-0000-4000-8000-000000000000",
    last: "99999999-0000-4000-8000-ffffffffffff",
} as const;
/** Plans, activities, tasks, notes and visits of fake-data/seed/13-ministries.sql (009). */
export const FAKE_MINISTRY_IDS = {
    first: "77777777-0000-4000-8000-000000000000",
    last: "77777777-0000-4000-8000-ffffffffffff",
} as const;
export const DEFAULT_ENV_FILE = ".env.local";
/** Same as the account and invite forms (src/lib/validation/account.ts; a unit test checks). */
export const FULL_NAME_MAX = 120;

export function isFakeEmail(email: string): boolean {
    return email.toLowerCase().endsWith(`@${FAKE_EMAIL_DOMAIN}`);
}

export type BootstrapArgs = {
    email: string;
    fullName: string;
    position: (typeof POSITIONS)[number];
    locale: "en" | "vi";
    envFile?: string;
    yes: boolean;
};

export const BOOTSTRAP_USAGE = `Usage: pnpm bootstrap:admin <email> "<full name>" --position <${POSITIONS.join("|")}> [--locale en|vi] [--env-file <file>] [--yes]

Creates the first System admin. The email is given here, at run time: never write it in the repo.`;

const bootstrapSchema = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    fullName: z.string().trim().min(1).max(FULL_NAME_MAX),
    // Chosen by hand: there is no default position.
    position: z.enum(POSITIONS),
    locale: z.enum(["en", "vi"]),
});

type Flags = {
    values: Map<string, string>;
    switches: Set<string>;
    rest: string[];
};

/** Splits `--name value` options, `--switch` flags and positional arguments. */
function splitArgs(
    argv: string[],
    withValue: string[],
    switches: string[],
): Flags | string {
    const flags: Flags = { values: new Map(), switches: new Set(), rest: [] };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--") continue; // pnpm may pass it through
        if (!arg.startsWith("--")) {
            flags.rest.push(arg);
        } else if (switches.includes(arg)) {
            flags.switches.add(arg);
        } else if (withValue.includes(arg)) {
            const value = argv[++i];
            if (value === undefined || value.startsWith("--")) {
                return `${arg} needs a value.`;
            }
            flags.values.set(arg, value);
        } else {
            return `Unknown option ${arg}.`;
        }
    }
    return flags;
}

export function parseBootstrapArgs(
    argv: string[],
): { ok: true; args: BootstrapArgs } | { ok: false; error: string } {
    const flags = splitArgs(
        argv,
        ["--position", "--locale", "--env-file"],
        ["--yes"],
    );
    if (typeof flags === "string") return { ok: false, error: flags };
    if (flags.rest.some((a) => /[\u201C\u201D\u2018\u2019]/.test(a))) {
        return {
            ok: false,
            error: 'The name has curly quotes (\u201C \u201D), which the terminal does not treat as quotes. Type straight quotes: "Full Name".',
        };
    }
    if (flags.rest.length !== 2) {
        return { ok: false, error: "Give the email and the full name." };
    }
    if (!flags.values.has("--position")) {
        return { ok: false, error: "Choose the position with --position." };
    }
    const parsed = bootstrapSchema.safeParse({
        email: flags.rest[0],
        fullName: flags.rest[1],
        position: flags.values.get("--position"),
        locale: flags.values.get("--locale") ?? "en",
    });
    if (!parsed.success) {
        const field = parsed.error.issues[0]?.path[0];
        const messages: Record<string, string> = {
            email: "The email is not valid.",
            fullName: `The full name must be 1 to ${FULL_NAME_MAX} characters.`,
            position: `The position must be one of: ${POSITIONS.join(", ")}.`,
            locale: "The language must be en or vi.",
        };
        return {
            ok: false,
            error: messages[String(field)] ?? "Invalid arguments.",
        };
    }
    return {
        ok: true,
        args: {
            ...parsed.data,
            envFile: flags.values.get("--env-file"),
            yes: flags.switches.has("--yes"),
        },
    };
}

export function parseCheckArgs(
    argv: string[],
): { ok: true; envFile?: string } | { ok: false; error: string } {
    const flags = splitArgs(argv, ["--env-file"], []);
    if (typeof flags === "string") return { ok: false, error: flags };
    if (flags.rest.length) {
        return { ok: false, error: `Unexpected argument ${flags.rest[0]}.` };
    }
    return { ok: true, envFile: flags.values.get("--env-file") };
}

export type Target = {
    url: string;
    secretKey: string;
    host: string;
    isLocal: boolean;
    source: string;
};

type Env = Record<string, string | undefined>;

/**
 * Which Supabase project a script works on, and with which secret key:
 * 1. the file given with --env-file;
 * 2. otherwise the environment (as in CI), when it has SUPABASE_SECRET_KEY;
 * 3. otherwise .env.local (Supabase local, written by `pnpm env:local`).
 * Keep staging and production keys in a git-ignored file such as .env.production.local.
 */
export function resolveTarget(
    envFile: string | undefined,
    env: Env,
    readFile: (path: string) => string | null,
): { ok: true; target: Target } | { ok: false; error: string } {
    let values: Env;
    let source: string;
    if (envFile) {
        const text = readFile(envFile);
        if (text === null)
            return { ok: false, error: `Cannot read ${envFile}.` };
        values = parseEnv(text);
        source = envFile;
    } else if (env.SUPABASE_SECRET_KEY) {
        values = env;
        source = "environment";
    } else {
        const text = readFile(DEFAULT_ENV_FILE);
        if (text === null) {
            return {
                ok: false,
                error: `No ${DEFAULT_ENV_FILE}: run \`pnpm env:local\`, or give --env-file.`,
            };
        }
        values = parseEnv(text);
        source = DEFAULT_ENV_FILE;
    }

    const url = values.SUPABASE_URL ?? values.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = values.SUPABASE_SECRET_KEY;
    if (!url || !secretKey) {
        return {
            ok: false,
            error: `${source} needs SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SECRET_KEY.`,
        };
    }
    let host: string;
    try {
        host = new URL(url).hostname;
    } catch {
        return {
            ok: false,
            error: `${source}: the Supabase URL is not valid.`,
        };
    }
    const isLocal = ["127.0.0.1", "localhost", "::1", "[::1]"].includes(host);
    return { ok: true, target: { url, secretKey, host, isLocal, source } };
}

export function readFileOrNull(path: string): string | null {
    return existsSync(path) ? readFileSync(path, "utf8") : null;
}
