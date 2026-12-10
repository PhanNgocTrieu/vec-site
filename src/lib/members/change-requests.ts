import "server-only";

/**
 * Why a change request could not be sent (004 US11, plan D31). Messages are keys under
 * `ChangeRequests.errors` in messages/*.json.
 */
export type ChangeRequestError =
    | "notFound"
    | "forbidden"
    | "noChanges"
    | "stale"
    | "invalid"
    | "alreadyHere"
    | "failed";
export type ChangeRequestResult =
    { ok: true } | { ok: false; error: ChangeRequestError };

/**
 * Maps an error from request_member_change / request_household_change to what the form
 * shows; logs only the error code.
 */
export function changeRequestFailure(
    code: string | undefined,
    context: string,
): ChangeRequestResult {
    switch (code) {
        // Not someone (or a household) the user is responsible for.
        case "42501":
            return { ok: false, error: "forbidden" };
        case "P0002":
            return { ok: false, error: "notFound" };
        // The record changed since the form was opened.
        case "40001":
            return { ok: false, error: "stale" };
        // The only 22023 our values can cause: nothing differs from the record.
        case "22023":
            return { ok: false, error: "noChanges" };
        case "23514":
        case "22007":
        case "22008":
        case "22P02":
            return { ok: false, error: "invalid" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}
