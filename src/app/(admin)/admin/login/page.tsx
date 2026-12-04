import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { SIGN_IN_ERRORS, type SignInError } from "@/lib/auth/sign-in";
import { setLoginLocale, signInWithGoogle } from "./actions";
import { LoginForm } from "./LoginForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export default async function LoginPage({
    searchParams,
}: PageProps<"/admin/login">) {
    // Already signed in with an active account: go straight to the admin.
    if ((await getCurrentUser())?.profile?.status === "active")
        redirect("/admin");

    const t = await getTranslations();
    const locale = await getLocale();
    const { error } = await searchParams;
    const initialError = SIGN_IN_ERRORS.find(
        (e): e is SignInError => e === error,
    );

    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-6 py-10">
            <div className="flex items-center justify-between">
                <Logo size={48} />
                <form action={setLoginLocale}>
                    <input
                        type="hidden"
                        name="locale"
                        value={locale === "vi" ? "en" : "vi"}
                    />
                    <Button type="submit" variant="link" className="px-0">
                        {t("Login.switchLanguage")}
                    </Button>
                </form>
            </div>
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("Admin.loginTitle")}
                </h1>
                <p className="text-muted-foreground text-sm">
                    {t("Login.intro")}
                </p>
            </div>

            <LoginForm initialError={initialError} />

            <div className="text-muted-foreground flex items-center gap-3 text-sm">
                <span className="bg-border h-px flex-1" />
                {t("Login.or")}
                <span className="bg-border h-px flex-1" />
            </div>
            <form action={signInWithGoogle}>
                <Button
                    type="submit"
                    variant="outline"
                    size="lg"
                    className="h-10 w-full"
                >
                    {t("Login.google")}
                </Button>
            </form>
        </main>
    );
}
