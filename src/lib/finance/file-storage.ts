import "server-only";
import type { createClient } from "@/lib/supabase/server";
import {
    readUploadedHead,
    removeUploaded,
    signedUpload,
} from "@/lib/storage/signed-upload";
import {
    checkFinanceFile,
    expenseRequestFilePath,
    financeFileTypeIn,
    financeTypeOfMime,
    FINANCE_FILES_BUCKET,
    MAX_FINANCE_FILE_BYTES,
    transactionFilePath,
    type FinanceFileProblem,
    type FinanceFileType,
} from "./files";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** How long a link to a receipt works: long enough to open it, too short to pass around. */
export const FINANCE_FILE_URL_SECONDS = 60;

export type FinanceUploadProblem = FinanceFileProblem | "denied" | "missing";

/**
 * Finance files go from the browser straight to Storage (server actions and Vercel
 * functions cap request bodies far below 10 MB): 1. a signed upload link for a new path,
 * made with the user's own session, so the Storage policies decide (refused: "denied");
 * 2. the browser uploads; 3. checkUploadedFinanceFile() reads the first bytes before
 * anything points to the file. Files are never replaced: each upload gets a new path.
 */
async function prepareFinanceUpload(
    supabase: Supabase,
    pathFor: (fileId: string, type: FinanceFileType) => string,
    size: number,
    mime: string,
): Promise<
    { path: string; token: string } | { problem: FinanceUploadProblem }
> {
    if (!Number.isFinite(size) || size <= 0) return { problem: "empty" };
    if (size > MAX_FINANCE_FILE_BYTES) return { problem: "tooLarge" };
    const type = financeTypeOfMime(String(mime));
    if (!type) return { problem: "wrongType" };
    const link = await signedUpload(
        supabase,
        FINANCE_FILES_BUCKET,
        pathFor(crypto.randomUUID(), type),
    );
    return link ?? { problem: "denied" };
}

/** Step 1 for a receipt of a transaction (finance.record). */
export function prepareTransactionUpload(
    supabase: Supabase,
    transactionId: string,
    size: number,
    mime: string,
) {
    return prepareFinanceUpload(
        supabase,
        (fileId, type) => transactionFilePath(transactionId, fileId, type),
        size,
        mime,
    );
}

/** Step 1 for a quote of one's own pending expense request. */
export function prepareExpenseRequestUpload(
    supabase: Supabase,
    requestId: string,
    size: number,
    mime: string,
) {
    return prepareFinanceUpload(
        supabase,
        (fileId, type) => expenseRequestFilePath(requestId, fileId, type),
        size,
        mime,
    );
}

/**
 * Step 3: the uploaded file must sit in `folder` (`transactions/<id>` or
 * `expense-requests/<id>`), be at most 10 MB, and its first bytes must match its
 * extension. A refused file is deleted again.
 */
export async function checkUploadedFinanceFile(
    supabase: Supabase,
    folder: string,
    path: string,
): Promise<{ ok: true } | { ok: false; problem: FinanceUploadProblem }> {
    const type = financeFileTypeIn(folder, String(path));
    if (!type) return { ok: false, problem: "denied" };
    const file = await readUploadedHead(supabase, FINANCE_FILES_BUCKET, path);
    if (!file) return { ok: false, problem: "missing" };
    const checked = checkFinanceFile(file.size, file.head);
    const problem =
        "problem" in checked
            ? checked.problem
            : checked.type !== type
              ? "wrongType"
              : null;
    if (problem) {
        await removeUploaded(supabase, FINANCE_FILES_BUCKET, [path]);
        return { ok: false, problem };
    }
    return { ok: true };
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
