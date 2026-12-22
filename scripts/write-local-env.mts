// Writes .env.local with the Supabase local values. Usage: pnpm env:local
import { existsSync, writeFileSync } from "node:fs";
import { localEnvFile, readSupabaseLocal } from "./supabase-local.mts";

const local = readSupabaseLocal();
if (!local) {
    console.error(
        "Supabase local is not running. Start it with `pnpm db:start`.",
    );
    process.exit(1);
}

const force = process.argv.includes("--force");
if (existsSync(".env.local") && !force) {
    console.error(
        ".env.local already exists. Re-run with `pnpm env:local --force` to overwrite.",
    );
    process.exit(1);
}

writeFileSync(".env.local", localEnvFile(local));
console.log("Wrote .env.local for Supabase local.");
