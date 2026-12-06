/**
 * The public address of a build, from its environment (read by next.config.ts at build
 * time, which sets NEXT_PUBLIC_SITE_URL from it):
 * 1. NEXT_PUBLIC_SITE_URL when set (local, or to override);
 * 2. on Vercel: the production address for production builds (the custom domain once there
 *    is one), and the branch address for previews, so every preview links to itself;
 * 3. otherwise http://localhost:3000.
 * Vercel's values have no scheme, so https:// is added; so is it to NEXT_PUBLIC_SITE_URL
 * when it was set without one. A value that is still not a URL stops the build with a
 * clear message (rather than "Invalid URL" deep inside a page).
 */
export function siteUrlFromEnv(
    env: Record<string, string | undefined>,
): string {
    const set = env.NEXT_PUBLIC_SITE_URL?.trim();
    if (set) return normalize(set);
    const host =
        env.VERCEL_ENV === "production"
            ? env.VERCEL_PROJECT_PRODUCTION_URL
            : env.VERCEL_ENV === "preview"
              ? (env.VERCEL_BRANCH_URL ?? env.VERCEL_URL)
              : undefined;
    return host ? `https://${host}` : "http://localhost:3000";
}

function normalize(value: string): string {
    const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    try {
        return new URL(withScheme).origin;
    } catch {
        throw new Error(
            `NEXT_PUBLIC_SITE_URL is not a URL: "${value}". Leave it unset on Vercel (the address comes from the deployment) or give a full address such as https://example.org.`,
        );
    }
}
