import { z } from "zod";
import { parseVnd } from "@/lib/finance/money";

/**
 * Expense request forms, shared by the browser and the server actions. Error messages are
 * keys under `Finance.errors` in messages/*.json.
 */

/** An amount typed as text ("1.500.000", "1500000"): whole, positive VND within the cap. */
export const vndAmount = z
    .string()
    .trim()
    .min(1, "amountRequired")
    .refine((v) => parseVnd(v) !== null, "amountInvalid")
    .transform((v) => parseVnd(v)!);

export const NOTE_MAX = 500;

/** A date typed in a date field ("YYYY-MM-DD"). */
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "dateRequired");

const optionalUuid = z.union([z.uuid(), z.literal("")]);

/** A reason for rejecting a request: required. */
export const reasonSchema = z.object({
    reason: z.string().trim().min(1, "reasonRequired").max(NOTE_MAX, "tooLong"),
});

/** An expense request (006 US7): what for, about how much, for which group. */
export const expenseRequestSchema = z.object({
    purpose: z
        .string()
        .trim()
        .min(1, "purposeRequired")
        .max(NOTE_MAX, "tooLong"),
    amountEstimate: vndAmount,
    groupId: optionalUuid,
});
export type ExpenseRequestInput = z.input<typeof expenseRequestSchema>;

/** Marking an approved request as paid: the real amount and the day. */
export const payRequestSchema = z.object({
    amount: vndAmount,
    paidOn: isoDate,
});
export type PayRequestInput = z.input<typeof payRequestSchema>;
