import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { siteUrlFromEnv } from "./src/lib/site-url";

// Absolute links (hreflang, canonical) need this build's address: on Vercel it comes from
// the deployment (src/lib/site-url.ts), so previews and production need no setting for it.
process.env.NEXT_PUBLIC_SITE_URL = siteUrlFromEnv(process.env);

const nextConfig: NextConfig = {
    cacheComponents: true,
    partialPrefetching: true,
    turbopack: {
        rules: {
            "*.css": {
                loaders: ["@tailwindcss/turbopack"],
                as: "*.css",
            },
        },
    },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
