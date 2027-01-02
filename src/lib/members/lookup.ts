import "server-only";

import type { createClient } from "@/lib/supabase/server";

export type PersonChoice = {
    id: string;
    fullName: string;
};

/** Everyone to choose from in a list of names, active people first (RLS: members.view). */
export async function peopleChoices(
    supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<PersonChoice[]> {
    const { data, error } = await supabase
        .from("people")
        .select("id, full_name, activity")
        .order("full_name");
    if (error) throw error;
    return [
        ...data.filter((p) => p.activity === "active"),
        ...data.filter((p) => p.activity !== "active"),
    ].map((p) => ({ id: p.id, fullName: p.full_name }));
}
