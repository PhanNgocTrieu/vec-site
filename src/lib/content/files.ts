// Images and book files of Operation content (spec 3.3, decision 22) in the private
// "content" bucket. Pure rules shared by the forms and the server.

export const CONTENT_BUCKET = "content";

export const CONTENT_FOLDERS = ["posts", "ministries", "books"] as const;
export type ContentFolder = (typeof CONTENT_FOLDERS)[number];

export const IMAGE_TYPES = {
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
} as const;
export type ImageType = keyof typeof IMAGE_TYPES;

/** Posters are often large photos; books are PDFs. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_BOOK_BYTES = 20 * 1024 * 1024;

/** What each folder takes. */
export const FOLDER_TYPES: Record<ContentFolder, readonly string[]> = {
    posts: ["jpg", "png", "webp"],
    ministries: ["jpg", "png", "webp"],
    books: ["pdf"],
};
export const FOLDER_ACCEPT: Record<ContentFolder, string> = {
    posts: ".jpg,.jpeg,.png,.webp",
    ministries: ".jpg,.jpeg,.png,.webp",
    books: ".pdf",
};
export const MIME: Record<string, string> = {
    ...IMAGE_TYPES,
    pdf: "application/pdf",
};

/** The type from a file name's extension (jpeg = jpg), or null. */
export function contentTypeOf(fileName: string): string | null {
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    const type = ext === "jpeg" ? "jpg" : ext;
    return type in MIME ? type : null;
}

/** Whether the first bytes match the type (JPEG, PNG, WebP "RIFF....WEBP", PDF). */
export function contentBytesMatch(type: string, head: Uint8Array): boolean {
    const at = (offset: number, bytes: number[]) =>
        head.length >= offset + bytes.length &&
        bytes.every((b, i) => head[offset + i] === b);
    switch (type) {
        case "jpg":
            return at(0, [0xff, 0xd8, 0xff]);
        case "png":
            return at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        case "webp":
            return (
                at(0, [0x52, 0x49, 0x46, 0x46]) &&
                at(8, [0x57, 0x45, 0x42, 0x50])
            );
        case "pdf":
            return at(0, [0x25, 0x50, 0x44, 0x46, 0x2d]);
        default:
            return false;
    }
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/** "<folder>/<uuid>.<ext>", the shape the content tables accept. */
export function isContentPath(folder: ContentFolder, path: string): boolean {
    return new RegExp(
        `^${folder}/${UUID}\\.(${FOLDER_TYPES[folder].join("|")})$`,
    ).test(path);
}

/** Where the admin pages load a content file from (admin users only). */
export function contentFileSrc(path: string | null | undefined) {
    return path ? `/admin/content-file/${path}` : undefined;
}
