import "server-only";
import type { createClient } from "@/lib/supabase/server";

/** A person found by name, to add to a group or name as a donor. */
export type PersonChoice = {
    id: string;
    fullName: string;
};

/**
 * People matching a name (accents optional), through person_lookup(). The caller
 * checks its own permission first.
 */
export async function lookupPeople(
    supabase: Awaited<ReturnType<typeof createClient>>,
    query: string,
): Promise<PersonChoice[]> {
    const q = query.trim().slice(0, 100);
    if (!q) return [];
    const { data, error } = await supabase.rpc("person_lookup", {
        query: q,
        max_results: 10,
    });
    if (error) {
        console.error("Find people failed:", error.code);
        return [];
    }
    return data.map((p) => ({
        id: p.id,
        fullName: p.full_name,
    }));
}
