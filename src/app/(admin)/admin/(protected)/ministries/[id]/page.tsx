import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requirePermission } from "@/lib/auth/permissions";
import { contentFileSrc } from "@/lib/content/files";
import { publishDefaults, publishState } from "@/lib/content/publish";
import { formatEventTime } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import { localized } from "@/lib/validation/content";
import { deleteMinistry } from "../actions";
import { departmentChoices } from "../data";
import { MinistryForm } from "../MinistryForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Ministries");
    return { title: t("detailTitle") };
}

/**
 * One ministry: its details (content.manage edits, others read) and the upcoming events
 * of the department that runs it (spec 3.3: "sự kiện, hoạt động của mục vụ").
 */
export default async function MinistryPage({
    params,
}: PageProps<"/admin/ministries/[id]">) {
    const user = await requirePermission("admin.access");
    const canManage = can(user, "content.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Ministries");
    const tc = await getTranslations("Content");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: m, error } = await supabase
        .from("ministries")
        .select(
            "id, name_en, name_vi, description_en, description_vi, image_path, group_id, sort_order, publish_at",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!m) notFound();
    const [departments, events] = await Promise.all([
        canManage ? departmentChoices(supabase, locale) : [],
        m.group_id && can(user, "events.view")
            ? supabase
                  .from("events")
                  .select("id, title_en, title_vi, starts_at")
                  .eq("group_id", m.group_id)
                  .is("cancelled_at", null)
                  .gte("starts_at", new Date().toISOString())
                  .order("starts_at")
                  .limit(10)
            : null,
    ]);
    if (events?.error) throw events.error;
    const name = localized(m.name_en, m.name_vi, locale);
    const state = publishState(m.publish_at);

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={name}
                crumbs={[{ label: t("title"), href: "/admin/ministries" }]}
                meta={
                    <StatusBadge
                        domain="publish"
                        status={state}
                        label={tc(`states.${state}`)}
                    />
                }
            />
            {canManage ? (
                <MinistryForm
                    ministryId={m.id}
                    departments={departments}
                    defaults={{
                        nameEn: m.name_en ?? "",
                        nameVi: m.name_vi ?? "",
                        descriptionEn: m.description_en ?? "",
                        descriptionVi: m.description_vi ?? "",
                        imagePath: m.image_path,
                        groupId: m.group_id ?? "",
                        sortOrder: String(m.sort_order),
                        ...publishDefaults(m.publish_at),
                    }}
                />
            ) : (
                <article className="border-line bg-surface rounded-card flex max-w-2xl flex-col gap-3 border p-4 md:p-6">
                    {m.image_path && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={contentFileSrc(m.image_path)}
                            alt=""
                            className="max-h-72 w-auto self-start rounded-md"
                        />
                    )}
                    <p className="whitespace-pre-line">
                        {localized(m.description_en, m.description_vi, locale)}
                    </p>
                </article>
            )}
            {events && (
                <section
                    aria-labelledby="ministry-events"
                    className="border-line bg-surface rounded-card flex max-w-2xl flex-col gap-3 border p-4 md:p-6"
                >
                    <h2
                        id="ministry-events"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("eventsTitle")}
                    </h2>
                    {events.data.length === 0 ? (
                        <p className="text-ink-muted text-sm">
                            {t("noEvents")}
                        </p>
                    ) : (
                        <ul className="flex flex-col gap-2">
                            {events.data.map((e) => (
                                <li key={e.id} className="text-sm">
                                    <Link
                                        href={`/admin/events/${e.id}`}
                                        className="text-heading font-medium underline-offset-4 hover:underline"
                                    >
                                        {localized(
                                            e.title_en,
                                            e.title_vi,
                                            locale,
                                        )}
                                    </Link>
                                    <span className="text-ink-muted">
                                        {" · "}
                                        {formatEventTime(e.starts_at, locale)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}
            {canManage && (
                <section
                    aria-labelledby="delete-ministry"
                    className="border-line bg-surface rounded-card flex max-w-2xl flex-col gap-3 border p-4 md:p-6"
                >
                    <h2
                        id="delete-ministry"
                        className="text-heading text-xl font-semibold"
                    >
                        {t("deleteHeading")}
                    </h2>
                    <ConfirmDelete
                        action={deleteMinistry.bind(null, m.id)}
                        doneHref="/admin/ministries?done=deleted"
                        buttonLabel={tc("delete")}
                        title={tc("confirmTitle", { title: name })}
                        text={tc("confirmText")}
                        confirm={tc("delete")}
                        cancel={tc("cancel")}
                        errors={{
                            notFound: tc("errors.notFound"),
                            failed: tc("errors.failed"),
                        }}
                        size="lg"
                    />
                </section>
            )}
        </section>
    );
}
