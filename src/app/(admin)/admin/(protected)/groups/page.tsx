import { redirect } from "next/navigation";
import { GROUP_PAGE_PERMISSIONS } from "@/lib/members/access";
import { requireAnyPermission } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

/**
 * The group lists moved to /admin/cell-groups and /admin/departments (004 US13, plan
 * D27); old links land on Departments.
 */
export default async function GroupsPage() {
    await requireAnyPermission(GROUP_PAGE_PERMISSIONS);
    redirect("/admin/departments");
}
