// Excel files of finance reports (006 US9, plan D17): sheet data for write-excel-file,
// built from the same numbers as the page (finance_report()). Pure, so it is unit tested;
// the route handler turns it into a file. Amounts are whole numbers with a thousands
// format, never text (spike S3).

import type { Cell, Row, SheetData } from "write-excel-file/node";
import type { Report } from "./report";

/** The top of every file (spec US9): church, period, when and by whom it was exported. */
export type FileHeader = {
    church: string;
    title: string;
    exportedAt: string;
    exportedBy: string;
    amountsNote: string;
};

const bold = (value: string): Cell => ({ value, fontWeight: "bold" });
const money = (value: number, strong = false): Cell => ({
    value,
    type: Number,
    format: "#,##0",
    ...(strong ? { fontWeight: "bold" as const } : {}),
});
const day = (iso: string): Cell => ({
    value: new Date(`${iso}T00:00:00Z`),
    type: Date,
    format: "dd/mm/yyyy",
});

function headerRows(h: FileHeader): Row[] {
    return [
        [{ value: h.church, fontWeight: "bold", fontSize: 14 }],
        [bold(h.title)],
        [h.exportedAt],
        [h.exportedBy],
        [h.amountsNote],
    ];
}

export type ReportLabels = {
    funds: string;
    fund: string;
    opening: string;
    openingEntries: string;
    income: string;
    expense: string;
    transferIn: string;
    transferOut: string;
    closing: string;
    total: string;
    incomeByCategory: string;
    expenseByCategory: string;
    category: string;
    amount: string;
    noCategory: string;
    byMonth: string;
    month: string;
    voided: string;
    date: string;
    kind: string;
    description: string;
    reason: string;
    none: string;
    archived: (name: string) => string;
    monthName: (month: string) => string;
    kindName: (kind: string) => string;
};

/** The report of a month, quarter or year as one sheet, section after section. */
export function reportSheet(
    report: Report,
    header: FileHeader,
    l: ReportLabels,
): SheetData {
    const rows: Row[] = headerRows(header);
    const gap = () => rows.push([]);

    // Funds: the columns that carry no money in this period are left out, as on the page.
    gap();
    rows.push([bold(l.funds)]);
    const fundColumns: { label: string; key: keyof Report["total"] }[] = [
        { label: l.opening, key: "opening" },
        ...(report.hasOpeningEntries
            ? [{ label: l.openingEntries, key: "openingEntries" as const }]
            : []),
        { label: l.income, key: "income" },
        { label: l.expense, key: "expense" },
        ...(report.hasTransfers
            ? [
                  { label: l.transferIn, key: "transferIn" as const },
                  { label: l.transferOut, key: "transferOut" as const },
              ]
            : []),
        { label: l.closing, key: "closing" },
    ];
    rows.push([bold(l.fund), ...fundColumns.map((c) => bold(c.label))]);
    for (const f of report.funds) {
        rows.push([
            f.archived ? l.archived(f.name) : f.name,
            ...fundColumns.map((c) => money(f[c.key])),
        ]);
    }
    rows.push([
        bold(l.total),
        ...fundColumns.map((c) => money(report.total[c.key], true)),
    ]);

    for (const [title, lines] of [
        [l.incomeByCategory, report.income],
        [l.expenseByCategory, report.expense],
    ] as const) {
        gap();
        rows.push([bold(title)]);
        rows.push([bold(l.category), bold(l.amount)]);
        if (lines.length === 0) rows.push([l.none]);
        for (const c of lines)
            rows.push([c.name ?? l.noCategory, money(c.total)]);
        if (lines.length > 0) {
            rows.push([
                bold(l.total),
                money(
                    lines.reduce((s, c) => s + c.total, 0),
                    true,
                ),
            ]);
        }
    }

    if (report.months.length > 1) {
        gap();
        rows.push([bold(l.byMonth)]);
        rows.push([bold(l.month), bold(l.income), bold(l.expense)]);
        for (const m of report.months) {
            rows.push([
                l.monthName(m.month),
                money(m.income),
                money(m.expense),
            ]);
        }
        rows.push([
            bold(l.total),
            money(report.total.income, true),
            money(report.total.expense, true),
        ]);
    }

    gap();
    rows.push([bold(l.voided)]);
    if (report.voided.length === 0) rows.push([l.none]);
    else {
        rows.push([
            bold(l.date),
            bold(l.fund),
            bold(l.kind),
            bold(l.amount),
            bold(l.description),
            bold(l.reason),
        ]);
        for (const v of report.voided) {
            rows.push([
                day(v.occurred_on),
                v.fundName,
                l.kindName(v.kind),
                money(v.amount),
                v.description ?? "",
                v.void_reason ?? "",
            ]);
        }
    }
    return rows;
}

export type ExpenseLine = {
    date: string;
    fund: string;
    category: string | null;
    account: string;
    description: string;
    amount: number;
};

export type ExpenseLabels = {
    date: string;
    fund: string;
    category: string;
    account: string;
    description: string;
    amount: string;
    total: string;
    noCategory: string;
    none: string;
};

/** Every expense of a quarter, one per row, with the total (spec US9: to send the church). */
export function expensesSheet(
    lines: ExpenseLine[],
    header: FileHeader,
    l: ExpenseLabels,
): SheetData {
    const rows: Row[] = headerRows(header);
    rows.push([]);
    rows.push([
        bold(l.date),
        bold(l.fund),
        bold(l.category),
        bold(l.account),
        bold(l.description),
        bold(l.amount),
    ]);
    if (lines.length === 0) rows.push([l.none]);
    for (const e of lines) {
        rows.push([
            day(e.date),
            e.fund,
            e.category ?? l.noCategory,
            e.account,
            e.description,
            money(e.amount),
        ]);
    }
    rows.push([
        bold(l.total),
        null,
        null,
        null,
        null,
        money(
            lines.reduce((s, e) => s + e.amount, 0),
            true,
        ),
    ]);
    return rows;
}

/** Column widths (characters) for each file. */
export const REPORT_COLUMNS = [{ width: 32 }, ...Array(6).fill({ width: 18 })];
export const EXPENSE_COLUMNS = [
    { width: 12 },
    { width: 22 },
    { width: 22 },
    { width: 22 },
    { width: 44 },
    { width: 16 },
];
