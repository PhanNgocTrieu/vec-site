import { describe, expect, it } from "vitest";
import { canPromote, firstWaitlisted, seatsTaken } from "@/lib/events/capacity";
import { registrationsSheet } from "@/lib/events/export";
import { fromTimeInput, slugify, toTimeInput } from "@/lib/events/time";
import { eventSchema } from "@/lib/validation/events";

// 005 T011 (US4): Vietnam times, web addresses, seats and the waiting list, the event
// form, the columns of the registrations file.
describe("events", () => {
    it("reads and writes times in Vietnam time", () => {
        expect(fromTimeInput("2027-04-04T09:00")).toBe(
            "2027-04-04T02:00:00.000Z",
        );
        expect(toTimeInput("2027-04-03T17:30:00Z")).toBe("2027-04-04T00:30");
    });

    it("makes a web address from a Vietnamese title", () => {
        expect(slugify("Lễ Phục Sinh 2027!")).toBe("le-phuc-sinh-2027");
        expect(slugify("Đêm Giáng Sinh")).toBe("dem-giang-sinh");
        expect(slugify("  --  ")).toBe("");
    });

    const rows = [
        {
            id: "a",
            status: "registered" as const,
            guests: 2,
            createdAt: "2027-01-01T00:00:00Z",
        },
        {
            id: "c",
            status: "waitlisted" as const,
            guests: 1,
            createdAt: "2027-01-03T00:00:00Z",
        },
        {
            id: "b",
            status: "waitlisted" as const,
            guests: 0,
            createdAt: "2027-01-02T00:00:00Z",
        },
        {
            id: "d",
            status: "cancelled" as const,
            guests: 5,
            createdAt: "2027-01-01T00:00:00Z",
        },
    ];

    it("counts seats with guests, and finds the first on the waiting list", () => {
        expect(seatsTaken(rows)).toBe(3);
        expect(firstWaitlisted(rows)?.id).toBe("b");
        expect(canPromote(rows, 3)).toBe(false);
        expect(canPromote(rows, 4)).toBe(true);
        expect(canPromote(rows, null)).toBe(true);
        expect(canPromote(rows.slice(0, 1), null)).toBe(false);
    });

    const base = {
        titleEn: "Fake Easter",
        titleVi: "",
        descriptionEn: "",
        descriptionVi: "",
        location: "",
        slug: "fake-easter",
        startsAt: "2027-04-04T09:00",
        endsAt: "",
        audience: "public",
        published: true,
        registrationEnabled: true,
        capacity: "",
        registrationDeadline: "",
        questions: [],
    };

    it("checks the event form", () => {
        expect(eventSchema.safeParse(base).success).toBe(true);
        const issue = (v: object) =>
            eventSchema.safeParse({ ...base, ...v }).error?.issues[0]?.message;
        expect(issue({ titleEn: "" })).toBe("titleRequired");
        expect(issue({ slug: "Not OK" })).toBe("slugInvalid");
        expect(issue({ endsAt: "2027-04-04T08:00" })).toBe("endsBeforeStart");
        expect(issue({ capacity: "0" })).toBe("capacityInvalid");
        expect(issue({ audience: "" })).toBe("audienceRequired");
        expect(
            issue({
                questions: [
                    { id: "q1", labelEn: "", labelVi: "", required: false },
                ],
            }),
        ).toBe("labelRequired");
    });

    it("writes one column per extra question in the registrations file", () => {
        const sheet = registrationsSheet(
            [
                {
                    name: "Fake A",
                    email: "a@vision-fake.test",
                    phone: null,
                    guests: 1,
                    status: "Registered",
                    attended: true,
                    registeredAt: "1 Jan",
                    answers: { q1: "Vegetarian" },
                },
            ],
            {
                church: "Church",
                title: "Fake Easter",
                exportedAt: "at",
                exportedBy: "by",
            },
            [{ id: "q1", label: "Food" }],
            {
                name: "Name",
                email: "Email",
                phone: "Phone",
                guests: "Guests",
                status: "Status",
                attended: "Came",
                registeredAt: "Registered",
                yes: "Yes",
                no: "No",
                none: "None",
            },
        );
        const values = sheet.map((row) =>
            row.map((c) =>
                c && typeof c === "object" && "value" in c ? c.value : c,
            ),
        );
        expect(values[5]).toEqual([
            "Name",
            "Email",
            "Phone",
            "Guests",
            "Status",
            "Came",
            "Registered",
            "Food",
        ]);
        expect(values[6]).toEqual([
            "Fake A",
            "a@vision-fake.test",
            "",
            1,
            "Registered",
            "Yes",
            "1 Jan",
            "Vegetarian",
        ]);
    });
});
