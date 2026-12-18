import "server-only";
import { readUploadedHead, removeUploaded } from "@/lib/storage/signed-upload";
import type { createClient } from "@/lib/supabase/server";
import {
    CONTENT_BUCKET,
    contentBytesMatch,
    contentTypeOf,
    isContentPath,
    type ContentFolder,
} from "./files";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Whether a newly uploaded content file may be saved: the right folder and shape, there,
 * and its first bytes match its type. A file that fails is deleted.
 */
export async function checkContentUpload(
    supabase: Supabase,
    folder: ContentFolder,
    path: string,
): Promise<boolean> {
    if (!isContentPath(folder, path)) return false;
    const file = await readUploadedHead(supabase, CONTENT_BUCKET, path);
    if (!file) return false;
    if (contentBytesMatch(contentTypeOf(path) ?? "", file.head)) return true;
    await removeUploaded(supabase, CONTENT_BUCKET, [path]);
    return false;
}

/**
 * After a save: deletes the file a row no longer points to (replaced or removed).
 */
export async function dropReplacedFile(
    supabase: Supabase,
    before: string | null,
    after: string | null,
): Promise<void> {
    if (before && before !== after)
        await removeUploaded(supabase, CONTENT_BUCKET, [before]);
}
