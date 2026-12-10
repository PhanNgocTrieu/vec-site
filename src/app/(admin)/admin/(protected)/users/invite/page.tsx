import { PageHeader } from "@/components/admin/PageHeader";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { InviteForm } from "./InviteForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

type Named = { name_en: string; name_vi: string; sort_order: number };

export default async function InvitePage() {
    await requirePermission("users.manage");
    const t = await getTranslations("Invite");
    const tUsers = await getTranslations("Users");
    const locale = await getLocale();
    const name = (row: Named) => (locale === "vi" ? row.name_vi : row.name_en);
    const bySortOrder = (a: Named, b: Named) => a.sort_order - b.sort_order;

    const supabase = await createClient();
    const [positions, responsibilities, titles] = await Promise.all([
        supabase.from("positions").select("code, name_en, name_vi, sort_order"),
        supabase
            .from("responsibilities")
            .select("code, name_en, name_vi, sort_order"),
        // Hidden titles stay on the people who have them but are not offered any more.
        supabase
            .from("titles")
            .select("id, name_en, name_vi, sort_order")
            .eq("is_hidden", false),
    ]);
    for (const result of [positions, responsibilities, titles]) {
        if (result.error) throw result.error;
    }

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                crumbs={[{ label: tUsers("title"), href: "/admin/users" }]}
                description={t("intro")}
            />
            <InviteForm
                positions={positions.data!.sort(bySortOrder).map((p) => ({
                    value: p.code,
                    label: name(p),
                }))}
                responsibilities={responsibilities
                    .data!.sort(bySortOrder)
                    .map((r) => ({ value: r.code, label: name(r) }))}
                titles={titles
                    .data!.sort(bySortOrder)
                    .map((ti) => ({ value: ti.id, label: name(ti) }))}
            />
        </section>
    );
}
