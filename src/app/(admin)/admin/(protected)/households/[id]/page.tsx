import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { HOUSEHOLD_PAGE_PERMISSIONS } from "@/lib/members/access";
import { createClient } from "@/lib/supabase/server";
import { RELATIONS, type Relation } from "@/lib/validation/household";
import { HouseholdForm } from "../HouseholdForm";
import { HouseholdMembers } from "./HouseholdMembers";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Households");
    return { title: t("detailTitle") };
}

/**
 * One household (004 US3): name, shared address, its people. With members.manage: edit,
 * add (moving someone from another household), change relations, remove. Archived
 * households (nobody left) still open, so someone can be added back.
 */
export default async function HouseholdPage({
    params,
}: PageProps<"/admin/households/[id]">) {
    const user = await requireAnyPermission(HOUSEHOLD_PAGE_PERMISSIONS);
    const canManage = can(user, "members.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Households");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: household, error } = await supabase
        .from("households")
        .select(
            "id, name, address, archived_at, people (id, full_name, household_relation)",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!household) notFound();
    const rank = (r: string | null) => RELATIONS.indexOf(r as Relation);
    const members = [...household.people]
        .sort(
            (a, b) =>
                rank(a.household_relation) - rank(b.household_relation) ||
                a.full_name.localeCompare(b.full_name, locale),
        )
        .map((p) => ({
            id: p.id,
            fullName: p.full_name,
            relation: (p.household_relation ?? "other") as Relation,
        }));

    return (
        <section className="flex flex-col gap-8">
            <div className="flex flex-col gap-1">
                <Link
                    href="/admin/households"
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToList")}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {household.name}
                </h1>
                {household.address && (
                    <p className="text-muted-foreground text-sm">
                        {household.address}
                    </p>
                )}
                {household.archived_at && (
                    <p className="bg-muted rounded-lg p-3 text-sm">
                        {t("archivedNotice")}
                    </p>
                )}
            </div>

            <section aria-labelledby="members" className="flex flex-col gap-3">
                <h2 id="members" className="text-lg font-semibold">
                    {t("members")}
                </h2>
                <HouseholdMembers
                    householdId={household.id}
                    householdName={household.name}
                    members={members}
                    canManage={canManage}
                />
            </section>

            {canManage && (
                <section
                    aria-labelledby="details"
                    className="flex flex-col gap-3"
                >
                    <h2 id="details" className="text-lg font-semibold">
                        {t("details")}
                    </h2>
                    <HouseholdForm
                        householdId={household.id}
                        defaults={{
                            name: household.name,
                            address: household.address ?? "",
                        }}
                    />
                </section>
            )}
        </section>
    );
}
