import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "./session";

/**
 * Permission codes defined so far (rows of public.permissions). Each feature adds its own
 * here in the same PR as the migration that creates them.
 */
export type Permission =
    "admin.access" | "users.manage" | "titles.manage" | "audit.view";

export const LOGIN_PATH = "/admin/login";
export const FORBIDDEN_PATH = "/admin/forbidden";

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
 * Use at the top of every admin page and server action: hiding UI is never enough.
 * Signed out → login page; signed in without the permission → forbidden page.
 */
export async function requirePermission(
    permission: Permission,
): Promise<CurrentUser> {
    const check = await checkPermission(permission);
    if (!check.ok) redirect(check.status === 401 ? LOGIN_PATH : FORBIDDEN_PATH);
    return check.user;
}

/** JSON error for a failed checkPermission() in a route handler. */
export function deniedResponse(status: 401 | 403): Response {
    return Response.json(
        { error: status === 401 ? "unauthenticated" : "forbidden" },
        { status },
    );
}
