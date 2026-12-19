import "server-only";

import { fromTimeInput } from "@/lib/events/time";
import type { createClient } from "@/lib/supabase/server";
import type { PlanInput } from "@/lib/validation/plans";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type PlanRow = {
    id: string;
    title_en: string | null;
    title_vi: string | null;
    description_en: string | null;
    description_vi: string | null;
    location: string | null;
    starts_at: string;
    ends_at: string;
    group_id: string | null;
};

export const PLAN_COLUMNS =
    "id, title_en, title_vi, description_en, description_vi, location, starts_at, ends_at, group_id";

export const planTitle = (
    p: { title_en: string | null; title_vi: string | null },
    locale: string,
) =>
    (locale === "vi" ? p.title_vi || p.title_en : p.title_en || p.title_vi) ??
    "";

export type Choice = { value: string; label: string };

/** Departments and cell groups in use, for "who the plan is for". */
export async function planGroups(
    supabase: Supabase,
    locale: string,
): Promise<Choice[]> {
    const { data, error } = await supabase
        .from("groups")
        .select("id, name_en, name_vi")
        .is("archived_at", null)
        .order("name_en");
    if (error) throw error;
    return data.map((g) => ({
        value: g.id,
        label:
            (locale === "vi"
                ? g.name_vi || g.name_en
                : g.name_en || g.name_vi) ?? "",
    }));
}

/** The admin users who can be in charge of a task, by name. */
export async function picChoices(supabase: Supabase): Promise<Choice[]> {
    const { data, error } = await supabase.rpc("plan_pic_choices");
    if (error) throw error;
    return data.map((p) => ({ value: p.id, label: p.full_name }));
}

/** Active church members, for the person a subtask is given to. */
export async function memberChoices(supabase: Supabase): Promise<Choice[]> {
    const { data, error } = await supabase
        .from("people")
        .select("id, full_name")
        .eq("activity", "active")
        .order("full_name");
    if (error) throw error;
    return data.map((p) => ({ value: p.id, label: p.full_name }));
}

/** Plan columns from a validated form (times are Vietnam time). */
export function planColumns(v: {
    titleEn: string;
    titleVi: string;
    descriptionEn: string;
    descriptionVi: string;
    location: string;
    startsAt: string;
    endsAt: string;
    groupId: string;
}) {
    const nullable = (s: string) => (s === "" ? null : s);
    return {
        title_en: nullable(v.titleEn),
        title_vi: nullable(v.titleVi),
        description_en: nullable(v.descriptionEn),
        description_vi: nullable(v.descriptionVi),
        location: nullable(v.location),
        starts_at: fromTimeInput(v.startsAt),
        ends_at: fromTimeInput(v.endsAt),
        group_id: nullable(v.groupId),
    };
}

export const EMPTY_PLAN: PlanInput = {
    titleEn: "",
    titleVi: "",
    descriptionEn: "",
    descriptionVi: "",
    location: "",
    startsAt: "",
    endsAt: "",
    groupId: "",
};
