import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GroupList } from "../groups/GroupList";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("listTitle.ministry") };
}

/** Departments (004 US13, plan D27). The list checks the permission itself. */
export default async function DepartmentsPage({
    searchParams,
}: PageProps<"/admin/departments">) {
    const { archived } = await searchParams;
    return <GroupList kind="ministry" archived={archived === "1"} />;
}
