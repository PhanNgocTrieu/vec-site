import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

const REASONS = ["not_invited"];

/**
 * Ends the session of an account that may no longer use the admin (no active
 * profile, for example removed), then shows the reason on the login page. Server components cannot change
 * cookies, so requireActiveUser() redirects here.
 */
export async function GET(request: NextRequest) {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });

    const reason = request.nextUrl.searchParams.get("reason") ?? "";
    const login = new URL(LOGIN_PATH, request.nextUrl.origin);
    if (REASONS.includes(reason)) login.searchParams.set("error", reason);
    return NextResponse.redirect(login);
}
