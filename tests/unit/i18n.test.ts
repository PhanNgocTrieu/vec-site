import { createFormatter } from "next-intl";
import { describe, expect, it } from "vitest";
import { TIME_ZONE } from "@/i18n/config";
import { loadMessages, mergeMessages } from "@/i18n/messages";
import {
    compareMessages,
    flattenKeys,
    isPublicKey,
} from "../../scripts/i18n-keys.mts";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

describe("mergeMessages", () => {
    const base = { A: { hello: "Hello", bye: "Bye" }, B: { x: "X" } };

    it("keeps the translation where it exists", () => {
        const merged = mergeMessages(base, { A: { hello: "Xin chào" } });
        expect(merged).toEqual({
            A: { hello: "Xin chào", bye: "Bye" },
            B: { x: "X" },
        });
    });

    it("falls back to English for a missing key or namespace", () => {
        expect(mergeMessages(base, {})).toEqual(base);
    });

    it("does not change the English source", () => {
        mergeMessages(base, { A: { hello: "Xin chào" } });
        expect(base.A.hello).toBe("Hello");
    });
});

describe("loadMessages", () => {
    it("loads English as is", async () => {
        expect(await loadMessages("en")).toEqual(en);
    });

    it("loads Vietnamese on top of English", async () => {
        const messages = (await loadMessages("vi")) as typeof vi;
        expect(messages.Admin.loginTitle).toBe("Đăng nhập");
        expect(flattenKeys(messages).sort()).toEqual(flattenKeys(en).sort());
    });
});

describe("compareMessages (check-i18n)", () => {
    it("reports keys only in the translation as extra", () => {
        expect(
            compareMessages({ A: { a: "" } }, { A: { a: "", typo: "" } }),
        ).toEqual({
            extra: ["A.typo"],
            missing: [],
        });
    });

    it("reports untranslated keys as missing", () => {
        expect(
            compareMessages({ A: { a: "", b: "" } }, { A: { a: "" } }),
        ).toEqual({
            extra: [],
            missing: ["A.b"],
        });
    });

    it("the real vi.json has no extra keys", () => {
        expect(compareMessages(en, vi).extra).toEqual([]);
    });
});

describe("date and number formatting", () => {
    // 2026-12-03 18:30 UTC is 2026-12-04 01:30 in Vietnam (UTC+7).
    const instant = new Date("2026-12-03T18:30:00Z");

    it("shows Vietnam time in Vietnamese", () => {
        const format = createFormatter({ locale: "vi", timeZone: TIME_ZONE });
        const text = format.dateTime(instant, {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
        expect(text).toContain("01:30");
        expect(text).toContain("04/12/2026");
    });

    it("shows Vietnam time in English", () => {
        const format = createFormatter({ locale: "en", timeZone: TIME_ZONE });
        const text = format.dateTime(instant, {
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
        });
        expect(text).toBe("December 4, 2026 at 1:30 AM");
    });

    it("formats VND amounts per language", () => {
        const amount = 1250000;
        const style = { style: "currency", currency: "VND" } as const;
        expect(
            createFormatter({ locale: "vi", timeZone: TIME_ZONE }).number(
                amount,
                style,
            ),
        ).toMatch(/^1\.250\.000\s₫$/);
        expect(
            createFormatter({ locale: "en", timeZone: TIME_ZONE }).number(
                amount,
                style,
            ),
        ).toBe("₫1,250,000");
    });
});

describe("isPublicKey (check-i18n, 002 plan D2)", () => {
    it.each([
        "Public.vision",
        "PublicNav.home",
        "Give.title",
        "Seo.homeDescription",
    ])("%s is public: missing from vi.json is an error", (key) =>
        expect(isPublicKey(key)).toBe(true),
    );

    it.each(["Admin.signOut", "Login.intro", "Publicity.x"])(
        "%s is not public: missing from vi.json is a warning",
        (key) => expect(isPublicKey(key)).toBe(false),
    );

    it("vi.json translates every public key", () => {
        const { missing } = compareMessages(en, vi);
        expect(missing.filter(isPublicKey)).toEqual([]);
    });
});
