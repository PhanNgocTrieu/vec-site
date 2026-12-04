import { getLocale, getTranslations } from "next-intl/server";
import { requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { AccountForm } from "./AccountForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

type Named = { name_en: string; name_vi: string; sort_order: number };

/** My account: name and language (editable), email, position, responsibilities, titles. */
export default async function AccountPage() {
    const user = await requireActiveUser();
    const t = await getTranslations("Account");
    const locale = await getLocale();
    const name = (row: Named) => (locale === "vi" ? row.name_vi : row.name_en);
    const bySortOrder = (a: Named, b: Named) => a.sort_order - b.sort_order;

    // Acting as the user: RLS lets everyone read their own assignments and the lookup tables.
    const supabase = await createClient();
    const [position, responsibilities, titles] = await Promise.all([
        supabase
            .from("positions")
            .select("name_en, name_vi, sort_order")
            .eq("code", user.profile.position_code)
            .single(),
        supabase
            .from("user_responsibilities")
            .select("responsibilities(name_en, name_vi, sort_order)")
            .eq("user_id", user.id),
        supabase
            .from("user_titles")
            .select("titles(name_en, name_vi, sort_order)")
            .eq("user_id", user.id),
    ]);
    if (position.error) throw position.error;
    if (responsibilities.error) throw responsibilities.error;
    if (titles.error) throw titles.error;

    const list = (rows: Named[]) =>
        rows.length ? rows.sort(bySortOrder).map(name).join(", ") : t("none");

    const details: [string, string][] = [
        [t("email"), user.profile.email],
        [t("position"), name(position.data)],
        [
            t("responsibilities"),
            list(responsibilities.data.map((r) => r.responsibilities)),
        ],
        [t("titles"), list(titles.data.map((r) => r.titles))],
    ];

    return (
        <section className="flex flex-col gap-8">
            <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                {t("title")}
            </h1>

            <AccountForm
                defaults={{
                    fullName: user.profile.full_name,
                    locale: user.profile.locale === "vi" ? "vi" : "en",
                }}
            />

            <div className="flex max-w-md flex-col gap-3">
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                    {details.map(([label, value]) => (
                        <div key={label} className="contents">
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
                <p className="text-muted-foreground text-sm">
                    {t("managedByAdmin")}
                </p>
            </div>
        </section>
    );
}
