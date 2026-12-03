import { execFileSync } from "node:child_process";

/**
 * Fills Supabase local connection values from `supabase status` when they are not
 * already set. These are the local stack's own keys, never staging or production.
 */
export default function globalSetup() {
  if (process.env.SUPABASE_SECRET_KEY && process.env.SUPABASE_PUBLISHABLE_KEY)
    return;

  let status: Record<string, string>;
  try {
    const out = execFileSync(
      "pnpm",
      ["-s", "exec", "supabase", "status", "-o", "json"],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
    status = JSON.parse(out);
  } catch {
    console.warn(
      "Supabase local is not running (pnpm db:start); tests that need it are skipped.",
    );
    return;
  }

  process.env.SUPABASE_URL ??= status.API_URL;
  process.env.SUPABASE_PUBLISHABLE_KEY ??= status.PUBLISHABLE_KEY;
  process.env.SUPABASE_SECRET_KEY ??= status.SECRET_KEY;
  process.env.MAILPIT_URL ??= status.MAILPIT_URL;
}
