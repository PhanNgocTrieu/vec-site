// Event times are typed and shown in Vietnam time (005 plan section 5). Vietnam has no
// daylight saving, so a form value "YYYY-MM-DDTHH:mm" is that moment at +07:00.

export const EVENT_TIME_ZONE = "Asia/Ho_Chi_Minh";

const INPUT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export const isTimeInput = (v: unknown): v is string =>
    typeof v === "string" &&
    INPUT.test(v) &&
    !Number.isNaN(Date.parse(`${v}:00+07:00`));

/** A datetime-local value (Vietnam time) as an ISO moment. */
export const fromTimeInput = (v: string) =>
    new Date(`${v}:00+07:00`).toISOString();

/** An ISO moment as a datetime-local value in Vietnam time. */
export function toTimeInput(iso: string): string {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-GB", {
            timeZone: EVENT_TIME_ZONE,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        })
            .formatToParts(new Date(iso))
            .map((p) => [p.type, p.value]),
    );
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** A moment for people to read, in Vietnam time and the reader's language. */
export function formatEventTime(iso: string, locale: string): string {
    return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
        timeZone: EVENT_TIME_ZONE,
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).format(new Date(iso));
}

/** An address-friendly name from a title: no accents, lowercase, dashes. */
export function slugify(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60)
        .replace(/-+$/g, "");
}
