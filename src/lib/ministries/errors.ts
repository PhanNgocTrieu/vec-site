/** What a plan, task or visit form says when the database refuses (009 plan section 4). */
export type MinistryError =
    "forbidden" | "invalid" | "archived" | "stale" | "notFound" | "failed";
export type MinistryResult<T = object> =
    ({ ok: true } & T) | { ok: false; error: MinistryError };

export function ministryFailure(
    code: string | undefined,
    context: string,
): { ok: false; error: MinistryError } {
    if (code === "42501") return { ok: false, error: "forbidden" };
    if (code === "55000") return { ok: false, error: "archived" };
    if (code === "40001") return { ok: false, error: "stale" };
    if (code === "22023" || code === "23514")
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}
