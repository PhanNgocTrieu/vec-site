// Search engines (002 plan D4). A pure function: src/app/robots.ts passes in the site URL.
import type { MetadataRoute } from "next";

/**
 * robots.txt rules. `allow: false` blocks the whole site (previews, local builds, and the
 * "Coming soon" site until the real public pages launch); `allow: true` opens the public
 * pages and keeps the admin area out.
 */
export function robotsFor(input: {
    allow: boolean;
    siteUrl: string;
}): MetadataRoute.Robots {
    return {
        rules: input.allow
            ? { userAgent: "*", allow: "/", disallow: "/admin" }
            : { userAgent: "*", disallow: "/" },
        sitemap: new URL("/sitemap.xml", input.siteUrl).toString(),
    };
}
