import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MyGroupList } from "../my-groups/MyGroupList";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("MyGroups");
    return { title: t("title.small_group") };
}

/** (004 US10 v1.5, plan D30) Open to every active user; the list is their own. */
export default function MyCellGroupsPage() {
    return <MyGroupList kind="small_group" />;
}
