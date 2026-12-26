import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LayoutList } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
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
import { localized } from "@/lib/validation/content";
import { isPublicPage } from "@/lib/validation/pages";
import { deleteBlock } from "../actions";
import { BlockDialog } from "../BlockDialog";
import { ChurchInfoForm } from "../ChurchInfoForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata({
    params,
}: PageProps<"/admin/pages/[page]">): Promise<Metadata> {
    const { page } = await params;
    const t = await getTranslations("PublicPages");
    return {
        title: isPublicPage(page) ? t(`pages.${page}.title`) : t("title"),
    };
}

/**
 * Operation → Home Page, About Us, Visit Us, Contact (spec 3.3, decisions 43-45): the content
 * blocks of one public page. Visit Us also holds the church details that the footer and the
 * Contact page share. Every admin user reads; content.manage adds, edits and deletes.
 */
export default async function PublicPageAdmin({
    params,
}: PageProps<"/admin/pages/[page]">) {
    const user = await requirePermission("admin.access");
    const { page } = await params;
    if (!isPublicPage(page)) notFound();
    const canManage = can(user, "content.manage");
    const t = await getTranslations("PublicPages");
    const locale = await getLocale();

    const supabase = await createClient();
    const [blocks, info] = await Promise.all([
        supabase
            .from("page_blocks")
            .select(
                "id, title_en, title_vi, body_en, body_vi, sort_order, enabled",
            )
            .eq("page", page)
            .order("sort_order")
            .order("created_at"),
        page === "visit"
            ? supabase.from("church_info").select("*").eq("id", true).single()
            : null,
    ]);
    if (blocks.error) throw blocks.error;
    if (info?.error) throw info.error;
    const rows = blocks.data;

    const name = (b: (typeof rows)[number]) =>
        localized(b.title_en, b.title_vi, locale) ||
        localized(b.body_en, b.body_vi, locale).slice(0, 60) ||
        t("blocks.untitled");
    const status = (b: (typeof rows)[number]) => (
        <StatusBadge
            domain="publish"
            status={b.enabled ? "published" : "draft"}
            label={b.enabled ? t("blocks.on") : t("blocks.off")}
        />
    );
    const values = (b: (typeof rows)[number]) => ({
        titleEn: b.title_en ?? "",
        titleVi: b.title_vi ?? "",
        bodyEn: b.body_en ?? "",
        bodyVi: b.body_vi ?? "",
        sortOrder: String(b.sort_order),
        enabled: b.enabled,
    });
    const actions = (b: (typeof rows)[number]) =>
        canManage && (
            <div className="flex items-center justify-end gap-1">
                <BlockDialog
                    page={page}
                    block={{ id: b.id, values: values(b) }}
                    label={t("blocks.editLabel", { title: name(b) })}
                />
                <ConfirmDelete
                    action={deleteBlock.bind(null, b.id)}
                    buttonLabel={t("blocks.delete")}
                    label={t("blocks.deleteLabel", { title: name(b) })}
                    title={t("blocks.deleteTitle", { title: name(b) })}
                    text={t("blocks.deleteText")}
                    confirm={t("blocks.delete")}
                    cancel={t("cancel")}
                    errors={{
                        notFound: t("errors.notFound"),
                        failed: t("errors.failed"),
                    }}
                />
            </div>
        );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t(`pages.${page}.title`)}
                description={t(`pages.${page}.intro`)}
            />
            {info?.data && (
                <FreshForm>
                    <ChurchInfoForm
                        canManage={canManage}
                        defaults={{
                            address: info.data.address ?? "",
                            serviceTimesEn: info.data.service_times_en ?? "",
                            serviceTimesVi: info.data.service_times_vi ?? "",
                            phone: info.data.phone ?? "",
                            email: info.data.email ?? "",
                            mapUrl: info.data.map_url ?? "",
                            facebookUrl: info.data.facebook_url ?? "",
                            youtubeUrl: info.data.youtube_url ?? "",
                        }}
                    />
                </FreshForm>
            )}
            <DataTableCard
                headingId="page-blocks"
                title={t("blocks.title")}
                count={rows.length}
                actions={canManage && <BlockDialog page={page} />}
                empty={
                    rows.length === 0 ? (
                        <EmptyState
                            icon={LayoutList}
                            headingLevel="h3"
                            title={t("blocks.empty")}
                            body={
                                canManage
                                    ? t("blocks.emptyBody")
                                    : t("blocks.emptyReadOnly")
                            }
                        />
                    ) : undefined
                }
                table={
                    <Table>
                        <caption className="sr-only">
                            {t("blocks.title")}
                        </caption>
                        <TableHeader>
                            <TableRow>
                                <TableHead scope="col">
                                    {t("blocks.columns.block")}
                                </TableHead>
                                <TableHead scope="col">
                                    {t("blocks.columns.order")}
                                </TableHead>
                                <TableHead scope="col">
                                    {t("blocks.columns.status")}
                                </TableHead>
                                {canManage && (
                                    <TableHead scope="col">
                                        <span className="sr-only">
                                            {t("blocks.columns.actions")}
                                        </span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((b) => (
                                <TableRow key={b.id} data-block>
                                    <th
                                        scope="row"
                                        className="text-heading px-4 py-2 text-left align-middle font-semibold break-words"
                                    >
                                        {name(b)}
                                    </th>
                                    <TableCell>{b.sort_order}</TableCell>
                                    <TableCell>{status(b)}</TableCell>
                                    {canManage && (
                                        <TableCell>{actions(b)}</TableCell>
                                    )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                }
                cards={
                    <RowCards>
                        {rows.map((b) => (
                            <RowCard key={b.id}>
                                <div data-block className="flex flex-col gap-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <span className="text-heading font-semibold break-words">
                                            {name(b)}
                                        </span>
                                        {status(b)}
                                    </div>
                                    <p className="text-ink-muted text-sm">
                                        {t("blocks.columns.order")}:{" "}
                                        {b.sort_order}
                                    </p>
                                    {actions(b)}
                                </div>
                            </RowCard>
                        ))}
                    </RowCards>
                }
            />
        </div>
    );
}
