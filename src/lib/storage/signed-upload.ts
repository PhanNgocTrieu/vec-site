import "server-only";
import type { createClient } from "@/lib/supabase/server";

// Files the browser uploads straight to Storage (documents, content images and books,
// finance receipts and quotes):
// server actions and Vercel functions cap request bodies far below what these files
// weigh. The server makes a signed upload link (only if the caller's Storage policy lets
// them add files there), the browser uploads, then the server checks the file's first
// bytes before saving anything that points to it, and deletes a refused file.

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** A signed link to upload one new file at `path`, or null when refused. */
export async function signedUpload(
    supabase: Supabase,
    bucket: string,
    path: string,
): Promise<{ path: string; token: string } | null> {
    const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUploadUrl(path);
    if (error) {
        console.error(`Prepare upload to ${bucket} failed`);
        return null;
    }
    return { path, token: data.token };
}

/** The first 16 bytes and the full size of an uploaded file, or null when it is not there. */
export async function readUploadedHead(
    supabase: Supabase,
    bucket: string,
    path: string,
): Promise<{ head: Uint8Array; size: number } | null> {
    const { data } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, 60);
    if (!data) return null;
    const response = await fetch(data.signedUrl, {
        headers: { Range: "bytes=0-15" },
        cache: "no-store",
    });
    if (!response.ok) return null;
    const head = new Uint8Array(await response.arrayBuffer()).slice(0, 16);
    const range = response.headers.get("content-range");
    const size = range
        ? Number(range.split("/")[1])
        : Number(response.headers.get("content-length"));
    return Number.isFinite(size) && size > 0 ? { head, size } : null;
}

/** Deletes files; a leftover is harmless (nothing points to it), so this is best effort. */
export async function removeUploaded(
    supabase: Supabase,
    bucket: string,
    paths: string[],
): Promise<void> {
    if (paths.length === 0) return;
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) console.error(`Remove files from ${bucket} failed`);
}
