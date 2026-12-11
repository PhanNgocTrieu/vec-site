/** Dates on finance pages, as the reader's language writes them. */

const intlLocale = (locale: string) => (locale === "vi" ? "vi-VN" : "en-GB");

/** A calendar day ("YYYY-MM-DD"), e.g. "11 Dec 2026" or "11 thg 12, 2026". */
export const formatDay = (date: string, locale: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
        dateStyle: "medium",
        timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`));

/** A month ("YYYY-MM-DD", any day of it), e.g. "December 2026" or "tháng 12 năm 2026". */
export const formatMonth = (date: string, locale: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(new Date(`${date.slice(0, 7)}-01T00:00:00Z`));

/** A moment, in Vietnam's time. */
export const formatMoment = (at: string, locale: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date(at));
