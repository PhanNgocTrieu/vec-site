import "server-only";

import type { EventInput } from "@/lib/validation/events";
import { toTimeInput } from "@/lib/events/time";
import type { EventScope } from "@/lib/events/access";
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
    registration_enabled: boolean;
    capacity: number | null;
    registration_deadline: string | null;
    questions: unknown;
    version: number;
};

export const EVENT_COLUMNS =
    "id, slug, title_en, title_vi, description_en, description_vi, location, starts_at, ends_at, is_public, published_at, cancelled_at, group_id, registration_enabled, capacity, registration_deadline, questions, version";

export type Question = {
    id: string;
    labelEn: string;
    labelVi: string;
    required: boolean;
};

export const questionsOf = (e: { questions: unknown }) =>
    (Array.isArray(e.questions) ? e.questions : []) as Question[];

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

/** The audiences this user may give an event: public, or one of their groups. */
export function audienceChoices(
    scope: EventScope,
    locale: string,
    publicLabel: string,
    current?: { value: string; label: string },
): AudienceChoice[] {
    const choices: AudienceChoice[] = [];
    if (scope.public) choices.push({ value: "public", label: publicLabel });
    for (const g of scope.groups)
        choices.push({ value: g.id, label: groupName(g, locale) });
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
        registrationEnabled: e.registration_enabled,
        capacity: e.capacity === null ? "" : String(e.capacity),
        registrationDeadline: e.registration_deadline
            ? toTimeInput(e.registration_deadline)
            : "",
        questions: questionsOf(e),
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
    registrationEnabled: false,
    capacity: "",
    registrationDeadline: "",
    questions: [],
};
