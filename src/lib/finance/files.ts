// Receipts and quotes in the private finance-files bucket (006 plan D15). Pure rules shared
// by the upload helpers and their tests; the Storage calls are in file-storage.ts.

export const FINANCE_FILES_BUCKET = "finance-files";

/** The bucket refuses anything larger (migration finance_files). */
export const MAX_FINANCE_FILE_BYTES = 10 * 1024 * 1024;

export type FinanceFileType = "pdf" | "jpg" | "png";

export const FINANCE_FILE_MIME: Record<FinanceFileType, string> = {
    pdf: "application/pdf",
    jpg: "image/jpeg",
    png: "image/png",
};

/** The type the browser reports for a chosen file; the server checks the real bytes later. */
export function financeTypeOfMime(mime: string): FinanceFileType | null {
    const entry = Object.entries(FINANCE_FILE_MIME).find(([, m]) => m === mime);
    return entry ? (entry[0] as FinanceFileType) : null;
}

/** For the file picker's accept attribute. */
export const FINANCE_FILE_ACCEPT = Object.values(FINANCE_FILE_MIME).join(",");

export type FinanceFileProblem = "empty" | "tooLarge" | "wrongType";

/**
 * The type of a file from its first bytes, never from its name or the type the browser
 * reports: PDF starts with "%PDF-", PNG with its 8-byte signature, JPEG with FF D8 FF.
 */
export function sniffFinanceFileType(head: Uint8Array): FinanceFileType | null {
    const starts = (bytes: number[]) =>
        head.length >= bytes.length && bytes.every((b, i) => head[i] === b);
    if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
    if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
    if (starts([0xff, 0xd8, 0xff])) return "jpg";
    return null;
}

/** The checks the bucket also makes, done first so the user gets a clear message. */
export function checkFinanceFile(
    size: number,
    head: Uint8Array,
): { type: FinanceFileType } | { problem: FinanceFileProblem } {
    if (size === 0) return { problem: "empty" };
    if (size > MAX_FINANCE_FILE_BYTES) return { problem: "tooLarge" };
    const type = sniffFinanceFileType(head);
    return type ? { type } : { problem: "wrongType" };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** transactions/<transaction id>/<new uuid>.<ext>: the path the ledger column accepts. */
export function transactionFilePath(
    transactionId: string,
    fileId: string,
    type: FinanceFileType,
): string {
    if (!UUID.test(transactionId) || !UUID.test(fileId)) {
        throw new Error("Finance file paths are built from ids only");
    }
    return `transactions/${transactionId}/${fileId}.${type}`;
}

/** expense-requests/<request id>/<new uuid>.<ext>: the path a request's quote takes. */
export function expenseRequestFilePath(
    requestId: string,
    fileId: string,
    type: FinanceFileType,
): string {
    if (!UUID.test(requestId) || !UUID.test(fileId)) {
        throw new Error("Finance file paths are built from ids only");
    }
    return `expense-requests/${requestId}/${fileId}.${type}`;
}

const FILE_NAME =
    "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(pdf|jpg|png)";

/** The type of a finance file path for this folder (`transactions/<id>` ...), or null. */
export function financeFileTypeIn(
    folder: string,
    path: string,
): FinanceFileType | null {
    const match = new RegExp(`^${folder}/${FILE_NAME}$`).exec(path);
    return match ? (match[1] as FinanceFileType) : null;
}
