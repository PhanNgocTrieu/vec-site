import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH } from "@/lib/auth/permissions";
import { finishSignIn, type SignInError } from "@/lib/auth/sign-in";
import { createClient } from "@/lib/supabase/server";

/**
 * Supabase sends the user here after Google sign-in or the link in the sign-in email
 * (PKCE flow: `?code=`), or with `?error=...&error_code=...` when it refused.
 */
export async function GET(request: NextRequest) {
    const params = request.nextUrl.searchParams;
    const toLogin = (error: SignInError) =>
        NextResponse.redirect(
            new URL(`${LOGIN_PATH}?error=${error}`, request.nextUrl.origin),
        );

    const errorCode = params.get("error_code");
    // Sign-up is disabled: an uninvited Google account (plan section 9, S1.1).
    if (errorCode === "signup_disabled") return toLogin("not_invited");
    if (errorCode === "user_banned") return toLogin("disabled");

    const code = params.get("code");
    if (params.get("error") || !code) return toLogin("link_invalid");

    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    // Expired or used link, or opened in another browser (the PKCE verifier cookie is missing).
    if (error || !data.user) return toLogin("link_invalid");

    const result = await finishSignIn(supabase, data.user);
    if (result !== "ok") return toLogin(result);

    return NextResponse.redirect(new URL("/admin", request.nextUrl.origin));
}
