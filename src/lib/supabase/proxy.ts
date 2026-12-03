import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublicEnv } from "./env";

/**
 * Refreshes the Supabase session cookies for an admin request and reports
 * whether a signed-in user is present. This is only an optimistic check:
 * pages and server actions still verify the user and permissions themselves.
 */
export async function updateSession(request: NextRequest) {
    const { url, publishableKey } = supabasePublicEnv();
    let response = NextResponse.next({ request });

    const supabase = createServerClient(url, publishableKey, {
        cookies: {
            getAll() {
                return request.cookies.getAll();
            },
            setAll(cookiesToSet) {
                cookiesToSet.forEach(({ name, value }) =>
                    request.cookies.set(name, value),
                );
                response = NextResponse.next({ request });
                cookiesToSet.forEach(({ name, value, options }) =>
                    response.cookies.set(name, value, options),
                );
            },
        },
    });

    // Do not put code between createServerClient and getClaims: it refreshes the session.
    const { data } = await supabase.auth.getClaims();
    return { response, isSignedIn: Boolean(data?.claims?.sub) };
}
