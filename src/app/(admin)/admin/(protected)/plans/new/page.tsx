import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { FORBIDDEN_PATH, requireActiveUser } from "@/lib/auth/permissions";
import { vietnamToday } from "@/lib/attendance/dates";
import { planGroupName } from "@/lib/ministries/pinned";
import { createClient } from "@/lib/supabase/server";
import { assignablePeople, planGroups } from "@/lib/ministries/data";
import { PlanForm } from "../PlanForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("newHeading") };
}

/** Add a plan to a group the user edits (009 US1, plan D3). */
export default async function NewPlanPage({
    searchParams,
}: PageProps<"/admin/plans/new">) {
    const user = await requireActiveUser();
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const params = await searchParams;
    const supabase = await createClient();
    const groups = (await planGroups(supabase, locale)).filter(
        (g) => g.canEdit,
    );
    if (groups.length === 0) redirect(FORBIDDEN_PATH);
    const people = await assignablePeople(supabase);
    const picked =
        typeof params.group === "string" &&
        groups.some((g) => g.id === params.group)
            ? params.group
            : groups.length === 1
              ? groups[0].id
              : "";
    const today = vietnamToday();

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("newHeading")}
                crumbs={[{ label: t("title"), href: "/admin/plans" }]}
                description={t("newIntro")}
            />
            <PlanForm
                defaults={{
                    groupId: picked,
                    title: "",
                    description: "",
                    startsOn: today,
                    endsOn: today,
                    ownerId: people.some((p) => p.id === user.id)
                        ? user.id
                        : "",
                    status: "active",
                }}
                groups={groups.map((g) => ({
                    value: g.id,
                    label: planGroupName(g, locale),
                }))}
                people={people.map((p) => ({ value: p.id, label: p.fullName }))}
            />
        </section>
    );
}
