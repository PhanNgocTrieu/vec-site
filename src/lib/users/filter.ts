/**
 * Filters of the user list (/admin/users). They live in the URL (?title=&position=&
 * responsibility=&status=), so a filtered list can be bookmarked and the form works
 * without JavaScript. Pure functions: unit tested in tests/unit/user-filter.test.ts.
 */

export const USER_STATUSES = ["invited", "active", "disabled"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export type UserFilters = {
    title?: string;
    position?: string;
    responsibility?: string;
    status?: UserStatus;
};

/** The fields of a listed user that the filters look at. */
export type FilterableUser = {
    positionCode: string;
    status: string;
    titleIds: string[];
    responsibilityCodes: string[];
};

type Params = Record<string, string | string[] | undefined>;

/** Reads the filters from the URL, keeping only values that exist (unknown ones are ignored). */
export function parseUserFilters(
    params: Params,
    known: {
        titles: string[];
        positions: string[];
        responsibilities: string[];
    },
): UserFilters {
    const one = (key: string) => {
        const value = params[key];
        return typeof value === "string" ? value : undefined;
    };
    const pick = (key: string, allowed: readonly string[]) => {
        const value = one(key);
        return value && allowed.includes(value) ? value : undefined;
    };
    return {
        title: pick("title", known.titles),
        position: pick("position", known.positions),
        responsibility: pick("responsibility", known.responsibilities),
        status: pick("status", USER_STATUSES) as UserStatus | undefined,
    };
}

/** Keeps the users that match every filter that is set. */
export function filterUsers<T extends FilterableUser>(
    users: T[],
    filters: UserFilters,
): T[] {
    return users.filter(
        (u) =>
            (!filters.title || u.titleIds.includes(filters.title)) &&
            (!filters.position || u.positionCode === filters.position) &&
            (!filters.responsibility ||
                u.responsibilityCodes.includes(filters.responsibility)) &&
            (!filters.status || u.status === filters.status),
    );
}

export function hasFilters(filters: UserFilters): boolean {
    return Object.values(filters).some(Boolean);
}
