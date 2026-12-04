"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { LOCALE_COOKIE } from "@/i18n/config";
import { routing } from "@/i18n/routing";
import { finishSignIn, type SignInError } from "@/lib/auth/sign-in";
import { createClient } from "@/lib/supabase/server";

export type LoginState = {
    step: "email" | "code";
    email: string;
    error?: SignInError | "email_invalid" | "code_format";
    /** Changes on every send, so the form can announce a re-sent code. */
    sentAt?: number;
};

const emailSchema = z.email().max(254);
const codeSchema = z.string().regex(/^\d{6}$/);

/** The origin the browser used, for links back to this site (Supabase checks its allow-list). */
async function siteOrigin() {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "http";
    return host ? `${proto}://${host}` : process.env.NEXT_PUBLIC_SITE_URL!;
}

/**
 * The login form. `intent`: "send" (email → code), "verify" (code → session) or
 * "change" (back to the email step).
 */
export async function login(
    prev: LoginState,
    formData: FormData,
): Promise<LoginState> {
    switch (formData.get("intent")) {
        case "verify":
            return verifyCode(prev, formData);
        case "change":
            return { step: "email", email: prev.email };
        default:
            return sendCode(prev, formData);
    }
}

/**
 * Sends a sign-in code (and link) to an invited email. The answer is the same whether
 * or not the email is invited, so the page never reveals who has an account.
 */
async function sendCode(
    _prev: LoginState,
    formData: FormData,
): Promise<LoginState> {
    const raw = String(formData.get("email") ?? "").trim();
    const parsed = emailSchema.safeParse(raw);
    if (!parsed.success) {
        return { step: "email", email: raw, error: "email_invalid" };
    }
    const email = parsed.data.toLowerCase();

    const supabase = await createClient();
    // Errors (not invited, too many requests) are deliberately not shown.
    await supabase.auth.signInWithOtp({
        email,
        options: {
            shouldCreateUser: false,
            emailRedirectTo: `${await siteOrigin()}/admin/auth/callback`,
        },
    });

    return { step: "code", email, sentAt: Date.now() };
}

/** Signs in with the 6-digit code from the email. */
async function verifyCode(
    prev: LoginState,
    formData: FormData,
): Promise<LoginState> {
    const email = emailSchema.safeParse(String(formData.get("email") ?? ""));
    if (!email.success) return { step: "email", email: "" };

    const code = codeSchema.safeParse(
        String(formData.get("code") ?? "").replace(/\s/g, ""),
    );
    if (!code.success) {
        return {
            ...prev,
            step: "code",
            email: email.data,
            error: "code_format",
        };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
        email: email.data,
        token: code.data,
        type: "email",
    });
    // Wrong, expired, already used, or the account is banned: one message for all.
    if (error || !data.user) {
        return {
            ...prev,
            step: "code",
            email: email.data,
            error: "code_invalid",
        };
    }

    const result = await finishSignIn(supabase, data.user);
    if (result !== "ok") {
        return { step: "email", email: email.data, error: result };
    }
    redirect("/admin");
}

/** Starts Google sign-in; Supabase sends the user back to /admin/auth/callback. */
export async function signInWithGoogle() {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${await siteOrigin()}/admin/auth/callback` },
    });
    if (error || !data.url) redirect("/admin/login?error=google_failed");
    redirect(data.url);
}

/** Language switch on the login page (before there is a profile to store it on). */
export async function setLoginLocale(formData: FormData) {
    const locale = String(formData.get("locale") ?? "");
    if (!hasLocale(routing.locales, locale)) return;
    (await cookies()).set(LOCALE_COOKIE, locale, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
    });
}
