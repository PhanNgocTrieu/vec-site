/**
 * The public address of a build, from its environment (read by next.config.ts at build
 * time, which sets NEXT_PUBLIC_SITE_URL from it):
 * 1. NEXT_PUBLIC_SITE_URL when set (local, or to override);
 * 2. on Vercel: the production address for production builds (the custom domain once there
 *    is one), and the branch address for previews, so every preview links to itself;
 * 3. otherwise http://localhost:3000.
 * Vercel's values have no scheme, so https:// is added.
 */
export function siteUrlFromEnv(
    env: Record<string, string | undefined>,
): string {
    if (env.NEXT_PUBLIC_SITE_URL) return env.NEXT_PUBLIC_SITE_URL;
    const host =
        env.VERCEL_ENV === "production"
            ? env.VERCEL_PROJECT_PRODUCTION_URL
            : env.VERCEL_ENV === "preview"
              ? (env.VERCEL_BRANCH_URL ?? env.VERCEL_URL)
              : undefined;
    return host ? `https://${host}` : "http://localhost:3000";
}
