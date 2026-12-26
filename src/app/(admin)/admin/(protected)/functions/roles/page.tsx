import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, ShieldUser } from "lucide-react";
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
import type { CHART_LEVELS } from "@/lib/validation/leaders";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Roles");
    return { title: t("title") };
}

/**
 * Functions → Roles (spec 3.5, decision 20): the roles of the church, with how many
 * people hold each in the leader team. Information only: admin permissions are set in
 * Settings → Users. members.manage adds and edits; members.view reads.
 */
export default async function RolesPage() {
    const user = await requirePermission("members.view");
    const canManage = can(user, "members.manage");
    const t = await getTranslations("Roles");
    const locale = await getLocale();

    const supabase = await createClient();
    const [roles, held] = await Promise.all([
        supabase
            .from("church_roles")
            .select(
                "id, name_en, name_vi, description_en, description_vi, chart_level",
            )
            .order("sort_order")
            .order("name_en"),
        supabase.from("leader_assignments").select("role_id"),
    ]);
    if (roles.error) throw roles.error;
    if (held.error) throw held.error;
    const count = (id: string) =>
        held.data.filter((a) => a.role_id === id).length;
    const pick = (en: string | null, vi: string | null) =>
        (locale === "vi" ? vi || en : en || vi) ?? "";
    const rows = roles.data.map((r) => ({
        id: r.id,
        name: pick(r.name_en, r.name_vi),
        description: pick(r.description_en, r.description_vi),
        block: r.chart_level
            ? t(`blocks.${r.chart_level as (typeof CHART_LEVELS)[number]}`)
            : "-",
        people: count(r.id),
    }));
    const name = (r: (typeof rows)[number]) =>
        canManage ? (
            <Link
                href={`/admin/functions/roles/${r.id}`}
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
                            <Link href="/admin/functions/roles/new">
                                <Plus aria-hidden />
                                {t("add")}
                            </Link>
                        </Button>
                    )
                }
            />
            <DataTableCard
                headingId="role-list"
                title={t("listTitle")}
                count={rows.length}
                empty={
                    rows.length === 0 ? (
                        <EmptyState
                            icon={ShieldUser}
                            headingLevel="h3"
                            title={t("empty")}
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
                                    {t("columns.name")}
                                </TableHead>
                                <TableHead scope="col">
                                    {t("columns.block")}
                                </TableHead>
                                <TableHead scope="col">
                                    {t("columns.description")}
                                </TableHead>
                                <TableHead scope="col" className="text-right">
                                    {t("columns.people")}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => (
                                <TableRow key={r.id} data-role>
                                    <th
                                        scope="row"
                                        className="px-4 py-2 text-left align-middle font-normal"
                                    >
                                        {name(r)}
                                    </th>
                                    <TableCell>{r.block}</TableCell>
                                    <TableCell className="text-ink-muted whitespace-normal">
                                        {r.description}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {r.people}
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
                                <div data-role className="flex flex-col gap-1">
                                    <div className="flex items-start justify-between gap-2">
                                        {name(r)}
                                        <span className="text-ink-muted text-sm whitespace-nowrap">
                                            {t("peopleCount", {
                                                count: r.people,
                                            })}
                                        </span>
                                    </div>
                                    <p className="text-ink-muted text-sm">
                                        {t("columns.block")}: {r.block}
                                    </p>
                                    {r.description && (
                                        <p className="text-ink-muted text-sm">
                                            {r.description}
                                        </p>
                                    )}
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
