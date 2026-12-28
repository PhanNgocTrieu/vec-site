// Finance report files (spec 3.2, decision 76) in the private "finance-reports" bucket. Pure
// rules shared by the form (first check, clear message) and the server (the real check).

export const FINANCE_REPORTS_BUCKET = "finance-reports";
/** The bucket refuses anything larger. */
export const MAX_REPORT_BYTES = 20 * 1024 * 1024;

export const REPORT_FILE_TYPES = {
    pdf: "application/pdf",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;
export type ReportFileType = keyof typeof REPORT_FILE_TYPES;

/** For the file picker's accept attribute. */
export const REPORT_FILE_ACCEPT = Object.keys(REPORT_FILE_TYPES)
    .map((ext) => `.${ext}`)
    .join(",");

/** The type from a file name's extension, or null when it is not accepted. */
export function reportFileTypeOf(fileName: string): ReportFileType | null {
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    return Object.hasOwn(REPORT_FILE_TYPES, ext)
        ? (ext as ReportFileType)
        : null;
}

/**
 * Whether a file's first bytes match its extension: a PDF starts with "%PDF-", an .xlsx is
 * a ZIP file, an .xls an OLE file.
 */
export function reportBytesMatch(
    type: ReportFileType,
    head: Uint8Array,
): boolean {
    const starts = (bytes: number[]) =>
        head.length >= bytes.length && bytes.every((b, i) => head[i] === b);
    switch (type) {
        case "pdf":
            return starts([0x25, 0x50, 0x44, 0x46, 0x2d]);
        case "xlsx":
            return starts([0x50, 0x4b, 0x03, 0x04]);
        case "xls":
            return starts([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    }
}

/** "<uuid>.<ext>": the only shape finance_reports.file_path accepts. */
export const REPORT_FILE_PATH =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|xls|xlsx)$/;
