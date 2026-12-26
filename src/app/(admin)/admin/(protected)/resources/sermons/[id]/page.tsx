import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { requirePermission } from "@/lib/auth/permissions";
import { publishDefaults, publishState } from "@/lib/content/publish";
import { createClient } from "@/lib/supabase/server";
import { localized } from "@/lib/validation/content";
import { deleteSermon } from "../../actions";
import { SermonForm } from "../../SermonForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Sermons");
    return { title: t("detailTitle") };
}

/** One sermon: change it or delete it (content.manage, which every position holds). */
export default async function SermonPage({
    params,
}: PageProps<"/admin/resources/sermons/[id]">) {
    await requirePermission("content.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Sermons");
    const tr = await getTranslations("Resources");
    const tc = await getTranslations("Content");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: s, error } = await supabase
        .from("sermons")
        .select(
            "id, title_en, title_vi, preacher, preached_on, video_url, audio_url, summary_en, summary_vi, publish_at",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!s) notFound();
    const name = localized(s.title_en, s.title_vi, locale);
    const state = publishState(s.publish_at);

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={name}
                crumbs={[
                    {
                        label: tr("title"),
                        href: "/admin/resources?tab=sermons",
                    },
                ]}
                meta={
                    <StatusBadge
                        domain="publish"
                        status={state}
                        label={tc(`states.${state}`)}
                    />
                }
            />
            <FreshForm>
                <SermonForm
                    sermonId={s.id}
                    defaults={{
                        titleEn: s.title_en ?? "",
                        titleVi: s.title_vi ?? "",
                        preacher: s.preacher ?? "",
                        preachedOn: s.preached_on ?? "",
                        videoUrl: s.video_url ?? "",
                        audioUrl: s.audio_url ?? "",
                        summaryEn: s.summary_en ?? "",
                        summaryVi: s.summary_vi ?? "",
                        ...publishDefaults(s.publish_at),
                    }}
                />
            </FreshForm>
            <section
                aria-labelledby="delete-sermon"
                className="border-line bg-surface rounded-card flex max-w-2xl flex-col gap-3 border p-4 md:p-6"
            >
                <h2
                    id="delete-sermon"
                    className="text-heading text-xl font-semibold"
                >
                    {t("deleteHeading")}
                </h2>
                <ConfirmDelete
                    action={deleteSermon.bind(null, s.id)}
                    doneHref="/admin/resources?tab=sermons&done=deleted"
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
        </section>
    );
}
