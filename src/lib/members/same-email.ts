import "server-only";
import type { createClient } from "@/lib/supabase/server";

export type SameEmail = {
    email: string;
    people: { id: string; fullName: string }[];
};

/**
 * Emails that two or more members have (owner, 2026-12-27): perhaps one person entered
 * twice, perhaps a family. `email` limits it to that one. The caller checks its own
 * permission first; RLS decides which people are read.
 */
export async function peopleWithSameEmail(
    supabase: Awaited<ReturnType<typeof createClient>>,
    email?: string,
): Promise<SameEmail[]> {
    let query = supabase
        .from("people")
        .select("id, full_name, email")
        .not("email", "is", null)
        .order("full_name");
    if (email) query = query.eq("email", email);
    const { data, error } = await query;
    if (error) throw error;

    const byEmail = new Map<string, SameEmail>();
    for (const p of data) {
        const key = p.email!.toLowerCase();
        const entry = byEmail.get(key) ?? { email: p.email!, people: [] };
        entry.people.push({ id: p.id, fullName: p.full_name });
        byEmail.set(key, entry);
    }
    return [...byEmail.values()]
        .filter((e) => e.people.length > 1)
        .sort((a, b) => a.email.localeCompare(b.email));
}
