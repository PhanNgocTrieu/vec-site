import type { ServiceTime } from "@/content/church";

/**
 * A moment on the given weekday and Vietnam time, to format with next-intl (weekday name and
 * time in the page's language, time zone Asia/Ho_Chi_Minh). Any week works; this one starts on
 * Sunday 2026-01-04. Vietnam is UTC+7 with no daylight saving.
 */
export function serviceDate({
    weekday,
    time,
}: Pick<ServiceTime, "weekday" | "time">): Date {
    const [hour, minute] = time.split(":").map(Number);
    return new Date(Date.UTC(2026, 0, 4 + weekday, hour - 7, minute));
}

/** Sorted from Sunday, then by time. */
export function sortServices(list: readonly ServiceTime[]): ServiceTime[] {
    return [...list].sort(
        (a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time),
    );
}

/** A tel: link target: digits and a leading +. */
export function telHref(phone: string): string {
    return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/**
 * A Google Maps search link for the address (002 plan D12): a plain link, no embedded map,
 * so no third-party cookies on our pages.
 */
export function mapsHref(address: string): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
