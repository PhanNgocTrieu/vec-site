import { z } from "zod";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { DOCUMENTS_BUCKET } from "@/lib/documents/files";
import { createClient } from "@/lib/supabase/server";

/**
 * Downloads a document (documents.view): a short signed link to the file, under its
 * original name. Read with the caller's session, so RLS and the Storage policies apply.
 */
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
    const check = await checkPermission("documents.view");
    if (!check.ok) return deniedResponse(check.status);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
        return new Response(null, { status: 404 });

    const supabase = await createClient();
    const { data: doc } = await supabase
        .from("documents")
        .select("file_path, file_name")
        .eq("id", id)
        .maybeSingle();
    if (!doc) return new Response(null, { status: 404 });
    const { data } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .createSignedUrl(doc.file_path, 60, { download: doc.file_name });
    if (!data) return new Response(null, { status: 404 });
    return Response.redirect(data.signedUrl, 302);
}
