import { z } from "zod";
import { parseVnd } from "@/lib/finance/money";

/**
 * Finance forms, shared by the browser and the server actions (006). Error messages are
 * keys under `Finance.errors` in messages/*.json.
 */

/** An amount typed as text ("1.500.000", "1500000"): whole, positive VND within the cap. */
export const vndAmount = z
    .string()
    .trim()
    .min(1, "amountRequired")
    .refine((v) => parseVnd(v) !== null, "amountInvalid")
    .transform((v) => parseVnd(v)!);

export const FUND_NAME_MAX = 80;
export const FUND_DESCRIPTION_MAX = 500;
export const ACCOUNT_NAME_MAX = 80;
export const SERVICE_NAME_MAX = 120;
export const NOTE_MAX = 500;

const name = (max: number) => z.string().trim().max(max, "tooLong");

/** A fund: at least one name; descriptions optional (finance_core: funds). */
export const fundSchema = z
    .object({
        nameEn: name(FUND_NAME_MAX),
        nameVi: name(FUND_NAME_MAX),
        descriptionEn: name(FUND_DESCRIPTION_MAX),
        descriptionVi: name(FUND_DESCRIPTION_MAX),
        receivesOfferings: z.boolean(),
    })
    .refine((v) => v.nameEn !== "" || v.nameVi !== "", {
        message: "nameRequired",
        path: ["nameEn"],
    });
export type FundInput = z.input<typeof fundSchema>;

/** A money account: cash, or a bank with its name and the last four digits only (D11). */
export const moneyAccountSchema = z
    .object({
        kind: z.enum(["cash", "bank"]),
        name: z
            .string()
            .trim()
            .min(1, "nameRequired")
            .max(ACCOUNT_NAME_MAX, "tooLong"),
        bankName: name(ACCOUNT_NAME_MAX),
        accountLast4: z.string().trim(),
    })
    .superRefine((v, ctx) => {
        if (v.kind !== "bank") return;
        if (v.bankName === "") {
            ctx.addIssue({
                code: "custom",
                message: "bankNameRequired",
                path: ["bankName"],
            });
        }
        if (!/^\d{4}$/.test(v.accountLast4)) {
            ctx.addIssue({
                code: "custom",
                message: "last4Invalid",
                path: ["accountLast4"],
            });
        }
    });
export type MoneyAccountInput = z.input<typeof moneyAccountSchema>;

/** An income or expense category: at least one name. */
export const categorySchema = z
    .object({
        direction: z.enum(["income", "expense"]),
        nameEn: name(FUND_NAME_MAX),
        nameVi: name(FUND_NAME_MAX),
    })
    .refine((v) => v.nameEn !== "" || v.nameVi !== "", {
        message: "nameRequired",
        path: ["nameEn"],
    });
export type CategoryInput = z.input<typeof categorySchema>;

/** A date typed in a date field ("YYYY-MM-DD"). */
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "dateRequired");

/** An opening balance: the amount a fund holds in one money account on a day (D2). */
export const openingBalanceSchema = z.object({
    fundId: z.uuid("fundRequired"),
    accountId: z.uuid("accountRequired"),
    occurredOn: isoDate,
    amount: vndAmount,
});
export type OpeningBalanceInput = z.input<typeof openingBalanceSchema>;

/** An offering count: the service and one total per fund (006 US2). */
export const offeringCountSchema = z.object({
    serviceDate: isoDate,
    serviceName: z
        .string()
        .trim()
        .min(1, "serviceNameRequired")
        .max(SERVICE_NAME_MAX, "tooLong"),
    note: name(NOTE_MAX),
    lines: z
        .array(
            z.object({
                fundId: z.uuid("fundRequired"),
                amount: vndAmount,
                /** The fund this line was saved with, when correcting a saved count. */
                fromFundId: z.string().optional(),
            }),
        )
        .min(1, "amountRequired")
        .refine(
            (lines) =>
                new Set(lines.map((l) => l.fundId)).size === lines.length,
            "fundTwice",
        ),
});
export type OfferingCountInput = z.input<typeof offeringCountSchema>;

/** "Does not match": what the second counter found (006 US2). */
export const mismatchSchema = z.object({
    note: z
        .string()
        .trim()
        .min(1, "mismatchNoteRequired")
        .max(NOTE_MAX, "tooLong"),
});

const optionalUuid = z.union([z.uuid(), z.literal("")]);

/** A reason (voiding, reopening a month, rejecting a request): required. */
export const reasonSchema = z.object({
    reason: z.string().trim().min(1, "reasonRequired").max(NOTE_MAX, "tooLong"),
});

/**
 * An income or expense in the ledger (006 US4, US5). A donor only on income; the category
 * must go the same way (the database checks it too).
 */
export const transactionSchema = z
    .object({
        kind: z.enum(["income", "expense"]),
        occurredOn: isoDate,
        fundId: z.uuid("fundRequired"),
        accountId: z.uuid("accountRequired"),
        amount: vndAmount,
        categoryId: optionalUuid,
        description: name(NOTE_MAX),
        donorPersonId: optionalUuid,
    })
    .refine((v) => v.kind === "income" || v.donorPersonId === "", {
        message: "donorIncomeOnly",
        path: ["donorPersonId"],
    });
export type TransactionInput = z.input<typeof transactionSchema>;

/** A move between two funds, two money accounts, or both (006 US4, plan D2). */
export const transferSchema = z
    .object({
        occurredOn: isoDate,
        fromFundId: z.uuid("fundRequired"),
        fromAccountId: z.uuid("accountRequired"),
        toFundId: z.uuid("fundRequired"),
        toAccountId: z.uuid("accountRequired"),
        amount: vndAmount,
        description: name(NOTE_MAX),
    })
    .refine(
        (v) => v.fromFundId !== v.toFundId || v.fromAccountId !== v.toAccountId,
        { message: "transferSame", path: ["toFundId"] },
    );
export type TransferInput = z.input<typeof transferSchema>;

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

/** Paying an approved request: the real amount, from which fund and money account. */
export const payRequestSchema = z.object({
    fundId: z.uuid("fundRequired"),
    accountId: z.uuid("accountRequired"),
    amount: vndAmount,
    occurredOn: isoDate,
    categoryId: optionalUuid,
    note: name(NOTE_MAX),
});
export type PayRequestInput = z.input<typeof payRequestSchema>;

// Matches the check on public.finance_report_comments (migration finance_reports).
export const REPORT_COMMENT_MAX = 2000;

/** A comment on a monthly report (US10): the text only; the month comes from the page. */
export const reportCommentSchema = z.object({
    body: z
        .string()
        .trim()
        .min(1, "commentRequired")
        .max(REPORT_COMMENT_MAX, "commentTooLong"),
});
export type ReportCommentInput = z.input<typeof reportCommentSchema>;
