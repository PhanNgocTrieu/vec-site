import "server-only";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import type { Choice } from "./LeaderForm";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const pick = (en: string | null, vi: string | null, locale: string) =>
    (locale === "vi" ? vi || en : en || vi) ?? "";

/** The roles, in their order, for the list and the role menu. */
export async function loadRoles(supabase: Supabase, locale: string) {
    const { data, error } = await supabase
        .from("church_roles")
        .select("id, name_en, name_vi, description_en, description_vi")
        .order("sort_order")
        .order("name_en");
    if (error) throw error;
    return data.map((r) => ({
        id: r.id,
        name: pick(r.name_en, r.name_vi, locale),
        description: pick(r.description_en, r.description_vi, locale),
    }));
}

/** Departments and cell groups in use, for the "leads" menu. */
export async function groupChoices(
    supabase: Supabase,
    locale: string,
): Promise<Choice[]> {
    const t = await getTranslations("Leaders");
    const { data, error } = await supabase
        .from("groups")
        .select("id, kind, name_en, name_vi")
        .is("archived_at", null);
    if (error) throw error;
    return data
        .map((g) => ({
            value: g.id,
            label: `${pick(g.name_en, g.name_vi, locale)} · ${t(`groupKinds.${g.kind}`)}`,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, locale));
}

export const LEADER_COLUMNS =
    "id, role_id, person_id, person_other, title, group_id, started_on, people(full_name), groups!leader_assignments_group_id_fkey(name_en, name_vi)";
