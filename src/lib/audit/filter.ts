import { TIME_ZONE } from "@/i18n/config";

// "erase": a person record erased on request (004 T006); the row carries no data.
export const AUDIT_ACTIONS = ["insert", "update", "delete", "erase"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditFilters = {
    actor?: string;
    action?: AuditAction;
    table?: string;
    /** Days as YYYY-MM-DD, in Vietnam time; both inclusive. */
    from?: string;
    to?: string;
    /** Paging: show entries older than this id. */
    before?: number;
};

type Params = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

/** A real calendar day written as YYYY-MM-DD. */
function isDay(value: string | undefined): value is string {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return (
        !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
    );
}

/** Reads the filters from the URL; unknown or malformed values are ignored. */
export function parseAuditFilters(
    params: Params,
    known: { actors: string[]; tables: string[] },
): AuditFilters {
    const actor = one(params.actor);
    const action = one(params.action);
    const table = one(params.table);
    const from = one(params.from);
    const to = one(params.to);
    const before = Number(one(params.before));
    return {
        ...(actor && known.actors.includes(actor) && { actor }),
        ...(action &&
            (AUDIT_ACTIONS as readonly string[]).includes(action) && {
                action: action as AuditAction,
            }),
        ...(table && known.tables.includes(table) && { table }),
        ...(isDay(from) && { from }),
        ...(isDay(to) && { to }),
        ...(Number.isSafeInteger(before) && before > 0 && { before }),
    };
}

// Vietnam has one offset all year (no daylight saving time).
const VIETNAM_OFFSET = "+07:00";
if (TIME_ZONE !== "Asia/Ho_Chi_Minh") {
    throw new Error("Update VIETNAM_OFFSET for the new time zone");
}

/** The start of a day in Vietnam time, as an ISO timestamp. */
export function startOfDay(day: string): string {
    return `${day}T00:00:00${VIETNAM_OFFSET}`;
}

/** The start of the next day in Vietnam time: the exclusive end of `day`. */
export function startOfNextDay(day: string): string {
    const next = new Date(`${day}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    return startOfDay(next.toISOString().slice(0, 10));
}

/** Whether any filter (not paging) is set. */
export function hasAuditFilters(filters: AuditFilters): boolean {
    return !!(
        filters.actor ||
        filters.action ||
        filters.table ||
        filters.from ||
        filters.to
    );
}

/** The URL query for these filters, with changes (for paging links). */
export function auditQuery(
    filters: AuditFilters,
    change: Partial<AuditFilters> = {},
): string {
    const merged = { ...filters, ...change };
    const params = new URLSearchParams();
    for (const key of [
        "actor",
        "action",
        "table",
        "from",
        "to",
        "before",
    ] as const) {
        const value = merged[key];
        if (value !== undefined) params.set(key, String(value));
    }
    const query = params.toString();
    return query ? `?${query}` : "";
}

type Row = Record<string, unknown> | null;

/** Bookkeeping columns that change on every write: not shown as changes. */
const IGNORED = new Set(["created_at", "updated_at"]);

export type FieldChange = { field: string; before: unknown; after: unknown };

/**
 * The fields to show for one entry: for an update, only those that changed; for an
 * insert or a delete, every field.
 */
export function changedFields(oldData: Row, newData: Row): FieldChange[] {
    const fields = new Set([
        ...Object.keys(oldData ?? {}),
        ...Object.keys(newData ?? {}),
    ]);
    const changes: FieldChange[] = [];
    for (const field of fields) {
        if (IGNORED.has(field)) continue;
        const before = oldData?.[field] ?? null;
        const after = newData?.[field] ?? null;
        if (
            oldData &&
            newData &&
            JSON.stringify(before) === JSON.stringify(after)
        ) {
            continue;
        }
        changes.push({ field, before, after });
    }
    return changes;
}
