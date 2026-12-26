import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { RoleForm } from "../RoleForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Roles");
    return { title: t("addTitle") };
}

/** Add a role (members.manage). */
export default async function NewRolePage() {
    await requirePermission("members.manage");
    const t = await getTranslations("Roles");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[{ label: t("title"), href: "/admin/functions/roles" }]}
            />
            <FreshForm>
                <RoleForm
                    defaults={{
                        nameEn: "",
                        nameVi: "",
                        descriptionEn: "",
                        descriptionVi: "",
                        sortOrder: "100",
                        chartLevel: "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
