import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import {
    CONTENT_BUCKET,
    CONTENT_FOLDERS,
    contentTypeOf,
    isContentPath,
    MIME,
    type ContentFolder,
} from "@/lib/content/files";
import { createClient } from "@/lib/supabase/server";

/**
 * Serves an image or book file of Operation content to admin users, read with the caller's
 * session (Storage policies apply). A file name is never reused, so the browser keeps it
 * privately for a long time. `?name=` downloads it under that name.
 */
export async function GET(
    request: Request,
    { params }: { params: Promise<{ folder: string; file: string }> },
): Promise<Response> {
    const check = await checkPermission("admin.access");
    if (!check.ok) return deniedResponse(check.status);
    const { folder, file } = await params;
    const path = `${folder}/${file}`;
    if (
        !CONTENT_FOLDERS.includes(folder as ContentFolder) ||
        !isContentPath(folder as ContentFolder, path)
    )
        return new Response(null, { status: 404 });

    const supabase = await createClient();
    const { data, error } = await supabase.storage
        .from(CONTENT_BUCKET)
        .download(path);
    if (error || !data) return new Response(null, { status: 404 });

    const name = new URL(request.url).searchParams.get("name");
    const headers: Record<string, string> = {
        "Content-Type": MIME[contentTypeOf(path)!],
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
    };
    if (name)
        headers["Content-Disposition"] =
            `attachment; filename*=UTF-8''${encodeURIComponent(name.slice(0, 255))}`;
    return new Response(data, { headers });
}
