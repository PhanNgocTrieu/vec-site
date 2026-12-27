import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/permissions";
import { isMonth } from "@/lib/sermons/month";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** The sermon schedule became Schedule (/admin/schedule); old links land there, month included. */
export default async function SermonsPage({
    searchParams,
}: PageProps<"/admin/sermons">) {
    await requirePermission("sermons.view");
    const { month } = await searchParams;
    redirect(
        typeof month === "string" && isMonth(month)
            ? `/admin/schedule?month=${month}`
            : "/admin/schedule",
    );
}
