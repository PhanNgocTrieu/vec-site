import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GroupList } from "../groups/GroupList";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("listTitle.small_group") };
}

/** Cell groups (004 US13, plan D27). The list checks the permission itself. */
export default async function CellGroupsPage({
    searchParams,
}: PageProps<"/admin/cell-groups">) {
    const { archived } = await searchParams;
    return <GroupList kind="small_group" archived={archived === "1"} />;
}
