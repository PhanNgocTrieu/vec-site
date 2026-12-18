import { cookies } from "next/headers";
import { Logo } from "@/components/brand/Logo";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { AdminNav } from "@/components/admin/AdminNav";
import { SidebarFooter } from "@/components/admin/SidebarFooter";
import { visibleNavItems } from "@/components/admin/nav-items";
import { SIDEBAR_COOKIE } from "@/components/admin/nav-state";
import { can, requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

// Admin pages render per request (see the admin layout).
export const instant = false;

/**
 * Shell of every signed-in admin page: checks the session and the account status on each
 * load (a removed account is signed out here), and builds the menu from the user's
 * permissions, with the number of expense requests waiting for this user. Pages still
 * check their own permission.
 */
export default async function ProtectedLayout({
    children,
}: LayoutProps<"/admin">) {
    const user = await requireActiveUser();
    const items = visibleNavItems((p) => can(user, p));
    // Requests waiting for this user to review or pay. Zero for everyone else, so it is
    // asked only when it can count.
    if (
        (["expense_requests.review", "finance.record"] as const).some((p) =>
            can(user, p),
        )
    ) {
        const supabase = await createClient();
        const { data, error } = await supabase.rpc(
            "pending_finance_work_count",
        );
        // The badge is a convenience: the menu still works without it.
        if (error) console.error("Finance work count failed:", error.code);
        const item = items.find((i) => i.key === "expenseRequests");
        if (item && data) item.count = data;
    }

    // The desktop sidebar stays hidden when the user hid it (010 US7, plan D17).
    const sidebarClosed =
        (await cookies()).get(SIDEBAR_COOKIE)?.value === "closed";

    return (
        <AdminShell
            initialClosed={sidebarClosed}
            sidebar={
                <>
                    <Logo tone="dark" withName size={36} className="px-3" />
                    <AdminNav items={items} />
                    <SidebarFooter
                        user={{
                            id: user.id,
                            fullName: user.profile.full_name,
                            avatarPath: user.profile.avatar_path,
                        }}
                    />
                </>
            }
            header={
                <AdminHeader
                    userId={user.id}
                    fullName={user.profile.full_name}
                    avatarPath={user.profile.avatar_path}
                    items={items}
                />
            }
        >
            {children}
        </AdminShell>
    );
}
