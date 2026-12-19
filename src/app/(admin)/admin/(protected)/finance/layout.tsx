import { can, requireActiveUser } from "@/lib/auth/permissions";
import { FinanceTabs, type FinanceTab } from "./FinanceTabs";

// Admin pages render per request (see the admin layout).
export const instant = false;

/**
 * Every finance page sits under one menu entry ("Finance"); this layout adds the tabs
 * between them. Settings only for people who manage funds or categories. Each page
 * still checks its own permission.
 */
export default async function FinanceLayout({
    children,
}: LayoutProps<"/admin/finance">) {
    const user = await requireActiveUser();
    const tabs: FinanceTab[] = ["overview", "ledger", "reports"];
    if (
        can(user, "finance.manage_funds") ||
        can(user, "finance.manage_categories")
    )
        tabs.push("settings");
    return (
        <div className="flex flex-col gap-6">
            <FinanceTabs tabs={tabs} />
            {children}
        </div>
    );
}
