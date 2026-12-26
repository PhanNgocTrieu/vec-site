import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/PageHeader";
import { getLocale, getTranslations } from "next-intl/server";
import { can, requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { SYSTEM_ADMIN } from "@/lib/users/system-admin";
import { InviteForm } from "./InviteForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

type Named = { name_en: string; name_vi: string; sort_order: number };

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Invite");
    return { title: t("title") };
}

export default async function InvitePage() {
    const manager = await requirePermission("users.manage");
    const canManageAdmins = can(manager, "users.manage_admins");
    const t = await getTranslations("Invite");
    const tUsers = await getTranslations("Users");
    const locale = await getLocale();
    const name = (row: Named) => (locale === "vi" ? row.name_vi : row.name_en);
    const bySortOrder = (a: Named, b: Named) => a.sort_order - b.sort_order;

    const supabase = await createClient();
    const [positions, responsibilities] = await Promise.all([
        supabase.from("positions").select("code, name_en, name_vi, sort_order"),
        supabase
            .from("responsibilities")
            .select("code, name_en, name_vi, sort_order"),
    ]);
    for (const result of [positions, responsibilities]) {
        if (result.error) throw result.error;
    }

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                crumbs={[{ label: tUsers("title"), href: "/admin/users" }]}
                description={t("intro")}
            />
            <FreshForm>
                <InviteForm
                    positions={positions.data!.sort(bySortOrder).map((p) => ({
                        value: p.code,
                        label: name(p),
                    }))}
                    responsibilities={responsibilities
                        .data!.sort(bySortOrder)
                        .filter(
                            (r) => canManageAdmins || r.code !== SYSTEM_ADMIN,
                        )
                        .map((r) => ({ value: r.code, label: name(r) }))}
                />
            </FreshForm>
        </section>
    );
}
