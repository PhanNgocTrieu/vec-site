import { describe, expect, it } from "vitest";
import { ACTIVITIES } from "@/lib/members/filter";
import { USER_STATUSES } from "@/lib/users/filter";
import { STATUS_TONES, statusTone, TONES } from "@/lib/ui/status-tones";

describe("status tones (010 plan D9)", () => {
    it("every mapped status has a known tone", () => {
        for (const statuses of Object.values(STATUS_TONES)) {
            for (const tone of Object.values(statuses)) {
                expect(TONES).toContain(tone);
            }
        }
    });

    it("covers every person activity", () => {
        for (const a of ACTIVITIES) {
            expect(Object.keys(STATUS_TONES.activity)).toContain(a);
        }
    });

    it("covers every account status", () => {
        for (const s of USER_STATUSES) {
            expect(Object.keys(STATUS_TONES.user)).toContain(s);
        }
    });

    it("unknown values are neutral", () => {
        expect(statusTone("user", "something-else")).toBe("neutral");
    });

    it("pending requests warn, rejected ones are danger", () => {
        expect(statusTone("memberChange", "pending")).toBe("warning");
        expect(statusTone("memberChange", "rejected")).toBe("danger");
    });
});
