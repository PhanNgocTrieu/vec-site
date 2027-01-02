// People list filters. They live in the URL (?q=&faith=…&sort=&page=) so a filtered
// list can be shared and the back button works. Unknown or malformed values are dropped.

export const FAITHS = ["believer", "non_believer"] as const;
export const ACTIVITIES = ["active", "moved_away", "deceased"] as const;
export const GENDERS = ["male", "female"] as const;
export const BAPTISMS = ["baptized", "not_baptized"] as const;
export const MARITAL_STATUSES = ["single", "married"] as const;
/** Trung tín: "yes" / "no" in the form, true / false (null: not recorded) in the database. */
export const FAITHFULS = ["yes", "no"] as const;
/** The activity filter: one activity, or "all" (default: active only). */
export const ACTIVITY_FILTERS = [...ACTIVITIES, "all"] as const;

/** The columns of the list; each one sorts it. */
export const PEOPLE_SORTS = [
    "name",
    "phone",
    "email",
    "groups",
    "faithful",
    "consent",
] as const;
export type PeopleSort = (typeof PEOPLE_SORTS)[number];

export const PEOPLE_PAGE_SIZE = 25;
const MAX_QUERY = 100;

export type PeopleFilters = {
    q?: string;
    faith?: (typeof FAITHS)[number];
    activity?: (typeof ACTIVITY_FILTERS)[number];
    gender?: (typeof GENDERS)[number];
    group?: string;
    unconfirmed?: true;
    /** By name unless given. */
    sort?: PeopleSort;
    desc?: true;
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

/** Read the filters from the URL. `groups`: the group ids the user may filter by. */
export function parsePeopleFilters(
    params: Params,
    known: { groups: readonly string[] },
): PeopleFilters {
    const q = one(params.q)?.trim().slice(0, MAX_QUERY);
    const group = one(params.group);
    const page = Number(one(params.page));
    const filters: PeopleFilters = {
        q: q || undefined,
        faith: pick(one(params.faith), FAITHS),
        activity: pick(one(params.activity), ACTIVITY_FILTERS),
        gender: pick(one(params.gender), GENDERS),
        group: group && known.groups.includes(group) ? group : undefined,
        unconfirmed: one(params.unconfirmed) === "1" ? true : undefined,
        sort: pick(one(params.sort), PEOPLE_SORTS),
        desc: one(params.desc) === "1" ? true : undefined,
        page: Number.isInteger(page) && page > 1 ? page : undefined,
    };
    return Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== undefined),
    ) as PeopleFilters;
}

/** Whether anything narrows the default list (paging and sorting do not). */
export function hasPeopleFilters(f: PeopleFilters): boolean {
    return Object.keys(f).some((k) => !["page", "sort", "desc"].includes(k));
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
        sort: f.sort ?? "name",
        descending: f.desc ?? false,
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
