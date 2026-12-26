import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { PostForm } from "../PostForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Posts");
    return { title: t("addTitle") };
}

/** Write a post (content.manage); it starts as a draft. */
export default async function NewPostPage() {
    await requirePermission("content.manage");
    const t = await getTranslations("Posts");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[{ label: t("title"), href: "/admin/posts" }]}
            />
            <FreshForm>
                <PostForm
                    defaults={{
                        kind: "announcement",
                        titleEn: "",
                        titleVi: "",
                        bodyEn: "",
                        bodyVi: "",
                        coverPath: null,
                        publishMode: "draft",
                        publishAt: "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
