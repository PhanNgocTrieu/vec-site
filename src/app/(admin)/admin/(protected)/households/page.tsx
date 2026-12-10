import { Suspense } from "react";
import { House, Plus } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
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
export default async function HouseholdsPage() {
    const user = await requireAnyPermission(HOUSEHOLD_PAGE_PERMISSIONS);
    const canRequest = can(user, "member_changes.request");
    const tMembers = await getTranslations("Members");
    const t = await getTranslations("Households");
    const tAdmin = await getTranslations("Admin");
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
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                crumbs={[{ label: tMembers("title"), href: "/admin/people" }]}
                description={
                    <span role="status">
                        {t("count", { count: households.length })}
                    </span>
                }
                actions={
                    canRequest && (
                        <Button asChild>
                            <Link href="/admin/households/new">
                                <Plus aria-hidden />
                                {t("addButton")}
                            </Link>
                        </Button>
                    )
                }
            />

            <Suspense>
                <DoneToast messages={{ sent: t("requestSent") }} />
            </Suspense>

            <DataTableCard
                headingId="household-list"
                title={tAdmin("listTitle")}
                count={households.length}
                empty={
                    households.length === 0 ? (
                        <EmptyState
                            icon={House}
                            headingLevel="h3"
                            title={t("empty")}
                        />
                    ) : undefined
                }
                cards={
                    <RowCards>
                        {households.map((h) => (
                            <RowCard key={h.id}>
                                <div
                                    data-household
                                    className="flex flex-col gap-1"
                                >
                                    <Link
                                        href={`/admin/households/${h.id}`}
                                        data-household-name
                                        className="text-ink font-semibold underline-offset-4 hover:underline"
                                    >
                                        {h.name}
                                    </Link>
                                    {h.address && (
                                        <p className="text-ink-muted text-sm">
                                            {h.address}
                                        </p>
                                    )}
                                    {h.people.length > 0 && (
                                        <ul
                                            aria-label={h.name}
                                            className="mt-1 flex flex-wrap gap-x-4 gap-y-2"
                                        >
                                            {h.people.map((p) => (
                                                <li
                                                    key={p.id}
                                                    className="flex items-center gap-2 text-sm"
                                                >
                                                    <InitialsAvatar
                                                        id={p.id}
                                                        name={p.full_name}
                                                        size="sm"
                                                    />
                                                    {p.full_name}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
