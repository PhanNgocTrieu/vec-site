import type { MetadataRoute } from "next";
import { church } from "@/content/church";
import { funds } from "@/content/giving";
import { launchProblems } from "@/content/launch";
import { SITE_URL } from "@/lib/site";
import { allowIndexing, robotsFor } from "@/lib/seo";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

/**
 * robots.txt (002 plan D4), built once at build time. The real funds are checked, never
 * the fake ones an e2e build shows: a test build must not open the site to search engines.
 */
export default function robots(): MetadataRoute.Robots {
    const allow = allowIndexing({
        vercelEnv: process.env.VERCEL_ENV,
        launchProblems: launchProblems({
            messages: { en, vi },
            church,
            funds,
        }),
    });
    return robotsFor({ allow, siteUrl: SITE_URL.toString() });
}
