import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Building2, Plus } from "lucide-react";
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
import { StatusBadge } from "@/components/ui/status-badge";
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
import { DeleteDepartment } from "./DeleteDepartment";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Functions.departments");
    return { title: t("title") };
}

/**
 * Functions → Departments (spec 3.5): the list of the church's departments, current and
 * archived, where groups.manage adds, renames and deletes them (groups.view reads).
 * Members and meeting times are managed in Management → Departments.
 */
export default async function FunctionsDepartmentsPage() {
    const user = await requirePermission("groups.view");
    const canManage = can(user, "groups.manage");
    const t = await getTranslations("Functions.departments");
    const tg = await getTranslations("Groups");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("groups")
        .select("id, name_en, name_vi, archived_at")
        .eq("kind", "ministry");
    if (error) throw error;
    const name = (g: (typeof data)[number]) =>
        (locale === "vi" ? g.name_vi || g.name_en : g.name_en || g.name_vi) ??
        "";
    const departments = data.sort(
        (a, b) =>
            Number(!!a.archived_at) - Number(!!b.archived_at) ||
            name(a).localeCompare(name(b), locale),
    );

    const status = (g: (typeof data)[number]) => (
        <StatusBadge
            domain="group"
            status={g.archived_at ? "archived" : "active"}
            label={g.archived_at ? t("archived") : t("active")}
        />
    );
    const actions = (g: (typeof data)[number]) =>
        canManage && (
            <div className="flex flex-wrap items-start justify-end gap-1">
                <Button asChild variant="ghost" size="sm">
                    <Link
                        href={`/admin/groups/${g.id}#details`}
                        aria-label={t("editLabel", { name: name(g) })}
                    >
                        {t("edit")}
                    </Link>
                </Button>
                <DeleteDepartment id={g.id} name={name(g)} />
            </div>
        );

    return (
        <div className="flex flex-col gap-6">
            <Suspense>
                <DoneToast messages={{ deleted: t("deleted") }} />
            </Suspense>
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    canManage && (
                        <Button asChild>
                            <Link href="/admin/groups/new?kind=ministry">
                                <Plus aria-hidden />
                                {t("add")}
                            </Link>
                        </Button>
                    )
                }
            />
            <DataTableCard
                headingId="department-list"
                title={t("listTitle")}
                count={departments.length}
                empty={
                    departments.length === 0 ? (
                        <EmptyState
                            icon={Building2}
                            headingLevel="h3"
                            title={tg("empty")}
                            body={canManage ? t("emptyBody") : undefined}
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <caption className="sr-only">{t("listTitle")}</caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead scope="col">
                                    {tg("fields.nameEn")}
                                </TableHead>
                                <TableHead scope="col">
                                    {tg("fields.nameVi")}
                                </TableHead>
                                <TableHead scope="col">{t("status")}</TableHead>
                                {canManage && (
                                    <TableHead scope="col">
                                        <span className="sr-only">
                                            {t("actions")}
                                        </span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {departments.map((g) => (
                                <TableRow key={g.id} data-department>
                                    <th
                                        scope="row"
                                        className="px-4 py-2 text-left align-middle font-medium"
                                    >
                                        <Link
                                            href={`/admin/groups/${g.id}`}
                                            className="text-heading underline-offset-4 hover:underline"
                                        >
                                            {g.name_en || "—"}
                                        </Link>
                                    </th>
                                    <TableCell>{g.name_vi || "—"}</TableCell>
                                    <TableCell>{status(g)}</TableCell>
                                    {canManage && (
                                        <TableCell className="text-right">
                                            {actions(g)}
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {departments.map((g) => (
                            <RowCard key={g.id}>
                                <div
                                    data-department
                                    className="flex flex-col gap-2"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <Link
                                            href={`/admin/groups/${g.id}`}
                                            className="text-heading font-semibold break-words underline-offset-4 hover:underline"
                                        >
                                            {name(g)}
                                        </Link>
                                        {status(g)}
                                    </div>
                                    {actions(g)}
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
