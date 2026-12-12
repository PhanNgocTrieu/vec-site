import { Logo } from "@/components/brand/Logo";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { AdminNav } from "@/components/admin/AdminNav";
import { visibleNavItems } from "@/components/admin/nav-items";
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

    return (
        <div className="bg-canvas min-h-dvh lg:grid lg:grid-cols-[16.25rem_1fr]">
            {/* Sidebar from lg up (010 plan D10); below, the same menu opens as a drawer. */}
            <aside
                data-print="hide"
                className="bg-sidebar text-sidebar-foreground hidden flex-col gap-8 overflow-y-auto px-3 py-6 lg:sticky lg:top-0 lg:flex lg:h-dvh"
            >
                <Logo tone="dark" withName size={36} className="px-3" />
                <AdminNav items={items} />
            </aside>
            <div className="flex min-w-0 flex-col">
                <AdminHeader
                    userId={user.id}
                    fullName={user.profile.full_name}
                    items={items}
                />
                <main className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 md:px-8 md:py-8">
                    {children}
                </main>
            </div>
        </div>
    );
}
