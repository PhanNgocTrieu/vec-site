import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import Link from "next/link";
import { UserStar } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { loadOrgChart } from "../data";
import { ChartEditor } from "./ChartEditor";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("OrgChart");
    return { title: t("editTitle") };
}

/**
 * The chart's own settings (org_chart.manage: Head Unit, Core Team Leader, System admin and
 * Sub-admin): who oversees each group and the order of the boxes.
 */
export default async function EditOrgChartPage() {
    await requirePermission("org_chart.manage");
    const t = await getTranslations("OrgChart");
    const chart = await loadOrgChart(await createClient(), await getLocale());

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("editTitle")}
                description={t("editIntro")}
                crumbs={[{ label: t("title"), href: "/admin/org-chart" }]}
                actions={
                    <Button asChild variant="outline">
                        <Link href="/admin/leaders">
                            <UserStar aria-hidden />
                            {t("peopleLink")}
                        </Link>
                    </Button>
                }
            />
            <FreshForm>
                <ChartEditor
                    overseers={[...chart.coreLeaders, ...chart.core]}
                    groups={[...chart.departments, ...chart.cellGroups]}
                    levels={[
                        { name: t("headUnit"), boxes: chart.headUnit },
                        // The leader stays in the middle; only the members are ordered.
                        { name: t("coreTeam"), boxes: chart.core },
                    ]}
                />
            </FreshForm>
        </div>
    );
}
