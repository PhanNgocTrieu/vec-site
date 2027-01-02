import { z } from "zod";

// Roles and the leader team (spec 3.2, 3.5; decision 20), shared by the forms and the
// server actions. Error messages are keys under `Roles.errors` and `Leaders.errors`.

export const ROLE_NAME_MAX = 80;
export const ROLE_DESCRIPTION_MAX = 1000;
export const LEADER_TITLE_MAX = 120;

/** Where a role sits on the org chart (church_roles.chart_level); "": nowhere. */
export const CHART_LEVELS = [
    "head_unit",
    "core_leader",
    "core_team",
    "department",
    "cell_group",
] as const;

export const roleSchema = z
    .object({
        nameEn: z.string().trim().max(ROLE_NAME_MAX, "tooLong"),
        nameVi: z.string().trim().max(ROLE_NAME_MAX, "tooLong"),
        descriptionEn: z.string().trim().max(ROLE_DESCRIPTION_MAX, "tooLong"),
        descriptionVi: z.string().trim().max(ROLE_DESCRIPTION_MAX, "tooLong"),
        sortOrder: z
            .string()
            .trim()
            .regex(/^\d{1,4}$/, "sortOrder"),
        chartLevel: z.enum(["", ...CHART_LEVELS]),
    })
    .refine((v) => v.nameEn !== "" || v.nameVi !== "", {
        message: "nameRequired",
        path: ["nameVi"],
    });
export type RoleInput = z.input<typeof roleSchema>;

export const roleColumns = (v: z.output<typeof roleSchema>) => ({
    name_en: v.nameEn || null,
    name_vi: v.nameVi || null,
    description_en: v.descriptionEn || null,
    description_vi: v.descriptionVi || null,
    sort_order: Number(v.sortOrder),
    chart_level: v.chartLevel || null,
});

export const LEADER_NAME_MAX = 120;

export const leaderSchema = z.object({
    /** Typed: a member picked from the suggestions, or any other name. */
    person: z
        .string()
        .trim()
        .min(1, "personRequired")
        .max(LEADER_NAME_MAX, "tooLong"),
    roleId: z.uuid("roleRequired"),
    title: z.string().trim().max(LEADER_TITLE_MAX, "tooLong"),
    groupId: z.union([z.literal(""), z.uuid()]),
    startedOn: z
        .string()
        .trim()
        .regex(/^$|^\d{4}-\d{2}-\d{2}$/, "invalidDate"),
});
export type LeaderInput = z.input<typeof leaderSchema>;

export const leaderColumns = (v: z.output<typeof leaderSchema>) => ({
    role_id: v.roleId,
    title: v.title || null,
    group_id: v.groupId || null,
    started_on: v.startedOn || null,
});

/** A person in a unit of the leader team page: the unit itself says the group. */
export const unitPersonSchema = leaderSchema
    .omit({ groupId: true })
    /** Leads the ministry; ignored in Head Unit and Core Team. */
    .extend({ leader: z.boolean() });
export type UnitPersonInput = z.input<typeof unitPersonSchema>;

export const unitPersonColumns = (v: z.output<typeof unitPersonSchema>) => ({
    role_id: v.roleId,
    title: v.title || null,
    started_on: v.startedOn || null,
});
