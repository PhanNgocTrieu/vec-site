/** Today in Vietnam, where the church is, as "YYYY-MM-DD". */
export function todayInVietnam(now = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(now);
}
