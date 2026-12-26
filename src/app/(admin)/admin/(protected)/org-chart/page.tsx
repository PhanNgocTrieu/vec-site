import type { Metadata } from "next";
import Link from "next/link";
import { ImageDown, UserStar } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { ChartEditor } from "./ChartEditor";
import { loadOrgChart } from "./data";
import { OrgChart } from "./OrgChart";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("OrgChart");
    return { title: t("title") };
}

/**
 * Management → Org chart (owner, 2026-12-26): drawn from the leader team, departments and
 * cell groups. members.view reads; who may manage both members and groups sets who
 * oversees each group and the order of the boxes.
 */
export default async function OrgChartPage() {
    const user = await requirePermission("members.view");
    const t = await getTranslations("OrgChart");
    const chart = await loadOrgChart(await createClient(), await getLocale());
    const canEdit = can(user, "members.manage") && can(user, "groups.manage");

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    <div className="flex flex-wrap gap-2">
                        {canEdit && (
                            <Button asChild variant="outline">
                                <Link href="/admin/leaders">
                                    <UserStar aria-hidden />
                                    {t("peopleLink")}
                                </Link>
                            </Button>
                        )}
                        <Button asChild>
                            <a href="/admin/org-chart/image" download>
                                <ImageDown aria-hidden />
                                {t("image")}
                            </a>
                        </Button>
                    </div>
                }
            />
            <OrgChart chart={chart} />
            {canEdit && (
                <ChartEditor
                    overseers={[...chart.coreLeaders, ...chart.core]}
                    groups={[...chart.departments, ...chart.cellGroups]}
                    levels={[
                        { name: t("headUnit"), boxes: chart.headUnit },
                        // The leader stays in the middle; only the members are ordered.
                        { name: t("coreTeam"), boxes: chart.core },
                    ]}
                />
            )}
        </div>
    );
}
