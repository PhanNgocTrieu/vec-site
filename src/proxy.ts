import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { updateSession } from "./lib/supabase/proxy";

const handleI18n = createIntlMiddleware(routing);

/** Admin paths reachable without a session. */
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/auth"];

function isAdminPath(pathname: string) {
    return pathname === "/admin" || pathname.startsWith("/admin/");
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Public site: locale routing only. No Supabase call, so pages stay static.
    if (!isAdminPath(pathname)) {
        return handleI18n(request);
    }

    // Admin: refresh the session; send signed-out users to the login page.
    const { response, isSignedIn } = await updateSession(request);
    const isOpenPath = PUBLIC_ADMIN_PATHS.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`),
    );

    if (!isSignedIn && !isOpenPath) {
        const loginUrl = new URL("/admin/login", request.url);
        const redirect = NextResponse.redirect(loginUrl);
        // Keep any cookies the session refresh set (for example clearing a stale session).
        response.cookies
            .getAll()
            .forEach((cookie) => redirect.cookies.set(cookie));
        return redirect;
    }

    return response;
}

export const config = {
    // Skip Next internals, API routes, generated images (/icon, /apple-icon,
    // /<locale>/opengraph-image: no file extension in their URL) and files with an
    // extension (images, robots.txt, sitemap.xml...).
    matcher: [
        "/((?!api|_next|_vercel|apple-icon$|icon$|[a-z]{2}/opengraph-image|.*\\..*).*)",
    ],
};
