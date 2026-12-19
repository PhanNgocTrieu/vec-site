// Files of Documents (spec 3.2, decision 21) in the private "documents" bucket. Pure rules
// shared by the form (first check, clear message) and the server (the real check).

export const DOCUMENTS_BUCKET = "documents";
/** The bucket refuses anything larger. */
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

// PDF only (spec decision 33): other formats are not stored.
export const DOCUMENT_TYPES = {
    pdf: "application/pdf",
} as const;
export type DocumentType = keyof typeof DOCUMENT_TYPES;

/** For the file picker's accept attribute. */
export const DOCUMENT_ACCEPT = Object.keys(DOCUMENT_TYPES)
    .map((ext) => `.${ext}`)
    .join(",");

/** The type from a file name's extension, or null when it is not accepted. */
export function documentTypeOf(fileName: string): DocumentType | null {
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    return ext in DOCUMENT_TYPES ? (ext as DocumentType) : null;
}

/** Whether a file's first bytes match its extension: a PDF starts with "%PDF-". */
export function bytesMatch(type: DocumentType, head: Uint8Array): boolean {
    const starts = (bytes: number[]) =>
        head.length >= bytes.length && bytes.every((b, i) => head[i] === b);
    switch (type) {
        case "pdf":
            return starts([0x25, 0x50, 0x44, 0x46, 0x2d]);
    }
}

/** "<uuid>.<ext>": the only shape documents.file_path accepts. */
export const DOCUMENT_PATH =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/;
