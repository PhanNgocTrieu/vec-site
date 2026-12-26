import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { deleteRole } from "../actions";
import type { RoleInput } from "@/lib/validation/leaders";
import { RoleForm } from "../RoleForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Roles");
    return { title: t("editTitle") };
}

/** Change or delete a role (members.manage); a role someone holds is not deleted. */
export default async function RolePage({
    params,
}: PageProps<"/admin/functions/roles/[id]">) {
    await requirePermission("members.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Roles");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: role, error } = await supabase
        .from("church_roles")
        .select(
            "id, name_en, name_vi, description_en, description_vi, sort_order, chart_level",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!role) notFound();
    const name =
        (locale === "vi"
            ? role.name_vi || role.name_en
            : role.name_en || role.name_vi) ?? "";

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={name}
                crumbs={[{ label: t("title"), href: "/admin/functions/roles" }]}
            />
            <FreshForm>
                <RoleForm
                    roleId={role.id}
                    defaults={{
                        nameEn: role.name_en ?? "",
                        nameVi: role.name_vi ?? "",
                        descriptionEn: role.description_en ?? "",
                        descriptionVi: role.description_vi ?? "",
                        sortOrder: String(role.sort_order),
                        chartLevel: (role.chart_level ??
                            "") as RoleInput["chartLevel"],
                    }}
                />
            </FreshForm>
            <section
                aria-labelledby="delete-role"
                className="border-line bg-surface rounded-card flex max-w-xl flex-col gap-3 border p-4 md:p-6"
            >
                <h2
                    id="delete-role"
                    className="text-heading text-xl font-semibold"
                >
                    {t("deleteHeading")}
                </h2>
                <p className="text-ink-muted text-sm">{t("deleteHint")}</p>
                <ConfirmDelete
                    action={deleteRole.bind(null, role.id)}
                    doneHref="/admin/functions/roles?done=deleted"
                    buttonLabel={t("delete")}
                    title={t("confirmTitle", { name })}
                    text={t("confirmText")}
                    confirm={t("delete")}
                    cancel={t("cancel")}
                    errors={{
                        inUse: t("errors.inUse"),
                        notFound: t("errors.notFound"),
                        failed: t("errors.failed"),
                    }}
                    size="lg"
                />
            </section>
        </section>
    );
}
