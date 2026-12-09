import type { Permission } from "@/lib/auth/permissions";

/**
 * Any one of these opens the people page (plan section 5). Group leads and deputies
 * (members.view_led) no longer open it: they use "My groups" (plan D18); members.view_led
 * is only their RLS scope.
 */
export const PEOPLE_PAGE_PERMISSIONS = [
    "members.view",
    "members.lookup",
] as const satisfies readonly Permission[];

/** Households and profiles: everyone with members.view. Not the lookup. */
export const HOUSEHOLD_PAGE_PERMISSIONS = [
    "members.view",
] as const satisfies readonly Permission[];

/** Groups: everyone with groups.view or groups.manage (not group leads: plan D18). */
export const GROUP_PAGE_PERMISSIONS = [
    "groups.view",
    "groups.manage",
] as const satisfies readonly Permission[];

/** Edit some groups: every group, or (Core Team) the ministries reporting to them (D17). */
export const GROUP_EDIT_PERMISSIONS = [
    "groups.manage",
    "groups.manage_reporting",
] as const satisfies readonly Permission[];

/**
 * What the people page shows: the full list, the name lookup only (Treasurer: names and
 * households, no contact details), or nothing.
 */
export function peoplePageMode(
    has: (permission: Permission) => boolean,
): "list" | "lookup" | null {
    if (has("members.view")) return "list";
    if (has("members.lookup")) return "lookup";
    return null;
}
