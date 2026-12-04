import { execFileSync } from "node:child_process";

/**
 * Runs a read-only SQL query on Supabase local through the CLI (local by default; this
 * helper never passes --remote). For checks the API cannot do, such as reading the audit
 * schema. Build queries only from values the test controls (ids, fixed strings).
 */
export function queryLocal<T = Record<string, unknown>>(sql: string): T[] {
    const out = execFileSync(
        "pnpm",
        ["exec", "supabase", "db", "query", "--output-format", "json", sql],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    const json = out.slice(out.indexOf("{"));
    return (JSON.parse(json) as { rows: T[] }).rows;
}
