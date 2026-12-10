import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { HOUSEHOLD_PAGE_PERMISSIONS } from "@/lib/members/access";
import { createClient } from "@/lib/supabase/server";
import { RELATIONS, type Relation } from "@/lib/validation/household";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Households");
    return { title: t("title") };
}

/**
 * Households (004 US3): those with at least one person (archived ones are hidden), for
 * everyone with members.view. Group leads use "My groups" instead (plan D18). A new
 * household is suggested and approved like any change (plan D31).
 */
export default async function HouseholdsPage({
    searchParams,
}: PageProps<"/admin/households">) {
    const user = await requireAnyPermission(HOUSEHOLD_PAGE_PERMISSIONS);
    const canRequest = can(user, "member_changes.request");
    const { done } = await searchParams;
    const t = await getTranslations("Households");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("households")
        .select("id, name, address, people (id, full_name, household_relation)")
        .is("archived_at", null);
    if (error) throw error;
    const rank = (r: string | null) => RELATIONS.indexOf(r as Relation);
    const households = data
        .map((h) => ({
            ...h,
            people: [...h.people].sort(
                (a, b) =>
                    rank(a.household_relation) - rank(b.household_relation) ||
                    a.full_name.localeCompare(b.full_name, locale),
            ),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, locale));

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                        {t("title")}
                    </h1>
                    <p className="text-muted-foreground text-sm" role="status">
                        {t("count", { count: households.length })}
                    </p>
                </div>
                {canRequest && (
                    <Button asChild size="lg" className="h-10 px-4">
                        <Link href="/admin/households/new">
                            {t("addButton")}
                        </Link>
                    </Button>
                )}
            </div>

            {done === "sent" && (
                <p role="status" className="bg-muted rounded-lg p-3 text-sm">
                    {t("requestSent")}
                </p>
            )}

            {households.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center">
                    {t("empty")}
                </p>
            ) : (
                <ul className="flex flex-col divide-y rounded-lg border">
                    {households.map((h) => (
                        <li key={h.id} data-household className="p-3 text-sm">
                            <Link
                                href={`/admin/households/${h.id}`}
                                data-household-name
                                className="font-medium underline-offset-4 hover:underline"
                            >
                                {h.name}
                            </Link>
                            {h.address && (
                                <p className="text-muted-foreground">
                                    {h.address}
                                </p>
                            )}
                            <p>{h.people.map((p) => p.full_name).join(", ")}</p>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
