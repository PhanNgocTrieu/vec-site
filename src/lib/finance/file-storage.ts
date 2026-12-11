import "server-only";
import type { createClient } from "@/lib/supabase/server";
import {
    checkFinanceFile,
    expenseRequestFilePath,
    FINANCE_FILE_MIME,
    FINANCE_FILES_BUCKET,
    transactionFilePath,
    type FinanceFileProblem,
    type FinanceFileType,
} from "./files";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** How long a link to a receipt works: long enough to open it, too short to pass around. */
export const FINANCE_FILE_URL_SECONDS = 60;

/**
 * Uploads a finance file with the user's own session, so the Storage policies apply.
 * Returns the stored path, or the reason the file was refused. Files are never replaced
 * (upsert off).
 */
async function uploadFinanceFile(
    supabase: Supabase,
    pathFor: (fileId: string, type: FinanceFileType) => string,
    file: Blob,
): Promise<{ path: string } | { problem: FinanceFileProblem | "denied" }> {
    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const checked = checkFinanceFile(file.size, head);
    if ("problem" in checked) return checked;

    const path = pathFor(crypto.randomUUID(), checked.type);
    const { error } = await supabase.storage
        .from(FINANCE_FILES_BUCKET)
        .upload(path, file, {
            contentType: FINANCE_FILE_MIME[checked.type],
            upsert: false,
        });
    if (error) {
        // Storage answers 403 when a policy refuses the upload.
        if ("statusCode" in error && String(error.statusCode) === "403") {
            return { problem: "denied" };
        }
        throw error;
    }
    return { path };
}

/** A receipt for a transaction (finance.record), to be saved on the transaction. */
export function uploadTransactionFile(
    supabase: Supabase,
    transactionId: string,
    file: Blob,
) {
    return uploadFinanceFile(
        supabase,
        (fileId, type) => transactionFilePath(transactionId, fileId, type),
        file,
    );
}

/** A quote for one's own pending expense request, to be linked with attach_expense_request_file(). */
export function uploadExpenseRequestFile(
    supabase: Supabase,
    requestId: string,
    file: Blob,
) {
    return uploadFinanceFile(
        supabase,
        (fileId, type) => expenseRequestFilePath(requestId, fileId, type),
        file,
    );
}

/**
 * A short-lived link to a finance file, made with the user's own session: Storage gives
 * one only when the user may read the file (finance.view). Null otherwise.
 */
export async function financeFileUrl(
    supabase: Supabase,
    path: string,
): Promise<string | null> {
    const { data, error } = await supabase.storage
        .from(FINANCE_FILES_BUCKET)
        .createSignedUrl(path, FINANCE_FILE_URL_SECONDS);
    if (error || !data) return null;
    return data.signedUrl;
}
