"use server";

import { z } from "zod";
import { requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    groupCommentSchema,
    type GroupCommentInput,
} from "@/lib/validation/group-comment";

export type CommentError = "invalid" | "forbidden" | "notFound" | "failed";
export type CommentResult = { ok: true } | { ok: false; error: CommentError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(code: string | undefined, context: string): CommentResult {
    if (code === "42501") return { ok: false, error: "forbidden" };
    if (code === "23514") return { ok: false, error: "invalid" };
    // 23503: the group no longer exists.
    if (code === "23503") return { ok: false, error: "notFound" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/**
 * Adds a comment to a group (004 US12, plan D21). Who may comment is decided by RLS
 * (can_comment_group(): lead, deputy, Core Team for their ministries, Head Unit, Core
 * Team Leader; not on archived groups).
 */
export async function addGroupComment(
    groupId: string,
    input: GroupCommentInput,
): Promise<CommentResult> {
    await requireActiveUser();
    if (!isUuid(groupId)) return { ok: false, error: "notFound" };
    const parsed = groupCommentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { error } = await supabase
        .from("group_comments")
        .insert({ group_id: groupId, body: parsed.data.body });
    return error ? failure(error.code, "Add group comment") : { ok: true };
}

/** Changes the text of the user's own comment; RLS refuses anyone else's. */
export async function editGroupComment(
    commentId: string,
    input: GroupCommentInput,
): Promise<CommentResult> {
    await requireActiveUser();
    if (!isUuid(commentId)) return { ok: false, error: "notFound" };
    const parsed = groupCommentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("group_comments")
        .update({ body: parsed.data.body })
        .eq("id", commentId)
        .select("id");
    if (error) return failure(error.code, "Edit group comment");
    // Not the author, no longer allowed on the group, or the comment is gone.
    return data.length ? { ok: true } : { ok: false, error: "forbidden" };
}
