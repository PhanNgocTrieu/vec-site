import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import Link from "next/link";
import { UserStar } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { picOptions } from "../../plans/pic-options";
import { loadOrgChart } from "../data";
import { ChartEditor } from "./ChartEditor";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("OrgChart");
    return { title: t("editTitle") };
}

/**
 * The people of the chart (org_chart.manage: Head Unit, Core Team Leader, System admin and
 * Sub-admin): Head Unit, Core Team and its leader, each group and who oversees it.
 */
export default async function EditOrgChartPage() {
    await requirePermission("org_chart.manage");
    const t = await getTranslations("OrgChart");
    const supabase = await createClient();
    const locale = await getLocale();
    const [chart, pics] = await Promise.all([
        loadOrgChart(supabase, locale),
        picOptions(supabase, locale),
    ]);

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
                    headUnit={chart.headUnit}
                    coreLeaders={chart.coreLeaders}
                    core={chart.core}
                    departments={chart.departments}
                    cellGroups={chart.cellGroups}
                    members={pics.members.map((m) => m.label)}
                />
            </FreshForm>
        </div>
    );
}
