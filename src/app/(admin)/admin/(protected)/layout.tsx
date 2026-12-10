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
 * US11). Pages still check their own permission.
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

    return (
        <div className="min-h-dvh md:grid md:grid-cols-[16rem_1fr]">
            <aside className="bg-sidebar text-sidebar-foreground hidden flex-col gap-6 p-4 md:flex">
                <Logo tone="dark" withName size={32} />
                <AdminNav items={items} />
            </aside>
            <div className="flex min-w-0 flex-col">
                <AdminHeader fullName={user.profile.full_name} items={items} />
                <main className="flex-1 p-4 md:p-6">{children}</main>
            </div>
        </div>
    );
}
