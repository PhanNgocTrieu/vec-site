// Reads the first sheet of an .xlsx file into rows keyed by column title (004 plan D12, T001).
// Runs in the browser on the import page: the file never leaves the user's machine. It only
// reads; checking each row against the person schema is the import page's job (T017).
import { readSheet } from "read-excel-file/universal";

/** A cell after reading: text (trimmed, NFC), a date as YYYY-MM-DD, or null when empty. */
export type SheetCell = string | null;

export type SheetRow = {
    /** The row's number in Excel (1 = the title row), for error messages. */
    rowNumber: number;
    cells: Record<string, SheetCell>;
};

export type ReadSheetResult =
    | { ok: true; headers: string[]; rows: SheetRow[] }
    | { ok: false; error: "not_xlsx" | "empty" | "no_headers" };

/** Same text whether it was typed on a phone (decomposed) or a computer (composed). */
const clean = (value: string) => value.normalize("NFC").trim();

function isoDate(date: Date): string {
    // Date cells come back as midnight UTC of the day shown in Excel.
    return date.toISOString().slice(0, 10);
}

function cellText(value: unknown): SheetCell {
    if (value === null || value === undefined) return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : isoDate(value);
    }
    const text = clean(String(value));
    return text === "" ? null : text;
}

export async function readPeopleSheet(
    input: Blob | ArrayBuffer | Uint8Array,
): Promise<ReadSheetResult> {
    let data: unknown[][];
    try {
        data = await readSheet(input, {
            // Keep numbers as written: a phone number stored as a number stays digits.
            parseNumber: (s: string) => s,
            // Small files (at most 2,000 rows): no worker, so no extra script to allow.
            worker: false,
        });
    } catch {
        return { ok: false, error: "not_xlsx" };
    }

    const rows = data.map((row) => row.map(cellText));
    const titleIndex = rows.findIndex((row) => row.some((c) => c !== null));
    if (titleIndex === -1) return { ok: false, error: "empty" };

    const headers = rows[titleIndex].map((c) => c ?? "");
    if (headers.every((h) => h === ""))
        return { ok: false, error: "no_headers" };

    const result: SheetRow[] = [];
    for (let i = titleIndex + 1; i < rows.length; i++) {
        const row = rows[i];
        if (row.every((c) => c === null)) continue;
        const cells: Record<string, SheetCell> = {};
        headers.forEach((header, col) => {
            if (header) cells[header] = row[col] ?? null;
        });
        result.push({ rowNumber: i + 1, cells });
    }
    return { ok: true, headers: headers.filter(Boolean), rows: result };
}

/**
 * A phone number from a cell. Excel drops the leading 0 of a number typed as a number
 * (0900 000 104 becomes 900000104): a 9-digit number not starting with 0 gets it back.
 * Anything else is returned as written; validation happens later.
 */
export function phoneFromCell(cell: SheetCell): SheetCell {
    if (cell === null) return null;
    return /^[1-9]\d{8}$/.test(cell) ? `0${cell}` : cell;
}

/**
 * A date from a cell: a date cell (already YYYY-MM-DD), or text written as DD/MM/YYYY,
 * D/M/YYYY or YYYY-MM-DD (Vietnamese order). Returns null for an empty cell and
 * "invalid" when the text is not a real date (for example 31/02/1990).
 */
export function dateFromCell(cell: SheetCell): string | null | "invalid" {
    if (cell === null) return null;
    let y: number, m: number, d: number;
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(cell);
    const vn = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(cell);
    if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]];
    else if (vn) [d, m, y] = [+vn[1], +vn[2], +vn[3]];
    else return "invalid";
    const date = new Date(Date.UTC(y, m - 1, d));
    if (
        date.getUTCFullYear() !== y ||
        date.getUTCMonth() !== m - 1 ||
        date.getUTCDate() !== d
    ) {
        return "invalid";
    }
    return isoDate(date);
}
