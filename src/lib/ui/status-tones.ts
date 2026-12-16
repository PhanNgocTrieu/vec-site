/**
 * One place that decides the colour of each status badge (010 plan D9,
 * specs/ui-system/components.md "Huy hiệu trạng thái"). Pages pass the value and a
 * translated label; later features add their statuses here.
 */

export const TONES = [
    "success",
    "warning",
    "danger",
    "info",
    "neutral",
] as const;
export type Tone = (typeof TONES)[number];

export const STATUS_TONES = {
    /** Admin accounts (001). */
    user: { invited: "warning", active: "success", disabled: "neutral" },
    /** A person's activity in the church (004). */
    activity: { active: "success", moved_away: "neutral", deceased: "neutral" },
    /** Member change requests (004 US11). */
    memberChange: {
        pending: "warning",
        approved: "success",
        rejected: "danger",
    },
    /** Audit log actions (001). */
    audit: {
        insert: "success",
        update: "info",
        delete: "danger",
        erase: "danger",
    },
    /** Groups (004). */
    group: { active: "success", archived: "neutral" },
    /** Offering counts (006 US2, US3). */
    offeringCount: {
        pending: "warning",
        mismatch: "danger",
        confirmed: "info",
        posted: "success",
    },
    /** Expense requests (006 US7). */
    expenseRequest: {
        pending: "warning",
        approved: "info",
        paid: "success",
        rejected: "danger",
        cancelled: "neutral",
    },
    /** Finance funds, money accounts, categories (006 US1). */
    financeItem: { active: "success", archived: "neutral", voided: "danger" },
    /** Events (005 US4). */
    event: { draft: "neutral", published: "success", cancelled: "danger" },
    /** Event registrations (005 US4). */
    registration: {
        registered: "success",
        waitlisted: "warning",
        cancelled: "neutral",
    },
    /** Plans (009 US1). */
    plan: { active: "info", done: "success", cancelled: "neutral" },
    /** Tasks (009 US2): blocked stands out (D5). */
    task: {
        todo: "neutral",
        doing: "info",
        blocked: "warning",
        done: "success",
        cancelled: "neutral",
    },
    /** Visits (009 US5). */
    visit: { to_visit: "info", waiting: "warning", visited: "success" },
} as const satisfies Record<string, Record<string, Tone>>;

export type StatusDomain = keyof typeof STATUS_TONES;

/** The tone of a status; an unknown value is neutral rather than an error. */
export function statusTone(domain: StatusDomain, value: string): Tone {
    const tones: Record<string, Tone> = STATUS_TONES[domain];
    return tones[value] ?? "neutral";
}
