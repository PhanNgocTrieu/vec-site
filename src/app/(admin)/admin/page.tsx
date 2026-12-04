import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { signOut } from "./actions";

// Admin pages render per request (see the admin layout).
export const instant = false;

export default async function AdminHome() {
    const t = await getTranslations("Admin");
    // The sign-out button moves into the admin header in 001 T019.
    return (
        <main className="flex flex-col items-start gap-4 p-6">
            <h1>{t("dashboardTitle")}</h1>
            <form action={signOut}>
                <Button type="submit" variant="outline">
                    {t("signOut")}
                </Button>
            </form>
        </main>
    );
}
