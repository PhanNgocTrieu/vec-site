"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import {
    bytesMatch,
    DOCUMENT_PATH,
    DOCUMENTS_BUCKET,
    documentTypeOf,
    MAX_DOCUMENT_BYTES,
} from "@/lib/documents/files";
import { createClient } from "@/lib/supabase/server";
import {
    documentColumns,
    documentSchema,
    type DocumentInput,
} from "@/lib/validation/documents";

export type DocumentActionError =
    | "invalid"
    | "wrongType"
    | "tooLarge"
    | "uploadMissing"
    | "notFound"
    | "failed";
export type DocumentActionResult =
    { ok: true; id: string } | { ok: false; error: DocumentActionError };

type Supabase = Awaited<ReturnType<typeof createClient>>;
const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): { ok: false; error: DocumentActionError } {
    if (["23514", "23503", "22007", "22008", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/**
 * Step 1 of an upload (documents.manage): a new file name and a signed link the browser
 * uploads to directly (server actions and Vercel functions cap request bodies far below
 * the 20 MB a document may weigh). Nothing is listed until createDocument() checks it.
 */
export async function prepareDocumentUpload(
    fileName: string,
    size: number,
): Promise<
    | { ok: true; path: string; token: string }
    | { ok: false; error: DocumentActionError }
> {
    await requirePermission("documents.manage");
    const type = documentTypeOf(String(fileName));
    if (!type) return { ok: false, error: "wrongType" };
    if (!Number.isFinite(size) || size <= 0)
        return { ok: false, error: "invalid" };
    if (size > MAX_DOCUMENT_BYTES) return { ok: false, error: "tooLarge" };

    const supabase = await createClient();
    const path = `${crypto.randomUUID()}.${type}`;
    const { data, error } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .createSignedUploadUrl(path);
    if (error) {
        console.error("Prepare document upload failed");
        return { ok: false, error: "failed" };
    }
    return { ok: true, path, token: data.token };
}

/** The first bytes and the full size of an uploaded file, or null when it is not there. */
async function readHead(
    supabase: Supabase,
    path: string,
): Promise<{ head: Uint8Array; size: number } | null> {
    const { data } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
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

async function removeFile(supabase: Supabase, path: string) {
    const { error } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .remove([path]);
    if (error) console.error("Remove document file failed");
}

/**
 * Step 2 (documents.manage): checks the uploaded file (its first bytes must match its
 * extension) and lists it with its details. A refused file is deleted again.
 */
export async function createDocument(
    input: DocumentInput,
    upload: { path: string; fileName: string },
): Promise<DocumentActionResult> {
    await requirePermission("documents.manage");
    const parsed = documentSchema.safeParse(input);
    const fileName = String(upload.fileName).trim().slice(0, 255);
    const type = documentTypeOf(String(upload.path));
    if (!DOCUMENT_PATH.test(String(upload.path)) || !type || !fileName)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    if (!parsed.success) {
        await removeFile(supabase, upload.path);
        return { ok: false, error: "invalid" };
    }
    const file = await readHead(supabase, upload.path);
    if (!file) return { ok: false, error: "uploadMissing" };
    if (!bytesMatch(type, file.head)) {
        await removeFile(supabase, upload.path);
        return { ok: false, error: "wrongType" };
    }

    const { data, error } = await supabase
        .from("documents")
        .insert({
            ...documentColumns(parsed.data),
            file_path: upload.path,
            file_name: fileName,
            file_size: file.size,
        })
        .select("id")
        .single();
    if (error) {
        await removeFile(supabase, upload.path);
        return failure(error.code, "Add document");
    }
    return { ok: true, id: data.id };
}

/** Changes a document's details (documents.manage); the file stays. */
export async function updateDocument(
    id: string,
    input: DocumentInput,
): Promise<DocumentActionResult> {
    await requirePermission("documents.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = documentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("documents")
        .update(documentColumns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update document");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** Deletes a document and its file (documents.manage). */
export async function deleteDocument(
    id: string,
): Promise<DocumentActionResult> {
    await requirePermission("documents.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("documents")
        .delete()
        .eq("id", id)
        .select("file_path");
    if (error) return failure(error.code, "Delete document");
    if (!data.length) return { ok: false, error: "notFound" };
    await removeFile(supabase, data[0].file_path);
    return { ok: true, id };
}
