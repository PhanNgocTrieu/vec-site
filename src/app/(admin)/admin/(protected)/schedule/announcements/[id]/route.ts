import { z } from "zod";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { ANNOUNCEMENTS_BUCKET } from "@/lib/sermons/announcement-files";
import { createClient } from "@/lib/supabase/server";

/**
 * An announcement image (sermons.view), read with the caller's session, so RLS and the
 * Storage policies apply. Another image has another address (announcementSrc).
 */
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
    const check = await checkPermission("sermons.view");
    if (!check.ok) return deniedResponse(check.status);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
        return new Response(null, { status: 404 });

    const supabase = await createClient();
    const { data: row } = await supabase
        .from("schedule_announcements")
        .select("file_path")
        .eq("id", id)
        .maybeSingle();
    if (!row?.file_path) return new Response(null, { status: 404 });
    const { data } = await supabase.storage
        .from(ANNOUNCEMENTS_BUCKET)
        .download(row.file_path);
    if (!data) return new Response(null, { status: 404 });
    return new Response(data, {
        headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "private, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
