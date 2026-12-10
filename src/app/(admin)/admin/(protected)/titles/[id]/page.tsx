import { PageHeader } from "@/components/admin/PageHeader";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { TitleForm } from "../TitleForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Rename a title (titles.manage). */
export default async function EditTitlePage({
    params,
}: PageProps<"/admin/titles/[id]">) {
    await requirePermission("titles.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Titles");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: title, error } = await supabase
        .from("titles")
        .select("id, name_en, name_vi, abbreviation_vi")
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!title) notFound();

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("editTitle", {
                    name: locale === "vi" ? title.name_vi : title.name_en,
                })}
                crumbs={[{ label: t("title"), href: "/admin/titles" }]}
                description={t("renameHint")}
            />
            <TitleForm
                titleId={title.id}
                defaults={{
                    nameEn: title.name_en,
                    nameVi: title.name_vi,
                    abbreviationVi: title.abbreviation_vi ?? "",
                }}
            />
        </section>
    );
}
