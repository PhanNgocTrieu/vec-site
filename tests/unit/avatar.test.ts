import { describe, expect, it } from "vitest";
import { AVATAR_TONES, avatarTone, initials } from "@/lib/ui/avatar";

describe("initials (010 plan D8)", () => {
    it.each([
        ["Nguyễn Văn An", "VA"],
        ["Trần Thị Bích", "TB"],
        ["  Lê   Đức  ", "LĐ"],
        ["An", "A"],
        ["ánh", "Á"],
        ["John Smith", "JS"],
        ["", "?"],
        ["   ", "?"],
    ])("%j → %s", (name, expected) => {
        expect(initials(name)).toBe(expected);
    });
});

describe("avatarTone", () => {
    it("is stable for the same id and within 1–6", () => {
        const id = "00000000-0000-0000-0000-000000000001";
        expect(avatarTone(id)).toBe(avatarTone(id));
        for (let i = 0; i < 200; i++) {
            const tone = avatarTone(`id-${i}`);
            expect(tone).toBeGreaterThanOrEqual(1);
            expect(tone).toBeLessThanOrEqual(AVATAR_TONES);
        }
    });

    it("spreads ids over every colour", () => {
        const tones = new Set(
            Array.from({ length: 100 }, (_, i) => avatarTone(`person-${i}`)),
        );
        expect(tones.size).toBe(AVATAR_TONES);
    });
});
