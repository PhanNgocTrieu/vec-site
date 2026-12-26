import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ImageDown, ShieldUser } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DoneToast } from "@/components/admin/DoneToast";
import { FreshForm } from "@/components/admin/FreshForm";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { picOptions } from "../plans/pic-options";
import { loadLeaderTeam } from "./chart";
import { OrgChart } from "./OrgChart";
import { UnitLists } from "./UnitLists";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Leaders");
    return { title: t("title") };
}

/**
 * Management → Leader team (spec 3.2; decisions 20, 66): the org chart of positions, then
 * the people of each unit. Information only: admin permissions stay in Settings → Users.
 * members.view reads; members.manage changes the people; org_chart.manage also orders them
 * and sets who oversees each department and cell group.
 */
export default async function LeadersPage() {
    const user = await requirePermission("members.view");
    const canManage = can(user, "members.manage");
    const t = await getTranslations("Leaders");
    const tc = await getTranslations("OrgChart");
    const locale = await getLocale();

    const supabase = await createClient();
    const [{ chart, ...team }, members] = await Promise.all([
        loadLeaderTeam(supabase, locale),
        canManage
            ? picOptions(supabase, locale).then((o) =>
                  o.members.map((m) => m.label),
              )
            : [],
    ]);

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast messages={{ removed: t("removed") }} />
            </Suspense>
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    <div className="flex flex-wrap gap-2">
                        {canManage && (
                            <Button asChild variant="outline">
                                <Link href="/admin/functions/roles">
                                    <ShieldUser aria-hidden />
                                    {t("rolesLink")}
                                </Link>
                            </Button>
                        )}
                        <Button asChild>
                            <a href="/admin/leaders/image" download>
                                <ImageDown aria-hidden />
                                {tc("image")}
                            </a>
                        </Button>
                    </div>
                }
            />
            <section
                aria-labelledby="org-chart"
                className="flex flex-col gap-3"
            >
                <h2
                    id="org-chart"
                    className="text-heading font-heading text-xl font-semibold"
                >
                    {tc("title")}
                </h2>
                <OrgChart chart={chart} />
            </section>
            <FreshForm>
                <UnitLists
                    team={team}
                    members={members}
                    canManage={canManage}
                    canArrange={can(user, "org_chart.manage")}
                />
            </FreshForm>
        </div>
    );
}
