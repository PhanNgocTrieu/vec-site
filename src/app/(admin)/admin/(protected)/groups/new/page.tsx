import { FreshForm } from "@/components/admin/FreshForm";
import { PageHeader } from "@/components/admin/PageHeader";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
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
    const tf = await getTranslations("Functions.departments");
    const params = await searchParams;
    const kind = GROUP_KINDS.find((k) => k === params.kind) ?? "small_group";

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[
                    kind === "ministry"
                        ? {
                              label: tf("title"),
                              href: "/admin/functions/departments",
                          }
                        : {
                              label: t(`listTitle.${kind}`),
                              href: GROUP_LIST_PATH[kind],
                          },
                ]}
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
