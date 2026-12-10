import "server-only";
import { can, type ActiveUser } from "@/lib/auth/permissions";
import type { createClient } from "@/lib/supabase/server";

export type PastoralNote = {
    id: string;
    authorName: string | null;
    mine: boolean;
    visitedOn: string;
    body: string;
    createdAt: string;
    edited: boolean;
};

/**
 * The pastoral notes about a person (004 US7, plan D25), newest visit first, or null when
 * this user may not see them: no pastoral_notes.access, or the person is outside their
 * scope (pastoral_note_thread(), the same rule as RLS). Null means "show nothing", not
 * even a count.
 */
export async function pastoralNotes(
    supabase: Awaited<ReturnType<typeof createClient>>,
    user: ActiveUser,
    personId: string,
): Promise<PastoralNote[] | null> {
    if (!can(user, "pastoral_notes.access")) return null;
    const { data, error } = await supabase.rpc("pastoral_note_thread", {
        p_person_id: personId,
    });
    if (error?.code === "42501") return null;
    if (error) throw error;
    return data.map((n) => ({
        id: n.id,
        authorName: n.author_name,
        mine: n.mine,
        visitedOn: n.visited_on,
        body: n.body,
        createdAt: n.created_at,
        edited: n.updated_at > n.created_at,
    }));
}
