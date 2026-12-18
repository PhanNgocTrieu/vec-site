import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

/**
 * The group lists live at /admin/cell-groups and /admin/departments; old links land on
 * Departments.
 */
export default async function GroupsPage() {
    await requirePermission("groups.view");
    redirect("/admin/departments");
}
