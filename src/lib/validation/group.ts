import { z } from "zod";

export const GROUP_NAME_MAX = 80;
export const GROUP_DESCRIPTION_MAX = 1000;

export const GROUP_KINDS = ["ministry", "small_group"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

/** Roles in a group, in the order members are listed (spec US5). */
export const GROUP_ROLES = ["lead", "deputy", "member"] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

/**
 * A ministry or small group (004 US5), shared by the form and the server action. At
 * least one of the two names is needed. Error messages are keys under `Groups.errors`.
 */
export const groupSchema = z
    .object({
        kind: z.enum(GROUP_KINDS),
        nameEn: z.string().trim().max(GROUP_NAME_MAX, "tooLong"),
        nameVi: z.string().trim().max(GROUP_NAME_MAX, "tooLong"),
        description: z.string().trim().max(GROUP_DESCRIPTION_MAX, "tooLong"),
    })
    .refine((v) => v.nameEn !== "" || v.nameVi !== "", {
        message: "nameRequired",
        path: ["nameVi"],
    });

export type GroupInput = z.input<typeof groupSchema>;

export const groupRoleSchema = z.enum(GROUP_ROLES);
