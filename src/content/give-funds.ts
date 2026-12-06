// Which funds /give shows (002 plan S2). Fake funds only for e2e on a local or CI build:
// E2E_FAKE_FUNDS=1 at build time, and never on Vercel (VERCEL or VERCEL_ENV set).
import { fakeFunds } from "../../fake-data/fixtures/giving.ts";
import { type Fund, funds } from "./giving.ts";

type Env = Record<string, string | undefined>;

export function shouldUseFakeFunds(env: Env): boolean {
    return env.E2E_FAKE_FUNDS === "1" && !env.VERCEL && !env.VERCEL_ENV;
}

export function selectFunds(
    env: Env,
    real: Fund[] = funds,
    fake: Fund[] = fakeFunds,
): Fund[] {
    return shouldUseFakeFunds(env) ? fake : real;
}
