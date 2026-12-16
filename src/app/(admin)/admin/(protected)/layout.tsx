import { cookies } from "next/headers";
import { Logo } from "@/components/brand/Logo";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { AdminNav } from "@/components/admin/AdminNav";
import { visibleNavItems } from "@/components/admin/nav-items";
import { SIDEBAR_COOKIE } from "@/components/admin/nav-state";
import { myGroupOverview } from "@/lib/members/my-groups";
import { can, requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

// Admin pages render per request (see the admin layout).
export const instant = false;

/**
 * Shell of every signed-in admin page: checks the session and the account status on each
 * load (a disabled account is signed out here), and builds the menu from the user's
 * permissions, with the number of member change requests waiting for reviewers (004
 * US11) and of finance work waiting for this user (006). Pages still check their own
 * permission.
 */
export default async function ProtectedLayout({
    children,
}: LayoutProps<"/admin">) {
    const user = await requireActiveUser();
    const supabase = await createClient();
    // My cell groups / My departments show only when the user has such a group (D30).
    const myGroups = await myGroupOverview(supabase);
    const items = visibleNavItems(
        (p) => can(user, p),
        myGroups.map((g) => g.kind),
        // Taking attendance: lead or deputy of a group (005 plan D5).
        { leadsGroup: myGroups.some((g) => g.relation !== "care") },
    );
    if (can(user, "member_changes.review")) {
        const { data, error } = await supabase.rpc(
            "pending_member_change_count",
        );
        // The badge is a convenience: the menu still works without it.
        if (error) console.error("Pending change count failed:", error.code);
        const item = items.find((i) => i.key === "memberChanges");
        if (item && data) item.count = data;
    }
    // Finance work waiting for this user: requests to review or pay, counts to confirm or
    // post (006 plan D21). Zero for everyone else, so it is asked only when it can count.
    if (
        (
            [
                "expense_requests.review",
                "finance.record",
                "offering_counts.enter",
            ] as const
        ).some((p) => can(user, p))
    ) {
        const { data, error } = await supabase.rpc(
            "pending_finance_work_count",
        );
        if (error) console.error("Finance work count failed:", error.code);
        const item = items.find((i) => i.key === "financeOverview");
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
                </>
            }
            header={
                <AdminHeader
                    userId={user.id}
                    fullName={user.profile.full_name}
                    items={items}
                />
            }
        >
            {children}
        </AdminShell>
    );
}
