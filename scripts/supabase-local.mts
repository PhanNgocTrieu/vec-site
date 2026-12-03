import { execFileSync } from "node:child_process";

export type SupabaseLocal = {
    apiUrl: string;
    publishableKey: string;
    secretKey: string;
    mailpitUrl: string;
};

/**
 * Reads connection values of the Supabase **local** stack (`pnpm db:start`).
 * Returns null when it is not running. Never used for staging or production.
 */
export function readSupabaseLocal(): SupabaseLocal | null {
    try {
        const out = execFileSync(
            "pnpm",
            ["-s", "exec", "supabase", "status", "-o", "json"],
            {
                encoding: "utf8",
                stdio: ["ignore", "pipe", "ignore"],
            },
        );
        const status = JSON.parse(out) as Record<string, string>;
        return {
            apiUrl: status.API_URL,
            publishableKey: status.PUBLISHABLE_KEY,
            secretKey: status.SECRET_KEY,
            mailpitUrl: status.MAILPIT_URL,
        };
    } catch {
        return null;
    }
}
