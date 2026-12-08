// People list filters (004 T008). They live in the URL (?q=&faith=…&page=) so a filtered
// list can be shared and the back button works. Unknown or malformed values are dropped.

export const FAITHS = ["believer", "non_believer"] as const;
export const ACTIVITIES = ["active", "moved_away", "deceased"] as const;
export const GENDERS = ["male", "female"] as const;
/** The activity filter: one activity, or "all" (default: active only). */
export const ACTIVITY_FILTERS = [...ACTIVITIES, "all"] as const;

export const PEOPLE_PAGE_SIZE = 25;
const MAX_QUERY = 100;

export type PeopleFilters = {
    q?: string;
    faith?: (typeof FAITHS)[number];
    activity?: (typeof ACTIVITY_FILTERS)[number];
    gender?: (typeof GENDERS)[number];
    group?: string;
    unconfirmed?: true;
    baptizedFrom?: string;
    baptizedTo?: string;
    joinedFrom?: string;
    joinedTo?: string;
    page?: number;
};

type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function pick<T extends string>(
    value: string | undefined,
    allowed: readonly T[],
): T | undefined {
    return allowed.includes(value as T) ? (value as T) : undefined;
}

/** A real calendar date written YYYY-MM-DD. */
export function isIsoDate(value: string | undefined): value is string {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Read the filters from the URL. `groups`: the group ids the user may filter by. */
export function parsePeopleFilters(
    params: Params,
    known: { groups: readonly string[] },
): PeopleFilters {
    const q = one(params.q)?.trim().slice(0, MAX_QUERY);
    const group = one(params.group);
    const page = Number(one(params.page));
    const date = (key: string) => {
        const v = one(params[key]);
        return isIsoDate(v) ? v : undefined;
    };
    const filters: PeopleFilters = {
        q: q || undefined,
        faith: pick(one(params.faith), FAITHS),
        activity: pick(one(params.activity), ACTIVITY_FILTERS),
        gender: pick(one(params.gender), GENDERS),
        group: group && known.groups.includes(group) ? group : undefined,
        unconfirmed: one(params.unconfirmed) === "1" ? true : undefined,
        baptizedFrom: date("baptizedFrom"),
        baptizedTo: date("baptizedTo"),
        joinedFrom: date("joinedFrom"),
        joinedTo: date("joinedTo"),
        page: Number.isInteger(page) && page > 1 ? page : undefined,
    };
    return Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== undefined),
    ) as PeopleFilters;
}

/** Whether anything narrows the default list (paging does not). */
export function hasPeopleFilters(f: PeopleFilters): boolean {
    return Object.keys(f).some((k) => k !== "page");
}

/** Arguments for public.search_people(). */
export function searchArgs(f: PeopleFilters) {
    return {
        query: f.q,
        faith: f.faith,
        activity: f.activity && f.activity !== "all" ? f.activity : undefined,
        include_inactive: f.activity === "all",
        gender: f.gender,
        group_id: f.group,
        unconfirmed: f.unconfirmed ?? false,
        baptized_from: f.baptizedFrom,
        baptized_to: f.baptizedTo,
        joined_from: f.joinedFrom,
        joined_to: f.joinedTo,
        page: f.page ?? 1,
        page_size: PEOPLE_PAGE_SIZE,
    };
}

/** The URL of the list with these filters (page 1 is left out). */
export function peopleHref(f: PeopleFilters): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(f)) {
        if (value === undefined || (key === "page" && value === 1)) continue;
        params.set(key, value === true ? "1" : String(value));
    }
    const query = params.toString();
    return query ? `/admin/people?${query}` : "/admin/people";
}

export function pageCount(total: number): number {
    return Math.max(1, Math.ceil(total / PEOPLE_PAGE_SIZE));
}
