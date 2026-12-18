"use server";

import { requirePermission } from "@/lib/auth/permissions";
import { signedUpload } from "@/lib/storage/signed-upload";
import { createClient } from "@/lib/supabase/server";
import {
    CONTENT_BUCKET,
    CONTENT_FOLDERS,
    contentTypeOf,
    FOLDER_TYPES,
    MAX_BOOK_BYTES,
    MAX_IMAGE_BYTES,
    type ContentFolder,
} from "./files";

export type ContentUploadError = "wrongType" | "tooLarge" | "failed";

/**
 * A signed link to upload an image (posts, ministries) or a book PDF (content.manage).
 * The save action checks the file before pointing to it (checkContentUpload).
 */
export async function prepareContentUpload(
    folder: ContentFolder,
    fileName: string,
    size: number,
): Promise<
    | { ok: true; path: string; token: string }
    | { ok: false; error: ContentUploadError }
> {
    await requirePermission("content.manage");
    if (!CONTENT_FOLDERS.includes(folder))
        return { ok: false, error: "failed" };
    const type = contentTypeOf(String(fileName));
    if (!type || !FOLDER_TYPES[folder].includes(type))
        return { ok: false, error: "wrongType" };
    const max = folder === "books" ? MAX_BOOK_BYTES : MAX_IMAGE_BYTES;
    if (!Number.isFinite(size) || size <= 0 || size > max)
        return { ok: false, error: "tooLarge" };
    const supabase = await createClient();
    const link = await signedUpload(
        supabase,
        CONTENT_BUCKET,
        `${folder}/${crypto.randomUUID()}.${type}`,
    );
    return link ? { ok: true, ...link } : { ok: false, error: "failed" };
}
