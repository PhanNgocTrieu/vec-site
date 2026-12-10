import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/PageHeader";
import { getLocale, getTranslations } from "next-intl/server";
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
 * One household (004 US3): name, shared address, its people. With member_changes.request
 * (plan D31): suggest a new name or address (when someone in it is in the user's scope),
 * another relation or removing someone in scope, or adding someone; each is sent for
 * approval. Archived households (nobody left) still open, so someone can be added back.
 */
export default async function HouseholdPage({
    params,
}: PageProps<"/admin/households/[id]">) {
    const user = await requireAnyPermission(HOUSEHOLD_PAGE_PERMISSIONS);
    const canRequest = can(user, "member_changes.request");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Households");
    const tMembers = await getTranslations("Members");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: household, error } = await supabase
        .from("households")
        .select(
            "id, name, address, archived_at, version, people (id, full_name, household_relation)",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!household) notFound();
    // Who the user may suggest changes for (plan D31): the household, and each person.
    const [householdScope, ...personScopes] = canRequest
        ? await Promise.all([
              supabase.rpc("household_change_scope", {
                  p_household_id: household.id,
              }),
              ...household.people.map((p) =>
                  supabase.rpc("member_change_scope", { p_person_id: p.id }),
              ),
          ])
        : [];
    for (const r of [householdScope, ...personScopes])
        if (r?.error) throw r.error;
    const inScope = new Set(
        household.people
            .filter((_, i) => personScopes[i]?.data === true)
            .map((p) => p.id),
    );
    const canEditDetails = householdScope?.data === true;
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
            inScope: inScope.has(p.id),
        }));

    return (
        <section className="flex flex-col gap-8">
            <PageHeader
                title={household.name}
                crumbs={[
                    { label: tMembers("title"), href: "/admin/people" },
                    { label: t("title"), href: "/admin/households" },
                ]}
                description={household.address ?? undefined}
            />
            {household.archived_at && (
                <p className="bg-info-bg text-info-fg rounded-md p-3 text-sm">
                    {t("archivedNotice")}
                </p>
            )}

            <section
                aria-labelledby="members"
                className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
            >
                <h2 id="members" className="text-heading text-xl font-semibold">
                    {t("members")}
                </h2>
                <HouseholdMembers
                    householdId={household.id}
                    householdName={household.name}
                    members={members}
                    canRequest={canRequest}
                />
            </section>

            {canEditDetails && (
                <section
                    aria-labelledby="details"
                    className="border-line bg-surface shadow-card rounded-card flex flex-col gap-4 border p-4 md:p-6"
                >
                    <h2
                        id="details"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("details")}
                    </h2>
                    <HouseholdForm
                        householdId={household.id}
                        version={household.version}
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
