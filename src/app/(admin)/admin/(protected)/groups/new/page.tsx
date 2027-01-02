import { FreshForm } from "@/components/admin/FreshForm";
import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/permissions";
import { GROUP_KINDS } from "@/lib/validation/group";
import { GroupForm } from "../GroupForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("addTitle") };
}

/**
 * Add a department or cell group (groups.manage); people are added on its page. ?kind=
 * (from the filtered list) picks the kind.
 */
export default async function NewGroupPage({
    searchParams,
}: PageProps<"/admin/groups/new">) {
    await requirePermission("groups.manage");
    const t = await getTranslations("Groups");
    const params = await searchParams;
    const kind = GROUP_KINDS.find((k) => k === params.kind) ?? "ministry";

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[{ label: t("title"), href: "/admin/groups" }]}
                description={t("addIntro")}
            />
            <FreshForm>
                <GroupForm
                    defaults={{
                        kind,
                        nameEn: "",
                        nameVi: "",
                        description: "",
                        meetingWeekday: "",
                        meetingStart: "",
                        meetingEnd: "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
