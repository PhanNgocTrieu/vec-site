import { describe, expect, it } from "vitest";
import { siteUrlFromEnv } from "@/lib/site-url";

// 001 T030: the address used for hreflang and canonical links in each environment.
describe("siteUrlFromEnv", () => {
    it("uses NEXT_PUBLIC_SITE_URL when set, even on Vercel", () => {
        expect(
            siteUrlFromEnv({
                NEXT_PUBLIC_SITE_URL: "http://localhost:3200",
                VERCEL_ENV: "preview",
                VERCEL_BRANCH_URL: "vec-site-git-x-me.vercel.app",
            }),
        ).toBe("http://localhost:3200");
    });

    it("uses the branch address on a preview, so it links to itself", () => {
        expect(
            siteUrlFromEnv({
                VERCEL_ENV: "preview",
                VERCEL_URL: "vec-site-abc123-me.vercel.app",
                VERCEL_BRANCH_URL: "vec-site-git-x-me.vercel.app",
            }),
        ).toBe("https://vec-site-git-x-me.vercel.app");
        expect(
            siteUrlFromEnv({
                VERCEL_ENV: "preview",
                VERCEL_URL: "vec-site-abc123-me.vercel.app",
            }),
        ).toBe("https://vec-site-abc123-me.vercel.app");
    });

    it("uses the production address in production", () => {
        expect(
            siteUrlFromEnv({
                VERCEL_ENV: "production",
                VERCEL_PROJECT_PRODUCTION_URL: "vec-site.vercel.app",
                VERCEL_BRANCH_URL: "vec-site-git-main-me.vercel.app",
            }),
        ).toBe("https://vec-site.vercel.app");
    });

    it("falls back to localhost elsewhere", () => {
        expect(siteUrlFromEnv({})).toBe("http://localhost:3000");
        expect(siteUrlFromEnv({ VERCEL_ENV: "development" })).toBe(
            "http://localhost:3000",
        );
    });
});
