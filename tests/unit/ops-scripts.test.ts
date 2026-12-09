import { describe, expect, it } from "vitest";
import { FULL_NAME_MAX as FORM_FULL_NAME_MAX } from "@/lib/validation/account";
import {
    FULL_NAME_MAX,
    isFakeEmail,
    parseBootstrapArgs,
    parseCheckArgs,
    resolveTarget,
} from "../../scripts/ops.mts";
import { fakeEmail } from "@fake-data/fixtures/emails";

// 001 T028: arguments of pnpm bootstrap:admin and pnpm check:no-fake-data.
const email = fakeEmail("bootstrap");

describe("parseBootstrapArgs", () => {
    it("reads the email, name, position and options", () => {
        const r = parseBootstrapArgs([
            `  ${email.toUpperCase()} `,
            " Fake Admin ",
            "--position",
            "pastoral_team",
            "--locale",
            "vi",
            "--env-file",
            ".env.production.local",
            "--yes",
        ]);
        expect(r).toEqual({
            ok: true,
            args: {
                email,
                fullName: "Fake Admin",
                position: "pastoral_team",
                locale: "vi",
                envFile: ".env.production.local",
                yes: true,
            },
        });
    });

    it("defaults to English, no env file, asking for confirmation", () => {
        const r = parseBootstrapArgs([
            "--",
            email,
            "Fake Admin",
            "--position",
            "staff",
        ]);
        expect(r.ok && r.args).toMatchObject({
            locale: "en",
            envFile: undefined,
            yes: false,
        });
    });

    it.each([
        [[email, "Fake Admin"], "Choose the position with --position."],
        [[email, "--position", "staff"], "Give the email and the full name."],
        [
            [email, "A", "B", "--position", "staff"],
            "Give the email and the full name.",
        ],
        [
            ["not-an-email", "Fake Admin", "--position", "staff"],
            "The email is not valid.",
        ],
        [
            [email, "   ", "--position", "staff"],
            "The full name must be 1 to 120 characters.",
        ],
        [
            [email, "x".repeat(121), "--position", "staff"],
            "The full name must be 1 to 120 characters.",
        ],
        [
            [email, "Fake Admin", "--position", "pastor"],
            "The position must be one of: pastoral_team, core_team_leader, deacon, leader, staff.",
        ],
        [
            [email, "Fake Admin", "--position", "staff", "--locale", "fr"],
            "The language must be en or vi.",
        ],
        [[email, "Fake Admin", "--position"], "--position needs a value."],
        [
            [email, "Fake Admin", "--position", "staff", "--force"],
            "Unknown option --force.",
        ],
    ])("refuses %j", (argv, error) => {
        expect(parseBootstrapArgs(argv)).toEqual({ ok: false, error });
    });
});

it("explains curly quotes around the name", () => {
    const r = parseBootstrapArgs([
        email,
        "\u201CFake",
        "Admin\u201D",
        "--position",
        "staff",
    ]);
    expect(r).toMatchObject({
        ok: false,
        error: expect.stringContaining("curly quotes"),
    });
});

describe("parseCheckArgs", () => {
    it("takes only --env-file", () => {
        expect(parseCheckArgs([])).toEqual({ ok: true, envFile: undefined });
        expect(parseCheckArgs(["--env-file", "x"])).toEqual({
            ok: true,
            envFile: "x",
        });
        expect(parseCheckArgs(["prod"])).toEqual({
            ok: false,
            error: "Unexpected argument prod.",
        });
    });
});

describe("resolveTarget", () => {
    const files: Record<string, string> = {
        ".env.local":
            "NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nSUPABASE_SECRET_KEY=local-key\n",
        ".env.production.local":
            "SUPABASE_URL=https://example-ref.supabase.co\nSUPABASE_SECRET_KEY=prod-key\n",
        "broken.env": "SUPABASE_SECRET_KEY=k\n",
    };
    const read = (path: string) => files[path] ?? null;
    const ciEnv = {
        SUPABASE_URL: "https://ci-ref.supabase.co",
        SUPABASE_SECRET_KEY: "ci-key",
    };

    it("uses the file given, even when the environment has keys", () => {
        const r = resolveTarget(".env.production.local", ciEnv, read);
        expect(r.ok && r.target).toMatchObject({
            host: "example-ref.supabase.co",
            secretKey: "prod-key",
            isLocal: false,
            source: ".env.production.local",
        });
    });

    it("then the environment (CI)", () => {
        const r = resolveTarget(undefined, ciEnv, read);
        expect(r.ok && r.target).toMatchObject({
            host: "ci-ref.supabase.co",
            source: "environment",
        });
    });

    it("then .env.local, which is Supabase local", () => {
        const r = resolveTarget(undefined, {}, read);
        expect(r.ok && r.target).toMatchObject({
            host: "127.0.0.1",
            isLocal: true,
            source: ".env.local",
        });
    });

    it("explains what is missing", () => {
        expect(resolveTarget("nope.env", {}, read)).toEqual({
            ok: false,
            error: "Cannot read nope.env.",
        });
        expect(resolveTarget("broken.env", {}, read)).toMatchObject({
            ok: false,
            error: expect.stringContaining("needs SUPABASE_URL"),
        });
        expect(resolveTarget(undefined, {}, () => null)).toMatchObject({
            ok: false,
            error: expect.stringContaining("pnpm env:local"),
        });
    });
});

it("recognises fake emails in any letter case", () => {
    expect(isFakeEmail(email.toUpperCase())).toBe(true);
    expect(isFakeEmail("someone@example.com")).toBe(false);
});

it("allows the same name length as the forms", () => {
    expect(FULL_NAME_MAX).toBe(FORM_FULL_NAME_MAX);
});
