import { createFormatter } from "next-intl";
import { describe, expect, it } from "vitest";
import { isCurrent } from "@/components/public/nav-links";
import { TIME_ZONE } from "@/i18n/config";
import { church } from "@/content/church";
import {
    mapsHref,
    serviceDate,
    sortServices,
    telHref,
} from "@/lib/service-times";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

describe("isCurrent (public menu)", () => {
    it("marks home only on the home page", () => {
        expect(isCurrent("/", "/")).toBe(true);
        expect(isCurrent("/", "/about")).toBe(false);
    });

    it("marks a section on its page and its subpages", () => {
        expect(isCurrent("/give", "/give")).toBe(true);
        expect(isCurrent("/give", "/give/more")).toBe(true);
        expect(isCurrent("/give", "/giver")).toBe(false);
    });
});

describe("service times", () => {
    const fmt = (locale: string, weekday: number, time: string) =>
        createFormatter({ locale, timeZone: TIME_ZONE }).dateTime(
            serviceDate({ weekday, time }),
            { weekday: "long", hour: "numeric", minute: "2-digit" },
        );

    it("shows the weekday and Vietnam time in the page's language", () => {
        expect(fmt("en", 0, "09:30")).toMatch(/^Sunday.*9:30\sAM$/);
        expect(fmt("en", 6, "19:00")).toMatch(/^Saturday.*7:00\sPM$/);
        expect(fmt("vi", 0, "09:30")).toMatch(/9:30/);
        expect(fmt("vi", 0, "09:30")).toMatch(/Chủ Nhật/i);
    });

    it("shows a start and end time as one range", () => {
        const range = (locale: string) =>
            createFormatter({ locale, timeZone: TIME_ZONE }).dateTimeRange(
                serviceDate({ weekday: 0, time: "15:00" }),
                serviceDate({ weekday: 0, time: "17:00" }),
                { weekday: "long", hour: "numeric", minute: "2-digit" },
            );
        expect(range("en")).toMatch(/^Sunday.*3:00\s.\s5:00\sPM$/);
        expect(range("vi")).toMatch(/15:00\s?.\s?17:00/);
        expect(range("vi")).toMatch(/Chủ Nhật/i);
    });

    it("keeps an early-morning service on its own day (UTC is the day before)", () => {
        expect(fmt("en", 0, "06:00")).toMatch(/^Sunday/);
    });

    it("sorts from Sunday, then by time", () => {
        const s = (id: string, weekday: number, time: string) => ({
            id,
            weekday,
            time,
            language: "en" as const,
        });
        expect(
            sortServices([
                s("c", 3, "19:00"),
                s("b", 0, "14:00"),
                s("a", 0, "09:00"),
            ]).map((x) => x.id),
        ).toEqual(["a", "b", "c"]);
    });

    it("makes a tel: link from a phone number with spaces", () => {
        expect(telHref("0900 000 000")).toBe("tel:0900000000");
        expect(telHref("+84 900 000 000")).toBe("tel:+84900000000");
    });
});

describe("Google Maps link", () => {
    it("searches for the address, encoded", () => {
        expect(mapsHref("12 Lê Lợi, Quận 1")).toBe(
            "https://www.google.com/maps/search/?api=1&query=12%20L%C3%AA%20L%E1%BB%A3i%2C%20Qu%E1%BA%ADn%201",
        );
    });
});

describe("service names", () => {
    it.each([
        ["en", en],
        ["vi", vi],
    ])("every service in church.ts has a name in %s.json", (_, messages) => {
        const names = (messages.Visit.services ?? {}) as Record<string, string>;
        for (const s of church.serviceTimes) {
            expect(names[s.id], s.id).toBeTruthy();
        }
    });
});
