import { execFileSync } from "node:child_process";

/**
 * Runs SQL on Supabase local through the CLI (local by default; this helper never passes
 * --remote). For checks the API cannot do, such as reading the audit schema, and for
 * removing what an earlier, failed run left behind. Build queries only from values the
 * test controls (ids, fixed strings). One statement per call.
 */
export function queryLocal<T = Record<string, unknown>>(sql: string): T[] {
    const out = execFileSync(
        "pnpm",
        ["exec", "supabase", "db", "query", "--output-format", "json", sql],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    // The CLI prints either the rows (a JSON array) or, when it
    // detects an AI agent such as Claude Code, an object with the rows under "rows".
    const text = out.trim();
    if (!text) return [];
    const parsed = JSON.parse(text) as T[] | { rows: T[] };
    return Array.isArray(parsed) ? parsed : parsed.rows;
}
