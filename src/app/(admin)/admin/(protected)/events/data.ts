import "server-only";

import type { EventInput } from "@/lib/validation/events";
import { toTimeInput } from "@/lib/events/time";
import type { createClient } from "@/lib/supabase/server";
import type { AudienceChoice } from "./EventForm";

export type EventRow = {
    id: string;
    slug: string;
    title_en: string | null;
    title_vi: string | null;
    description_en: string | null;
    description_vi: string | null;
    location: string | null;
    starts_at: string;
    ends_at: string | null;
    is_public: boolean;
    published_at: string | null;
    cancelled_at: string | null;
    group_id: string | null;
    version: number;
};

export const EVENT_COLUMNS =
    "id, slug, title_en, title_vi, description_en, description_vi, location, starts_at, ends_at, is_public, published_at, cancelled_at, group_id, version";

export const eventTitle = (
    e: { title_en: string | null; title_vi: string | null },
    locale: string,
) =>
    (locale === "vi" ? e.title_vi || e.title_en : e.title_en || e.title_vi) ??
    "";

export const groupName = (
    g: { nameEn: string | null; nameVi: string | null },
    locale: string,
) => (locale === "vi" ? g.nameVi || g.nameEn : g.nameEn || g.nameVi) ?? "";

export type EventGroup = {
    id: string;
    nameEn: string | null;
    nameVi: string | null;
};

/** Groups an event may be for (not archived), by English name. */
export async function eventGroups(
    supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<EventGroup[]> {
    const { data, error } = await supabase
        .from("groups")
        .select("id, name_en, name_vi")
        .is("archived_at", null)
        .order("name_en");
    if (error) throw error;
    return data.map((g) => ({
        id: g.id,
        nameEn: g.name_en,
        nameVi: g.name_vi,
    }));
}

/** The audiences an event may have: public, or one group (internal). */
export function audienceChoices(
    groups: EventGroup[],
    locale: string,
    publicLabel: string,
    current?: { value: string; label: string },
): AudienceChoice[] {
    const choices: AudienceChoice[] = [
        { value: "public", label: publicLabel },
        ...groups.map((g) => ({ value: g.id, label: groupName(g, locale) })),
    ];
    if (current && !choices.some((c) => c.value === current.value))
        choices.push(current);
    return choices;
}

export function formDefaults(e: EventRow): EventInput {
    return {
        titleEn: e.title_en ?? "",
        titleVi: e.title_vi ?? "",
        descriptionEn: e.description_en ?? "",
        descriptionVi: e.description_vi ?? "",
        location: e.location ?? "",
        slug: e.slug,
        startsAt: toTimeInput(e.starts_at),
        endsAt: e.ends_at ? toTimeInput(e.ends_at) : "",
        audience: e.is_public ? "public" : (e.group_id ?? ""),
        published: e.published_at !== null,
    };
}

export const EMPTY_EVENT: EventInput = {
    titleEn: "",
    titleVi: "",
    descriptionEn: "",
    descriptionVi: "",
    location: "",
    slug: "",
    startsAt: "",
    endsAt: "",
    audience: "",
    published: false,
};
