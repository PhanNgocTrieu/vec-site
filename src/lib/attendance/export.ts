// The Excel file of the yearly attendance totals (005 US5, plan section 4): sheet data
// for write-excel-file, from the same rows as the page. Pure, so it is unit tested; the
// route handler turns it into a file. Counts are numbers; a year without data shows "-".

import type { Cell, Row, SheetData } from "write-excel-file/node";
import type { SummaryRow, SundayTotals } from "./summary";

export type SummaryFileHeader = {
    church: string;
    title: string;
    exportedAt: string;
    exportedBy: string;
};

export type SummaryLabels = {
    name: string;
    groups: string;
    present: string;
    absent: string;
    none: string;
    services: string;
    headCount: string;
    newcomers: string;
};

export const SUMMARY_COLUMNS = [
    { width: 32 },
    { width: 36 },
    { width: 12 },
    { width: 12 },
];

const bold = (value: string): Cell => ({ value, fontWeight: "bold" });
const count = (n: number | null): Cell =>
    n === null ? { value: "-" } : { value: n, type: Number };

export function summarySheet(
    rows: SummaryRow[],
    header: SummaryFileHeader,
    l: SummaryLabels,
    totals?: SundayTotals,
): SheetData {
    const sheet: Row[] = [
        [{ value: header.church, fontWeight: "bold", fontSize: 14 }],
        [bold(header.title)],
        [header.exportedAt],
        [header.exportedBy],
        [],
    ];
    if (totals) {
        sheet.push([l.services, count(totals.services)]);
        sheet.push([l.headCount, count(totals.headCount)]);
        sheet.push([l.newcomers, count(totals.newcomers)]);
        sheet.push([]);
    }
    sheet.push([bold(l.name), bold(l.groups), bold(l.present), bold(l.absent)]);
    if (rows.length === 0) sheet.push([l.none]);
    for (const r of rows) {
        sheet.push([
            { value: r.name },
            { value: r.groups.join(", ") },
            count(r.present),
            count(r.absent),
        ]);
    }
    return sheet;
}
