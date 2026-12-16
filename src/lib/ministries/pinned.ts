/**
 * The four ministries shown first in the Plans filter (009 spec US3, plan D10), by their
 * English name. Only an order: a renamed ministry simply loses its place, nothing breaks.
 */
export const PINNED_MINISTRIES = [
    "Worship Team",
    "Media Team",
    "Translation Team",
    "Treasury Team",
] as const;

export type PlanGroup = {
    id: string;
    kind: string;
    nameEn: string | null;
    nameVi: string | null;
};

export const planGroupName = (g: PlanGroup, locale: string) =>
    (locale === "vi" ? g.nameVi || g.nameEn : g.nameEn || g.nameVi) ?? "";

/** The four ministries first, in PINNED_MINISTRIES order, then the others by name. */
export function sortPlanGroups<T extends PlanGroup>(
    groups: readonly T[],
    locale: string,
): T[] {
    const rank = (g: T) => {
        const i = PINNED_MINISTRIES.indexOf(
            g.nameEn as (typeof PINNED_MINISTRIES)[number],
        );
        return i === -1 ? PINNED_MINISTRIES.length : i;
    };
    return [...groups].sort(
        (a, b) =>
            rank(a) - rank(b) ||
            planGroupName(a, locale).localeCompare(
                planGroupName(b, locale),
                locale,
            ),
    );
}
