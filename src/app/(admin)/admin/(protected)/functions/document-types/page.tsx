import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FileText, Plus } from "lucide-react";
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
import { DOCUMENT_PARTS } from "@/lib/validation/documents";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("DocumentTypes");
    return { title: t("title") };
}

/**
 * Functions → Documents (spec 3.5, decision 33): the types (categories) documents are
 * filed under, for both parts. documents.manage adds, edits and deletes; documents.view
 * reads. A type that documents use cannot be deleted.
 */
export default async function DocumentTypesPage() {
    const user = await requirePermission("documents.view");
    const canManage = can(user, "documents.manage");
    const t = await getTranslations("DocumentTypes");
    const locale = await getLocale();

    const supabase = await createClient();
    const [types, docs] = await Promise.all([
        supabase
            .from("document_types")
            .select("id, part, name_en, name_vi")
            .order("sort_order")
            .order("name_en"),
        supabase.from("documents").select("type_id"),
    ]);
    if (types.error) throw types.error;
    if (docs.error) throw docs.error;
    const used = (id: string) =>
        docs.data.filter((d) => d.type_id === id).length;
    const pick = (en: string | null, vi: string | null) =>
        (locale === "vi" ? vi || en : en || vi) ?? "";
    const rows = types.data.map((r) => ({
        id: r.id,
        part: r.part,
        name: pick(r.name_en, r.name_vi),
        documents: used(r.id),
    }));
    const name = (r: (typeof rows)[number]) =>
        canManage ? (
            <Link
                href={`/admin/functions/document-types/${r.id}`}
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
                            <Link href="/admin/functions/document-types/new">
                                <Plus aria-hidden />
                                {t("add")}
                            </Link>
                        </Button>
                    )
                }
            />
            {DOCUMENT_PARTS.map((part) => {
                const list = rows.filter((r) => r.part === part);
                return (
                    <DataTableCard
                        key={part}
                        headingId={`types-${part}`}
                        title={t(`parts.${part}`)}
                        count={list.length}
                        empty={
                            list.length === 0 ? (
                                <EmptyState
                                    icon={FileText}
                                    headingLevel="h3"
                                    title={t("empty")}
                                    body={
                                        canManage ? t("emptyBody") : undefined
                                    }
                                />
                            ) : undefined
                        }
                        table={
                            <Table>
                                <caption className="sr-only">
                                    {t(`parts.${part}`)}
                                </caption>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead scope="col">
                                            {t("columns.name")}
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="text-right"
                                        >
                                            {t("columns.documents")}
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {list.map((r) => (
                                        <TableRow key={r.id} data-type>
                                            <th
                                                scope="row"
                                                className="px-4 py-2 text-left align-middle font-normal"
                                            >
                                                {name(r)}
                                            </th>
                                            <TableCell className="tabular text-right">
                                                {r.documents}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        }
                        cards={
                            <RowCards>
                                {list.map((r) => (
                                    <RowCard key={r.id}>
                                        <div
                                            data-type
                                            className="flex items-start justify-between gap-2"
                                        >
                                            {name(r)}
                                            <span className="text-ink-muted text-sm whitespace-nowrap">
                                                {t("documentsCount", {
                                                    count: r.documents,
                                                })}
                                            </span>
                                        </div>
                                    </RowCard>
                                ))}
                            </RowCards>
                        }
                    />
                );
            })}
        </div>
    );
}
