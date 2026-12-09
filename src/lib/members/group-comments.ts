import "server-only";
import type { createClient } from "@/lib/supabase/server";

export type GroupComment = {
    id: string;
    authorName: string | null;
    mine: boolean;
    body: string;
    createdAt: string;
    edited: boolean;
};

/**
 * The comment thread of a group (004 US12, plan D21), or null when this user is not one
 * of its commenters (can_comment_group(), the same rule as RLS).
 */
export async function groupComments(
    supabase: Awaited<ReturnType<typeof createClient>>,
    groupId: string,
): Promise<GroupComment[] | null> {
    const { data: allowed, error } = await supabase.rpc("can_comment_group", {
        p_group_id: groupId,
    });
    if (error) throw error;
    if (!allowed) return null;
    const { data, error: threadError } = await supabase.rpc(
        "group_comment_thread",
        { p_group_id: groupId },
    );
    if (threadError) throw threadError;
    return data.map((c) => ({
        id: c.id,
        authorName: c.author_name,
        mine: c.mine,
        body: c.body,
        createdAt: c.created_at,
        edited: c.updated_at > c.created_at,
    }));
}
