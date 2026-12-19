"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    documentTypeColumns,
    documentTypeSchema,
    type DocumentTypeInput,
} from "@/lib/validation/documents";

export type DocumentTypeActionError =
    "invalid" | "notFound" | "inUse" | "failed";
export type DocumentTypeActionResult =
    { ok: true; id: string } | { ok: false; error: DocumentTypeActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): DocumentTypeActionResult {
    if (code === "23514" || code === "22P02")
        return { ok: false, error: "invalid" };
    // A type that documents use (documents.type_id: restrict).
    if (code === "23503") return { ok: false, error: "inUse" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a document type (documents.manage). */
export async function createDocumentType(
    input: DocumentTypeInput,
): Promise<DocumentTypeActionResult> {
    await requirePermission("documents.manage");
    const parsed = documentTypeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("document_types")
        .insert(documentTypeColumns(parsed.data))
        .select("id")
        .single();
    return error
        ? failure(error.code, "Add document type")
        : { ok: true, id: data.id };
}

/** Changes a document type's names or place in the list (documents.manage). */
export async function updateDocumentType(
    id: string,
    input: DocumentTypeInput,
): Promise<DocumentTypeActionResult> {
    await requirePermission("documents.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = documentTypeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    // The part stays: documents of the type belong to it.
    const { part: _part, ...columns } = documentTypeColumns(parsed.data);
    void _part;
    const { data, error } = await supabase
        .from("document_types")
        .update(columns)
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update document type");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** Deletes a document type no document uses (documents.manage); one in use is refused. */
export async function deleteDocumentType(
    id: string,
): Promise<DocumentTypeActionResult> {
    await requirePermission("documents.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("document_types")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete document type");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}
