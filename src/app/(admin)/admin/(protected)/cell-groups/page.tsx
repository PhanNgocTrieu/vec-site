import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Old address: cell groups are listed in Ministries (decision 86). */
export default async function OldListPage() {
    await requirePermission("groups.view");
    redirect("/admin/groups?kind=small_group");
}
