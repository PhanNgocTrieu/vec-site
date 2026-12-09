import type { Permission } from "@/lib/auth/permissions";

/**
 * Any one of these opens the people page (plan section 5). members.view_led does not
 * (plan D18): it is only the RLS scope of group leads, who get the lookup through
 * members.lookup (plan D24).
 */
export const PEOPLE_PAGE_PERMISSIONS = [
    "members.view",
    "members.lookup",
] as const satisfies readonly Permission[];

/** Households and profiles: everyone with members.view. Not the lookup. */
export const HOUSEHOLD_PAGE_PERMISSIONS = [
    "members.view",
] as const satisfies readonly Permission[];

/** Groups: everyone with groups.view (group leads too, read-only: plan D24) or groups.manage. */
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
