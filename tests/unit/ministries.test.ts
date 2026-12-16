import { describe, expect, it } from "vitest";
import { sortPlanGroups } from "@/lib/ministries/pinned";
import {
    activitySchema,
    planSchema,
    TASK_ASSIGNEES_MAX,
    taskSchema,
    taskStatusSchema,
    visitSchema,
} from "@/lib/validation/ministries";

const id = (n: number) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const messages = (r: {
    success: boolean;
    error?: { issues: { message: string }[] };
}) => (r.success ? [] : (r.error?.issues.map((i) => i.message) ?? []));

describe("planSchema (009 US1)", () => {
    const plan = {
        groupId: id(1),
        title: "Christmas service",
        description: "",
        startsOn: "2026-12-01",
        endsOn: "2026-12-25",
        ownerId: "",
        status: "active",
    };

    it("accepts a plan with no owner and the same start and end day", () => {
        expect(planSchema.safeParse(plan).success).toBe(true);
        expect(
            planSchema.safeParse({ ...plan, endsOn: plan.startsOn }).success,
        ).toBe(true);
    });

    it("refuses an end before the start, a blank title and a bad day", () => {
        expect(
            messages(planSchema.safeParse({ ...plan, endsOn: "2026-11-30" })),
        ).toEqual(["endBeforeStart"]);
        expect(
            messages(planSchema.safeParse({ ...plan, title: "   " })),
        ).toEqual(["required"]);
        expect(
            messages(planSchema.safeParse({ ...plan, startsOn: "2026-02-30" })),
        ).toContain("day");
    });

    it("refuses a missing group and a status that does not exist", () => {
        expect(
            messages(planSchema.safeParse({ ...plan, groupId: "" })),
        ).toEqual(["required"]);
        expect(
            planSchema.safeParse({ ...plan, status: "paused" }).success,
        ).toBe(false);
    });
});

describe("activitySchema and taskSchema (009 US2)", () => {
    it("lets an activity have no due date", () => {
        expect(
            activitySchema.safeParse({ title: "Rehearsal", dueOn: "" }).success,
        ).toBe(true);
    });

    it("gives a task to at most ten admin users", () => {
        const task = {
            activityId: id(2),
            title: "Print the song sheets",
            description: "",
            dueOn: "",
            assigneeIds: [] as string[],
        };
        expect(taskSchema.safeParse(task).success).toBe(true);
        const many = Array.from({ length: TASK_ASSIGNEES_MAX + 1 }, (_, i) =>
            id(i + 10),
        );
        expect(
            messages(taskSchema.safeParse({ ...task, assigneeIds: many })),
        ).toEqual(["tooMany"]);
    });
});

describe("taskStatusSchema (009 plan D5)", () => {
    it("needs a note to mark a task blocked, not for other statuses", () => {
        expect(
            messages(
                taskStatusSchema.safeParse({ status: "blocked", note: " " }),
            ),
        ).toEqual(["blockedNeedsNote"]);
        expect(
            taskStatusSchema.safeParse({
                status: "blocked",
                note: "No projector",
            }).success,
        ).toBe(true);
        expect(
            taskStatusSchema.safeParse({ status: "done", note: "" }).success,
        ).toBe(true);
    });
});

describe("visitSchema (009 US5)", () => {
    const visit = {
        personId: id(3),
        visitorId: id(4),
        plannedOn: "2026-12-20",
        method: "home",
        status: "to_visit",
        visitedOn: "",
        followUp: "",
    };

    it("needs the visit date once visited", () => {
        expect(visitSchema.safeParse(visit).success).toBe(true);
        expect(
            messages(visitSchema.safeParse({ ...visit, status: "visited" })),
        ).toEqual(["visitedNeedsDate"]);
        expect(
            visitSchema.safeParse({
                ...visit,
                status: "visited",
                visitedOn: "2026-12-21",
            }).success,
        ).toBe(true);
    });

    it("refuses an unknown method", () => {
        expect(
            visitSchema.safeParse({ ...visit, method: "letter" }).success,
        ).toBe(false);
    });
});

describe("sortPlanGroups (009 plan D10)", () => {
    const group = (n: number, nameEn: string, nameVi: string) => ({
        id: id(n),
        kind: "ministry",
        nameEn,
        nameVi,
    });
    const groups = [
        group(1, "Children", "Thiếu nhi"),
        group(2, "Treasury Team", "Ban Thủ quỹ"),
        group(3, "Media Team", "Ban Truyền thông"),
        group(4, "Hai Chau", "Hải Châu"),
        group(5, "Worship Team", "Ban Thờ phượng"),
        group(6, "Translation Team", "Ban Phiên dịch"),
    ];

    it("puts the four ministries first in their fixed order, then the rest by name", () => {
        expect(sortPlanGroups(groups, "en").map((g) => g.nameEn)).toEqual([
            "Worship Team",
            "Media Team",
            "Translation Team",
            "Treasury Team",
            "Children",
            "Hai Chau",
        ]);
    });

    it("sorts the rest by the Vietnamese name in Vietnamese", () => {
        expect(
            sortPlanGroups(groups, "vi")
                .slice(4)
                .map((g) => g.nameVi),
        ).toEqual(["Hải Châu", "Thiếu nhi"]);
    });

    it("keeps a renamed ministry, only without its place", () => {
        const renamed = [group(7, "Praise Team", "Ban Ca ngợi"), ...groups];
        expect(sortPlanGroups(renamed, "en").map((g) => g.nameEn)).toContain(
            "Praise Team",
        );
    });
});
