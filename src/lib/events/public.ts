import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import type { Database } from "@/lib/supabase/database.types";
import { supabasePublicEnv } from "@/lib/supabase/env";

// Published public events for the public site. Read with the publishable key and no
// session (RLS: "Anyone reads published public events"), inside 'use cache' tagged
// `events`, so the pages stay static; saving an event in the admin refreshes the tag
// (updateTag("events")). cacheLife("hours") also moves events off the upcoming list after
// they end, without anyone editing them.

export type PublicEvent = {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    location: string | null;
    startsAt: string;
    endsAt: string | null;
    cancelled: boolean;
    /** Ended, when cached. */
    over: boolean;
};

const COLUMNS =
    "id, slug, title_en, title_vi, description_en, description_vi, location, starts_at, ends_at, cancelled_at";

type Row = Pick<
    Database["public"]["Tables"]["events"]["Row"],
    | "id"
    | "slug"
    | "title_en"
    | "title_vi"
    | "description_en"
    | "description_vi"
    | "location"
    | "starts_at"
    | "ends_at"
    | "cancelled_at"
>;

function anonClient() {
    const { url, publishableKey } = supabasePublicEnv();
    return createClient<Database>(url, publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
    });
}

/** The reader's language, else the other one (an event may have one title only). */
const pick = (vi: string | null, en: string | null, locale: string) =>
    (locale === "vi" ? vi || en : en || vi) || null;

const endOf = (r: Pick<Row, "starts_at" | "ends_at">) =>
    Date.parse(r.ends_at ?? r.starts_at);

export function toPublicEvent(
    r: Row,
    locale: string,
    now: number,
): PublicEvent {
    return {
        id: r.id,
        slug: r.slug,
        title: pick(r.title_vi, r.title_en, locale) ?? r.slug,
        description: pick(r.description_vi, r.description_en, locale),
        location: r.location,
        startsAt: r.starts_at,
        endsAt: r.ends_at,
        cancelled: r.cancelled_at !== null,
        over: endOf(r) < now,
    };
}

async function publishedRows(): Promise<Row[]> {
    const { data, error } = await anonClient()
        .from("events")
        .select(COLUMNS)
        .eq("is_public", true)
        .not("published_at", "is", null)
        .order("starts_at");
    if (error) throw new Error(`public events: ${error.code}`);
    return data;
}

/** Published public events that have not ended and are not cancelled, soonest first. */
export async function upcomingPublicEvents(
    locale: string,
): Promise<PublicEvent[]> {
    "use cache";
    cacheTag("events");
    cacheLife("hours");
    const now = Date.now();
    return (await publishedRows())
        .filter((r) => r.cancelled_at === null && endOf(r) >= now)
        .map((r) => toPublicEvent(r, locale, now));
}

/** One published public event (also past or cancelled ones: links keep working). */
export async function publicEventBySlug(
    slug: string,
    locale: string,
): Promise<PublicEvent | null> {
    "use cache";
    cacheTag("events");
    cacheLife("hours");
    const row = (await publishedRows()).find((r) => r.slug === slug);
    return row ? toPublicEvent(row, locale, Date.now()) : null;
}

/** Slugs to build ahead: the upcoming events. */
export async function upcomingPublicEventSlugs(): Promise<string[]> {
    "use cache";
    cacheTag("events");
    cacheLife("hours");
    const now = Date.now();
    return (await publishedRows())
        .filter((r) => r.cancelled_at === null && endOf(r) >= now)
        .map((r) => r.slug);
}
