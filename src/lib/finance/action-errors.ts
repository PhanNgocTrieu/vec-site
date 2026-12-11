import "server-only";

/** What a finance server action can answer instead of success: keys of Finance.errors. */
export type FinanceError =
    | "invalid"
    | "notFound"
    | "stale"
    | "ownCount"
    | "ownRequest"
    | "notWaiting"
    | "closedMonth"
    | "archived"
    | "forbidden"
    | "fileTooLarge"
    | "fileWrongType"
    | "fileEmpty"
    | "earlierOpen"
    | "laterClosed"
    | "failed";

export type FinanceResult<T = undefined> =
    | ({ ok: true } & (T extends undefined ? object : { value: T }))
    | { ok: false; error: FinanceError };

/**
 * Maps a database error (codes of the finance migrations: 42501 permission, 55000 state,
 * 40001 changed meanwhile, 22023 bad data, P0002 not found) to what the page shows.
 * Logs only the error code, never data.
 */
export function financeFailure(
    code: string | undefined,
    message: string | undefined,
    context: string,
): { ok: false; error: FinanceError } {
    const says = (text: string) => message?.includes(text) ?? false;
    switch (code) {
        case "40001":
            return { ok: false, error: "stale" };
        case "42501":
            if (says("second person")) return { ok: false, error: "ownCount" };
            if (says("Someone else must review")) {
                return { ok: false, error: "ownRequest" };
            }
            return { ok: false, error: "forbidden" };
        case "55000":
            if (says("is closed")) return { ok: false, error: "closedMonth" };
            if (says("earlier months"))
                return { ok: false, error: "earlierOpen" };
            if (says("later months"))
                return { ok: false, error: "laterClosed" };
            return { ok: false, error: "notWaiting" };
        case "22023":
            return {
                ok: false,
                error: says("archived") ? "archived" : "invalid",
            };
        case "23514":
        case "23505":
            return { ok: false, error: "invalid" };
        case "P0002":
            return { ok: false, error: "notFound" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}
