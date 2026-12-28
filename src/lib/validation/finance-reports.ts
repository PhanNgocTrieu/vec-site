import { z } from "zod";

// Finance report files (spec 3.2, decision 76), shared by the form and the server actions.
// Error messages are keys under `Finance.reports.errors`.

export const REPORT_TITLE_MAX = 200;
export const REPORT_NOTE_MAX = 1000;

export const financeReportSchema = z.object({
    /** "1" to "12", as the month menu gives it. */
    month: z.string().regex(/^([1-9]|1[0-2])$/, "invalid"),
    year: z.string().regex(/^2[01]\d\d$/, "invalid"),
    title: z
        .string()
        .trim()
        .min(1, "titleRequired")
        .max(REPORT_TITLE_MAX, "tooLong"),
    note: z.string().trim().max(REPORT_NOTE_MAX, "tooLong"),
});
export type FinanceReportInput = z.input<typeof financeReportSchema>;

export const financeReportColumns = (
    v: z.output<typeof financeReportSchema>,
) => ({
    month: `${v.year}-${v.month.padStart(2, "0")}-01`,
    title: v.title,
    note: v.note || null,
});
