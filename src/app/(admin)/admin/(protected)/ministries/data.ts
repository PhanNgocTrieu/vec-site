import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { localized } from "@/lib/validation/content";

/** Departments in use, for the "run by" menu. */
export async function departmentChoices(
    supabase: Awaited<ReturnType<typeof createClient>>,
    locale: string,
) {
    const { data, error } = await supabase
        .from("groups")
        .select("id, name_en, name_vi")
        .eq("kind", "ministry")
        .is("archived_at", null);
    if (error) throw error;
    return data
        .map((g) => ({
            value: g.id,
            label: localized(g.name_en, g.name_vi, locale),
        }))
        .sort((a, b) => a.label.localeCompare(b.label, locale));
}
