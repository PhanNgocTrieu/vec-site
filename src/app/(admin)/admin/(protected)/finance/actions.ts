"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import {
    FINANCE_REPORTS_BUCKET,
    MAX_REPORT_BYTES,
    REPORT_FILE_PATH,
    reportBytesMatch,
    reportFileTypeOf,
} from "@/lib/finance/report-files";
import {
    readUploadedHead,
    removeUploaded,
    signedUpload,
} from "@/lib/storage/signed-upload";
import { createClient } from "@/lib/supabase/server";
import {
    financeReportColumns,
    financeReportSchema,
    type FinanceReportInput,
} from "@/lib/validation/finance-reports";

export type ReportActionError =
    | "invalid"
    | "wrongType"
    | "tooLarge"
    | "uploadMissing"
    | "notFound"
    | "failed";
type ReportActionResult =
    { ok: true } | { ok: false; error: ReportActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): { ok: false; error: ReportActionError } {
    if (["23514", "22007", "22008", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/**
 * Step 1 of an upload (finance.manage): a new file name and a signed link the browser
 * uploads to directly (see signed-upload.ts). Nothing is listed until createReport()
 * checks the file.
 */
export async function prepareReportUpload(
    fileName: string,
    size: number,
): Promise<
    | { ok: true; path: string; token: string }
    | { ok: false; error: ReportActionError }
> {
    await requirePermission("finance.manage");
    const type = reportFileTypeOf(String(fileName));
    if (!type) return { ok: false, error: "wrongType" };
    if (!Number.isFinite(size) || size <= 0)
        return { ok: false, error: "invalid" };
    if (size > MAX_REPORT_BYTES) return { ok: false, error: "tooLarge" };

    const supabase = await createClient();
    const link = await signedUpload(
        supabase,
        FINANCE_REPORTS_BUCKET,
        `${crypto.randomUUID()}.${type}`,
    );
    return link ? { ok: true, ...link } : { ok: false, error: "failed" };
}

/**
 * Step 2 (finance.manage): checks the uploaded file (its first bytes must match its
 * extension) and lists it under its month. A refused file is deleted again.
 */
export async function createReport(
    input: FinanceReportInput,
    upload: { path: string; fileName: string },
): Promise<ReportActionResult> {
    await requirePermission("finance.manage");
    const path = String(upload.path);
    const fileName = String(upload.fileName).trim().slice(0, 255);
    const type = reportFileTypeOf(path);
    if (!REPORT_FILE_PATH.test(path) || !type || !fileName)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const refuse = async (error: ReportActionError) => {
        await removeUploaded(supabase, FINANCE_REPORTS_BUCKET, [path]);
        return { ok: false, error } as const;
    };
    const parsed = financeReportSchema.safeParse(input);
    if (!parsed.success) return refuse("invalid");
    const file = await readUploadedHead(supabase, FINANCE_REPORTS_BUCKET, path);
    if (!file) return { ok: false, error: "uploadMissing" };
    if (!reportBytesMatch(type, file.head)) return refuse("wrongType");

    const { error } = await supabase.from("finance_reports").insert({
        ...financeReportColumns(parsed.data),
        file_path: path,
        file_name: fileName,
        file_size: file.size,
    });
    if (error) return refuse(failure(error.code, "Add finance report").error);
    return { ok: true };
}

/** Changes a report's month, title and note (finance.manage); the file stays. */
export async function updateReport(
    id: string,
    input: FinanceReportInput,
): Promise<ReportActionResult> {
    await requirePermission("finance.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = financeReportSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("finance_reports")
        .update(financeReportColumns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update finance report");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Deletes a report and its file (finance.manage); the audit log keeps who and what. */
export async function deleteReport(id: string): Promise<ReportActionResult> {
    await requirePermission("finance.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("finance_reports")
        .delete()
        .eq("id", id)
        .select("file_path");
    if (error) return failure(error.code, "Delete finance report");
    if (!data.length) return { ok: false, error: "notFound" };
    await removeUploaded(supabase, FINANCE_REPORTS_BUCKET, [data[0].file_path]);
    return { ok: true };
}
