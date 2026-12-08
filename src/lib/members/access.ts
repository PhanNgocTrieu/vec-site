import type { Permission } from "@/lib/auth/permissions";

/** Any one of these opens the people page (plan section 5). */
export const PEOPLE_PAGE_PERMISSIONS = [
    "members.view",
    "members.view_led",
    "members.lookup",
] as const satisfies readonly Permission[];

/** Households and profiles: everyone, or a Leader's people (RLS decides). Not the lookup. */
export const HOUSEHOLD_PAGE_PERMISSIONS = [
    "members.view",
    "members.view_led",
] as const satisfies readonly Permission[];

/** Groups: everyone with groups.view or groups.manage; a Leader the groups they lead. */
export const GROUP_PAGE_PERMISSIONS = [
    "groups.view",
    "groups.manage",
    "members.view_led",
] as const satisfies readonly Permission[];

/**
 * What the people page shows: the full list (everyone, or a Leader's groups; RLS decides
 * who is in it), the name lookup only (Treasurer: names and households, no contact
 * details), or nothing. A Treasurer who is also a Leader gets the lookup here (plan
 * section 5); their group's members are on the group page.
 */
export function peoplePageMode(
    has: (permission: Permission) => boolean,
): "list" | "lookup" | null {
    if (has("members.view")) return "list";
    if (has("members.lookup")) return "lookup";
    if (has("members.view_led")) return "list";
    return null;
}
