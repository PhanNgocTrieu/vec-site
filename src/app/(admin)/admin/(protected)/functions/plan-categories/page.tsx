import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Tags, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("PlanCategories");
    return { title: t("title") };
}

/**
 * Functions → Plan categories (spec 3.5, decision 35): the kinds of plan. plans.manage adds,
 * edits and deletes; plans.view reads. A category that plans use cannot be deleted.
 */
export default async function PlanCategoriesPage() {
    const user = await requirePermission("plans.view");
    const canManage = can(user, "plans.manage");
    const t = await getTranslations("PlanCategories");
    const locale = await getLocale();

    const supabase = await createClient();
    const [categories, plans] = await Promise.all([
        supabase
            .from("plan_categories")
            .select("id, name_en, name_vi")
            .order("sort_order")
            .order("name_en"),
        supabase.from("plans").select("category_id"),
    ]);
    if (categories.error) throw categories.error;
    if (plans.error) throw plans.error;
    const pick = (en: string | null, vi: string | null) =>
        (locale === "vi" ? vi || en : en || vi) ?? "";
    const rows = categories.data.map((r) => ({
        id: r.id,
        name: pick(r.name_en, r.name_vi),
        plans: plans.data.filter((p) => p.category_id === r.id).length,
    }));
    const name = (r: (typeof rows)[number]) =>
        canManage ? (
            <Link
                href={`/admin/functions/plan-categories/${r.id}`}
                className="text-heading font-semibold break-words underline-offset-4 hover:underline"
            >
                {r.name}
            </Link>
        ) : (
            <span className="font-semibold break-words">{r.name}</span>
        );

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast
                    messages={{ added: t("added"), deleted: t("deleted") }}
                />
            </Suspense>
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    canManage && (
                        <Button asChild>
                            <Link href="/admin/functions/plan-categories/new">
                                <Plus aria-hidden />
                                {t("add")}
                            </Link>
                        </Button>
                    )
                }
            />
            <DataTableCard
                headingId="plan-categories"
                title={t("title")}
                count={rows.length}
                empty={
                    rows.length === 0 ? (
                        <EmptyState
                            icon={Tags}
                            headingLevel="h3"
                            title={t("empty")}
                            body={canManage ? t("emptyBody") : undefined}
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <caption className="sr-only">{t("title")}</caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead scope="col">
                                    {t("columns.name")}
                                </TableHead>
                                <TableHead scope="col" className="text-right">
                                    {t("columns.plans")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => (
                                <TableRow key={r.id} data-category>
                                    <th
                                        scope="row"
                                        className="px-4 py-2 text-left align-middle font-normal"
                                    >
                                        {name(r)}
                                    </th>
                                    <TableCell className="tabular text-right">
                                        {r.plans}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {rows.map((r) => (
                            <RowCard key={r.id}>
                                <div
                                    data-category
                                    className="flex items-start justify-between gap-2"
                                >
                                    {name(r)}
                                    <span className="text-ink-muted text-sm whitespace-nowrap">
                                        {t("plansCount", { count: r.plans })}
                                    </span>
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
