import { createClient } from "@/lib/supabase/browser";

/** Browser side of a signed upload (see signed-upload.ts). False when it failed. */
export async function uploadToSignedLink(
    bucket: string,
    link: { path: string; token: string },
    file: Blob,
    contentType: string,
): Promise<boolean> {
    const { error } = await createClient()
        .storage.from(bucket)
        .uploadToSignedUrl(link.path, link.token, file, { contentType });
    return !error;
}
