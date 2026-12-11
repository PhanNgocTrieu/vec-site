import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
    getCurrentUser,
    type CurrentProfile,
    type CurrentUser,
} from "./session";

/**
 * Permission codes defined so far (rows of public.permissions). Each feature adds its own
 * here in the same PR as the migration that creates them.
 */
export type Permission =
    | "admin.access"
    | "users.manage"
    | "titles.manage"
    | "audit.view"
    // 004-members
    | "members.view"
    | "members.view_led"
    | "members.lookup"
    | "members.manage"
    | "members.import"
    | "members.erase"
    | "groups.view"
    | "groups.manage"
    | "org_chart.view"
    | "org_chart.manage"
    | "pastoral_notes.access"
    // 004-members v1.2 (T019)
    | "groups.manage_reporting"
    | "my_groups.access"
    | "member_changes.review"
    | "groups.comment_all"
    | "milestone_types.manage"
    // 004-members v1.5 (T035)
    | "milestones.manage"
    // 004-members v1.5 (T034)
    | "member_changes.request"
    | "members.create"
    // 006-finance (T001)
    | "finance.view"
    | "finance.summary"
    | "finance.record"
    | "finance.manage_funds"
    | "finance.manage_categories"
    | "finance.reopen"
    | "offering_counts.enter"
    | "expense_requests.create"
    | "expense_requests.review"
    | "finance.comment"
    // 005-attendance-events (T001)
    | "attendance.view_all"
    | "attendance.view_reporting"
    | "attendance.record_sunday"
    | "attendance.configure"
    | "newcomers.view"
    | "newcomers.manage"
    | "events.manage_all"
    | "events.manage_public";

export const LOGIN_PATH = "/admin/login";
export const FORBIDDEN_PATH = "/admin/forbidden";
/** Ends the session and shows the reason on the login page (`?reason=disabled|not_invited`). */
export const SIGN_OUT_PATH = "/admin/auth/sign-out";

export type ActiveUser = CurrentUser & { profile: CurrentProfile };

/** Whether this user may do something. Only an active profile has permissions. */
export function can(user: CurrentUser | null, permission: Permission): boolean {
    return (
        user?.profile?.status === "active" && user.permissions.has(permission)
    );
}

export type PermissionCheck =
    { ok: true; user: CurrentUser } | { ok: false; status: 401 | 403 };

/** The check behind requirePermission(), for route handlers that answer with a status code. */
export async function checkPermission(
    permission: Permission,
): Promise<PermissionCheck> {
    const user = await getCurrentUser();
    if (!user) return { ok: false, status: 401 };
    if (!can(user, permission)) return { ok: false, status: 403 };
    return { ok: true, user };
}

/**
 * A signed-in user with an active profile, whatever their permissions (the admin layout,
 * the dashboard, the account page). Signed out → login page. Disabled, or no profile →
 * the session is ended and the login page says why (also when an account is disabled
 * while its session is still open).
 */
export async function requireActiveUser(): Promise<ActiveUser> {
    const user = await getCurrentUser();
    if (!user) redirect(LOGIN_PATH);
    const status = user.profile?.status;
    if (status !== "active" || !user.profile) {
        const reason = status === "disabled" ? "disabled" : "not_invited";
        // A server action can end the session itself. A page cannot change cookies, so it
        // goes through the sign-out route; a server action cannot use that route (the
        // browser would stay on its URL without following its redirect).
        if (await cookiesWritable()) {
            const supabase = await createClient();
            await supabase.auth.signOut({ scope: "local" });
            redirect(`${LOGIN_PATH}?error=${reason}`);
        }
        redirect(`${SIGN_OUT_PATH}?reason=${reason}`);
    }
    return { ...user, profile: user.profile };
}

/** True in a server action or route handler; false while rendering a page or layout. */
async function cookiesWritable(): Promise<boolean> {
    try {
        (await cookies()).delete("vec-cookie-probe");
        return true;
    } catch {
        return false;
    }
}

/**
 * Use at the top of every admin page and server action: hiding UI is never enough.
 * Signed out → login page; inactive → signed out (see requireActiveUser);
 * active without the permission → forbidden page.
 */
export async function requirePermission(
    permission: Permission,
): Promise<ActiveUser> {
    const user = await requireActiveUser();
    if (!can(user, permission)) redirect(FORBIDDEN_PATH);
    return user;
}

/** Like requirePermission(), for pages open to any one of several permissions. */
export async function requireAnyPermission(
    permissions: readonly Permission[],
): Promise<ActiveUser> {
    const user = await requireActiveUser();
    if (!permissions.some((p) => can(user, p))) redirect(FORBIDDEN_PATH);
    return user;
}

/** JSON error for a failed checkPermission() in a route handler. */
export function deniedResponse(status: 401 | 403): Response {
    return Response.json(
        { error: status === 401 ? "unauthenticated" : "forbidden" },
        { status },
    );
}
