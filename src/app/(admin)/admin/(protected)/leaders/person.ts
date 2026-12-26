import "server-only";

import { sameName } from "@/lib/members/names";
import type { createClient } from "@/lib/supabase/server";
import { picOptions } from "../plans/pic-options";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The member a typed name stands for, or the name itself (someone outside the list). */
export async function leaderPerson(supabase: Supabase, name: string) {
    const { members } = await picOptions(supabase, "en");
    const match = members.find((m) => sameName(m.label, name));
    return match
        ? { person_id: match.value.slice(2), person_other: null }
        : { person_id: null, person_other: name };
}
