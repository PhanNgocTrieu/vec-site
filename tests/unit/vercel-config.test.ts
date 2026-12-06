import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Server functions run next to Supabase (Singapore): every admin page makes several
// Supabase calls in a row, and from the default US region each costs ~200 ms (plan S8.1).
describe("vercel.json", () => {
    it("runs functions in Singapore (sin1)", () => {
        const config = JSON.parse(
            readFileSync(join(__dirname, "..", "..", "vercel.json"), "utf8"),
        );
        expect(config.regions).toEqual(["sin1"]);
    });
});
