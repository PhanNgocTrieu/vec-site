import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

/**
 * "My groups" became My cell groups and My departments (004 US10 v1.5, plan D30); old
 * links land on My cell groups. Group pages stay at /admin/my-groups/[id].
 */
export default async function MyGroupsPage() {
    await requireActiveUser();
    redirect("/admin/my-cell-groups");
}
