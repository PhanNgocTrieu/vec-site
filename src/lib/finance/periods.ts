/** Today in Vietnam, where the church is, as "YYYY-MM-DD". */
export function todayInVietnam(now = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(now);
}

/** A year from a search parameter, or the fallback when missing or out of range. */
export function yearParam(
    value: string | string[] | undefined,
    fallback: number,
) {
    const n = Number(Array.isArray(value) ? value[0] : value);
    return Number.isInteger(n) && n >= 2000 && n <= 2200 ? n : fallback;
}
