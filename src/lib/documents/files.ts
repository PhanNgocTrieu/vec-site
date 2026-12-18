// Files of Documents (spec 3.2, decision 21) in the private "documents" bucket. Pure rules
// shared by the form (first check, clear message) and the server (the real check).

export const DOCUMENTS_BUCKET = "documents";
/** The bucket refuses anything larger. */
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

export const DOCUMENT_TYPES = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    jpg: "image/jpeg",
    png: "image/png",
} as const;
export type DocumentType = keyof typeof DOCUMENT_TYPES;

/** For the file picker's accept attribute. */
export const DOCUMENT_ACCEPT = Object.keys(DOCUMENT_TYPES)
    .map((ext) => `.${ext}`)
    .concat(".jpeg")
    .join(",");

/** The type from a file name's extension, or null when it is not accepted. */
export function documentTypeOf(fileName: string): DocumentType | null {
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    const type = ext === "jpeg" ? "jpg" : ext;
    return type in DOCUMENT_TYPES ? (type as DocumentType) : null;
}

/**
 * Whether a file's first bytes match its extension: PDF "%PDF-", PNG and JPEG signatures,
 * Office files as a ZIP (docx, xlsx, pptx) or an OLE compound file (doc, xls, ppt).
 */
export function bytesMatch(type: DocumentType, head: Uint8Array): boolean {
    const starts = (bytes: number[]) =>
        head.length >= bytes.length && bytes.every((b, i) => head[i] === b);
    switch (type) {
        case "pdf":
            return starts([0x25, 0x50, 0x44, 0x46, 0x2d]);
        case "png":
            return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        case "jpg":
            return starts([0xff, 0xd8, 0xff]);
        case "docx":
        case "xlsx":
        case "pptx":
            return starts([0x50, 0x4b, 0x03, 0x04]);
        case "doc":
        case "xls":
        case "ppt":
            return starts([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    }
}

/** "<uuid>.<ext>": the only shape documents.file_path accepts. */
export const DOCUMENT_PATH =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|doc|docx|xls|xlsx|ppt|pptx|jpg|png)$/;
