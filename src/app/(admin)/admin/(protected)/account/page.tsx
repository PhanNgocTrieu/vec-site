import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { AccountForm } from "./AccountForm";
import { MyDetailsForm } from "./MyDetailsForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Account");
    return { title: t("title") };
}

type Named = { name_en: string; name_vi: string; sort_order: number };

/**
 * Personal information (004 US14, plan D29): the basic details of my own person record,
 * saved without approval (or a reminder when my account is not linked to one), then my
 * account settings: name and language (editable), email, position, responsibilities,
 * titles.
 */
export default async function AccountPage() {
    const user = await requireActiveUser();
    const t = await getTranslations("Account");
    const tme = await getTranslations("MyDetails");
    const locale = await getLocale();
    const name = (row: Named) => (locale === "vi" ? row.name_vi : row.name_en);
    const bySortOrder = (a: Named, b: Named) => a.sort_order - b.sort_order;

    // Acting as the user: RLS lets everyone read their own assignments and the lookup tables.
    const supabase = await createClient();
    const [position, responsibilities, titles, me] = await Promise.all([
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
        supabase.rpc("my_person").maybeSingle(),
    ]);
    if (position.error) throw position.error;
    if (responsibilities.error) throw responsibilities.error;
    if (titles.error) throw titles.error;
    if (me.error) throw me.error;
    const person = me.data;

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
            <PageHeader title={t("title")} />

            <section
                aria-labelledby="my-details"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="my-details"
                    className="font-heading text-heading text-xl font-semibold"
                >
                    {tme("title")}
                </h2>
                {person ? (
                    <>
                        <p className="text-muted-foreground max-w-2xl text-sm">
                            {tme("intro")}
                        </p>
                        <MyDetailsForm
                            version={person.version}
                            defaults={{
                                fullName: person.full_name,
                                otherName: person.other_name ?? "",
                                gender:
                                    person.gender === "male" ||
                                    person.gender === "female"
                                        ? person.gender
                                        : "",
                                birthDate: person.birth_date ?? "",
                                phone: person.phone ?? "",
                                email: person.email ?? "",
                                address: person.address ?? "",
                            }}
                        />
                    </>
                ) : (
                    <p
                        data-not-linked
                        className="bg-info-bg text-info-fg max-w-2xl rounded-md p-3 text-sm"
                    >
                        {tme("notLinked")}
                    </p>
                )}
            </section>

            <section
                aria-labelledby="account-settings"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2
                    id="account-settings"
                    className="font-heading text-heading text-xl font-semibold"
                >
                    {t("settingsHeading")}
                </h2>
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
                                <dt className="text-muted-foreground">
                                    {label}
                                </dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                    <p className="text-muted-foreground text-sm">
                        {t("managedByAdmin")}
                    </p>
                </div>
            </section>
        </section>
    );
}
