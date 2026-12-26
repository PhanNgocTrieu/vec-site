import type { Metadata } from "next";
import Link from "next/link";
import { ImageDown, Pencil } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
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
 * cell groups. members.view reads; org_chart.manage changes it on its own page (edit/).
 */
export default async function OrgChartPage() {
    const user = await requirePermission("members.view");
    const t = await getTranslations("OrgChart");
    const chart = await loadOrgChart(await createClient(), await getLocale());
    const canEdit = can(user, "org_chart.manage");

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    <div className="flex flex-wrap gap-2">
                        {canEdit && (
                            <Button asChild variant="outline">
                                <Link href="/admin/org-chart/edit">
                                    <Pencil aria-hidden />
                                    {t("editTitle")}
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
        </div>
    );
}
