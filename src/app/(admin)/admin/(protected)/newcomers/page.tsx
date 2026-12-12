import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { UserPlus } from "lucide-react";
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
import { formatDay } from "@/lib/finance/format";
import { createClient } from "@/lib/supabase/server";
import { EraseNewcomer } from "./EraseNewcomer";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Newcomers");
    return { title: t("title") };
}

/**
 * Newcomers who visited (005 US2, plan D8): the whole leadership follows them up; only
 * the Secretary records them (on the Sunday service page), corrects them (spec v0.9) and
 * erases one on request.
 */
export default async function NewcomersPage() {
    const user = await requirePermission("newcomers.view");
    const t = await getTranslations("Newcomers");
    const locale = await getLocale();
    const manage = can(user, "newcomers.manage");

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("newcomer_list");
    if (error) throw error;
    const day = (d: string | null) => (d ? formatDay(d, locale) : "-");
    const contact = (n: { phone: string | null; email: string | null }) =>
        [n.phone, n.email].filter(Boolean).join(" · ");

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />
            <Suspense>
                <DoneToast messages={{ saved: t("saved") }} />
            </Suspense>
            <DataTableCard
                headingId="newcomers-list"
                title={t("listTitle")}
                count={data.length}
                empty={
                    data.length === 0 ? (
                        <EmptyState
                            icon={UserPlus}
                            headingLevel="h3"
                            title={t("empty")}
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t("columns.name")}</TableHead>
                                <TableHead>{t("columns.contact")}</TableHead>
                                <TableHead>{t("columns.firstVisit")}</TableHead>
                                <TableHead>{t("columns.lastVisit")}</TableHead>
                                <TableHead className="text-right">
                                    {t("columns.visits")}
                                </TableHead>
                                <TableHead>{t("columns.note")}</TableHead>
                                {manage && (
                                    <TableHead>
                                        <span className="sr-only">
                                            {t("columns.actions")}
                                        </span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.map((n) => (
                                <TableRow key={n.id} data-newcomer={n.id}>
                                    <TableCell className="font-medium">
                                        {n.full_name}
                                    </TableCell>
                                    <TableCell className="break-all">
                                        {contact(n)}
                                    </TableCell>
                                    <TableCell>{day(n.first_visit)}</TableCell>
                                    <TableCell>{day(n.last_visit)}</TableCell>
                                    <TableCell className="tabular text-right">
                                        {n.visits}
                                    </TableCell>
                                    <TableCell className="max-w-64 break-words whitespace-normal">
                                        {n.note}
                                    </TableCell>
                                    {manage && (
                                        <TableCell className="text-right">
                                            <span className="flex items-start justify-end gap-2">
                                                <EditLink
                                                    id={n.id}
                                                    label={t("edit")}
                                                    aria={t("editLabel", {
                                                        name: n.full_name,
                                                    })}
                                                />
                                                <EraseNewcomer
                                                    id={n.id}
                                                    name={n.full_name}
                                                />
                                            </span>
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {data.map((n) => (
                            <RowCard key={n.id} className="flex flex-col gap-1">
                                <p className="text-ink font-semibold">
                                    {n.full_name}
                                </p>
                                <p className="text-muted-foreground text-sm break-all">
                                    {contact(n)}
                                </p>
                                <p className="text-sm">
                                    {t("cardVisits", {
                                        count: n.visits,
                                        first: day(n.first_visit),
                                        last: day(n.last_visit),
                                    })}
                                </p>
                                {n.note && (
                                    <p className="text-sm break-words">
                                        {n.note}
                                    </p>
                                )}
                                {manage && (
                                    <span className="flex items-start justify-end gap-2">
                                        <EditLink
                                            id={n.id}
                                            label={t("edit")}
                                            aria={t("editLabel", {
                                                name: n.full_name,
                                            })}
                                        />
                                        <EraseNewcomer
                                            id={n.id}
                                            name={n.full_name}
                                        />
                                    </span>
                                )}
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}

function EditLink({
    id,
    label,
    aria,
}: {
    id: string;
    label: string;
    aria: string;
}) {
    return (
        <Button asChild variant="outline" size="sm">
            <Link href={`/admin/newcomers/${id}`} aria-label={aria}>
                {label}
            </Link>
        </Button>
    );
}
