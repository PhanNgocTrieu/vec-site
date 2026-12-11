/**
 * Group limits (004 spec v1.6, plan D33): one cell group, at most two departments, lead
 * or deputy of at most one department. The database trigger refuses a change with P0001,
 * one of three messages, and the groups in the way as JSON in the error detail.
 */

export const GROUP_LIMIT_RULES = [
    "smallGroup",
    "ministry",
    "ministryLead",
] as const;
export type GroupLimitRule = (typeof GROUP_LIMIT_RULES)[number];

export type GroupLimitGroup = { nameEn: string | null; nameVi: string | null };
export type GroupLimit = { rule: GroupLimitRule; groups: GroupLimitGroup[] };

const MESSAGES: Record<string, GroupLimitRule> = {
    group_limit_small_group: "smallGroup",
    group_limit_ministry: "ministry",
    group_limit_ministry_lead: "ministryLead",
};

/** The limit a database error stands for, or null when it is another error. */
export function parseGroupLimit(
    error: {
        code?: string;
        message?: string;
        details?: string | null;
    } | null,
): GroupLimit | null {
    if (!error || error.code !== "P0001" || !error.message) return null;
    const rule = MESSAGES[error.message];
    if (!rule) return null;
    return { rule, groups: parseGroups(error.details) };
}

function parseGroups(details: string | null | undefined): GroupLimitGroup[] {
    if (!details) return [];
    try {
        const value: unknown = JSON.parse(details);
        if (!Array.isArray(value)) return [];
        return value
            .filter(
                (g): g is Record<string, unknown> =>
                    typeof g === "object" && g !== null,
            )
            .map((g) => ({
                nameEn: typeof g.nameEn === "string" ? g.nameEn : null,
                nameVi: typeof g.nameVi === "string" ? g.nameVi : null,
            }));
    } catch {
        return [];
    }
}

/** Group names in the reader's language (falling back to the other), joined. */
export function groupLimitNames(
    groups: GroupLimitGroup[],
    locale: string,
): string {
    return groups
        .map((g) =>
            locale === "vi" ? (g.nameVi ?? g.nameEn) : (g.nameEn ?? g.nameVi),
        )
        .filter((n): n is string => Boolean(n))
        .join(", ");
}
