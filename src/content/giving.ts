// Public giving funds shown on /give, each with its own VietQR code (002 spec US4, plan D1).
// Real church accounts only, added by PR; never fake data (fake funds for tests are in
// fake-data/fixtures/giving.ts). Names and descriptions are in messages: Give.funds.<id>.
import { z } from "zod";

export const fundSchema = z.object({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/, "lowercase id, e.g. missions"),
    /** NAPAS bank identification number (6 digits), e.g. 970422 for MB. */
    bankBin: z.string().regex(/^\d{6}$/),
    /** Bank name as people know it, e.g. "MB Bank". */
    bankName: z.string().trim().min(2).max(60),
    /** Digits, or capitals and digits for a named account (MB lets people choose one). */
    accountNumber: z.string().regex(/^[A-Z0-9]{6,19}$/),
    /** As the bank shows it: capitals without diacritics. */
    accountHolder: z.string().regex(/^[A-Z0-9 .,&()-]{2,70}$/),
    /** Pre-filled transfer note: capitals and digits without diacritics, so bank statements read it. */
    transferNote: z.string().regex(/^[A-Z0-9 ]{1,25}$/),
});

export const fundsSchema = z
    .array(fundSchema)
    .refine(
        (list) => new Set(list.map((f) => f.id)).size === list.length,
        "fund ids must be unique",
    )
    .refine(
        (list) =>
            new Set(list.map((f) => `${f.accountNumber}|${f.transferNote}`))
                .size === list.length,
        "two funds on one account need different transfer notes",
    );

export type Fund = z.infer<typeof fundSchema>;

/**
 * Empty until the church's real accounts are confirmed: /give then says details are coming.
 * Names and descriptions are already in messages (Give.funds.<id>), given 2026-12-07.
 */
export const funds: Fund[] = fundsSchema.parse([
    // TODO(content): each fund has its own account (decided 2026-12-07); bank, account
    // number and account holder of each still to come. Fill them in, then uncomment.
    // { id: "self-support", bankBin: "", bankName: "", accountNumber: "", accountHolder: "", transferNote: "QUY TU TRI" },
    // { id: "missions", bankBin: "", bankName: "", accountNumber: "", accountHolder: "", transferNote: "TRUYEN GIAO" },
    // { id: "staff", bankBin: "", bankName: "", accountNumber: "", accountHolder: "", transferNote: "NHAN SU" },
]);
