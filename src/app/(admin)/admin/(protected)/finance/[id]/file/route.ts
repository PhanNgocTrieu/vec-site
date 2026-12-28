import { z } from "zod";
import { checkPermission, deniedResponse } from "@/lib/auth/permissions";
import { FINANCE_REPORTS_BUCKET } from "@/lib/finance/report-files";
import { createClient } from "@/lib/supabase/server";

/**
 * Downloads a finance report (finance.view): a short signed link to the file, under its
 * original name. Read with the caller's session, so RLS and the Storage policies apply.
 */
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
    const check = await checkPermission("finance.view");
    if (!check.ok) return deniedResponse(check.status);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
        return new Response(null, { status: 404 });

    const supabase = await createClient();
    const { data: report } = await supabase
        .from("finance_reports")
        .select("file_path, file_name")
        .eq("id", id)
        .maybeSingle();
    if (!report) return new Response(null, { status: 404 });
    const { data } = await supabase.storage
        .from(FINANCE_REPORTS_BUCKET)
        .createSignedUrl(report.file_path, 60, { download: report.file_name });
    if (!data) return new Response(null, { status: 404 });
    return Response.redirect(data.signedUrl, 302);
}
