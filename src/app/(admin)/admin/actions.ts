"use server";

import { redirect } from "next/navigation";
import { LOGIN_PATH } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

/** Ends this browser's session and returns to the login page. */
export async function signOut() {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
    redirect(LOGIN_PATH);
}
