import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { robotsFor } from "@/lib/seo";

/**
 * robots.txt (002 plan D4), built once at build time. Search engines stay out while the
 * public site is only "Coming soon" (spec-structure.md section 1); open it at the launch.
 */
export default function robots(): MetadataRoute.Robots {
    return robotsFor({ allow: false, siteUrl: SITE_URL.toString() });
}
