import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { GROUP_KINDS } from "@/lib/validation/group";
import { GroupForm } from "../GroupForm";
import { GROUP_LIST_PATH } from "../GroupList";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("addTitle") };
}

/**
 * Add a ministry or small group (groups.manage); people are added on its page. ?kind=
 * (from the cell group or department list) picks the kind and the way back.
 */
export default async function NewGroupPage({
    searchParams,
}: PageProps<"/admin/groups/new">) {
    await requirePermission("groups.manage");
    const t = await getTranslations("Groups");
    const params = await searchParams;
    const kind = GROUP_KINDS.find((k) => k === params.kind) ?? "small_group";

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <Link
                    href={GROUP_LIST_PATH[kind]}
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToList")}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("addTitle")}
                </h1>
                <p className="text-muted-foreground text-sm">{t("addIntro")}</p>
            </div>
            <GroupForm
                defaults={{ kind, nameEn: "", nameVi: "", description: "" }}
            />
        </section>
    );
}
