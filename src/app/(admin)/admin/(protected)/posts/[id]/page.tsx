import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requirePermission } from "@/lib/auth/permissions";
import { contentFileSrc } from "@/lib/content/files";
import { publishDefaults, publishState } from "@/lib/content/publish";
import { createClient } from "@/lib/supabase/server";
import { localized, POST_KINDS, type PostKind } from "@/lib/validation/content";
import { deletePost } from "../actions";
import { PostForm } from "../PostForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Posts");
    return { title: t("detailTitle") };
}

/** One post: content.manage edits or deletes it; other admin users read it. */
export default async function PostPage({
    params,
}: PageProps<"/admin/posts/[id]">) {
    const user = await requirePermission("admin.access");
    const canManage = can(user, "content.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Posts");
    const tc = await getTranslations("Content");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: post, error } = await supabase
        .from("posts")
        .select(
            "id, kind, title_en, title_vi, body_en, body_vi, cover_path, publish_at",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!post) notFound();
    const title = localized(post.title_en, post.title_vi, locale);
    const state = publishState(post.publish_at);

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={title}
                crumbs={[{ label: t("title"), href: "/admin/posts" }]}
                meta={
                    <StatusBadge
                        domain="publish"
                        status={state}
                        label={tc(`states.${state}`)}
                    />
                }
            />
            {canManage ? (
                <>
                    <FreshForm>
                        <PostForm
                            postId={post.id}
                            defaults={{
                                kind: POST_KINDS.includes(post.kind as PostKind)
                                    ? (post.kind as PostKind)
                                    : "announcement",
                                titleEn: post.title_en ?? "",
                                titleVi: post.title_vi ?? "",
                                bodyEn: post.body_en ?? "",
                                bodyVi: post.body_vi ?? "",
                                coverPath: post.cover_path,
                                ...publishDefaults(post.publish_at),
                            }}
                        />
                    </FreshForm>
                    <section
                        aria-labelledby="delete-post"
                        className="border-line bg-surface rounded-card flex max-w-2xl flex-col gap-3 border p-4 md:p-6"
                    >
                        <h2
                            id="delete-post"
                            className="text-heading text-xl font-semibold"
                        >
                            {t("deleteHeading")}
                        </h2>
                        <ConfirmDelete
                            action={deletePost.bind(null, post.id)}
                            doneHref="/admin/posts?done=deleted"
                            buttonLabel={tc("delete")}
                            title={tc("confirmTitle", { title })}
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
                </>
            ) : (
                <article className="border-line bg-surface rounded-card flex max-w-2xl flex-col gap-3 border p-4 md:p-6">
                    <p className="text-ink-muted text-sm">
                        {t(`kinds.${post.kind}`)}
                    </p>
                    {post.cover_path && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={contentFileSrc(post.cover_path)}
                            alt=""
                            className="max-h-72 w-auto self-start rounded-md"
                        />
                    )}
                    <p className="whitespace-pre-line">
                        {localized(post.body_en, post.body_vi, locale)}
                    </p>
                </article>
            )}
        </section>
    );
}
