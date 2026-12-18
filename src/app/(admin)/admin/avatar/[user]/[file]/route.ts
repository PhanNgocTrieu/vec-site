import { z } from "zod";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { AVATAR_BUCKET } from "@/lib/users/avatar";

const fileName = /^[0-9a-f-]{36}\.jpg$/;

/**
 * Serves a user's photo to admin users (spec 3.7). The file is read with the caller's
 * session, so the Storage policies decide too. A file name is never reused, so the
 * browser keeps it for a long time, privately.
 */
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ user: string; file: string }> },
): Promise<Response> {
    const check = await checkPermission("admin.access");
    if (!check.ok) return deniedResponse(check.status);

    const { user, file } = await params;
    if (!z.uuid().safeParse(user).success || !fileName.test(file))
        return new Response(null, { status: 404 });

    const supabase = await createClient();
    const { data, error } = await supabase.storage
        .from(AVATAR_BUCKET)
        .download(`${user}/${file}`);
    if (error || !data) return new Response(null, { status: 404 });

    return new Response(data, {
        headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "private, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
