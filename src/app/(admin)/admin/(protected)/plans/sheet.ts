import {
    formatPlanRange,
    formatSlotDay,
    formatSlotTime,
} from "@/lib/plans/format";
import type { createClient } from "@/lib/supabase/server";
import { picChoices } from "./data";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Choice = { value: string; label: string };

/** A program frame row as stored. */
export type ProgramItemRow = {
    id: string;
    slot_date: string | null;
    start_time: string;
    end_time: string | null;
    title: string;
    details: string | null;
    pic_id: string | null;
    note: string | null;
};

/**
 * What the program sheet shows (the popup, the print page and the image): name, date and
 * time, address, goal, the running order, and who to contact (the program's PIC).
 */
export type ProgramSheetData = {
    title: string;
    when: string;
    address: string | null;
    goal: string | null;
    /** The program's PIC (person in charge), by name. */
    pic: string | null;
    items: {
        id: string;
        /** The day, for a program over several days; else null. */
        day: string | null;
        time: string;
        title: string;
        details: string | null;
        pic: string | null;
        note: string | null;
    }[];
    contact: {
        name: string;
        phone: string | null;
        email: string | null;
    } | null;
};

/** The program frame of a program, by day (rows without a day first) then start time. */
export async function programItems(
    supabase: Supabase,
    planId: string,
): Promise<ProgramItemRow[]> {
    const { data, error } = await supabase
        .from("plan_program_items")
        .select(
            "id, slot_date, start_time, end_time, title, details, pic_id, note",
        )
        .eq("plan_id", planId)
        .order("slot_date", { ascending: true, nullsFirst: true })
        .order("start_time", { ascending: true })
        .order("created_at", { ascending: true });
    if (error) throw error;
    return data;
}

/**
 * The PIC of a program as a contact: their name, and the phone and email of the church member
 * record linked to their account (`people.profile_id`, read through RLS: members.view, which
 * every admin position holds). No linked record: the name only.
 */
async function picContact(
    supabase: Supabase,
    picId: string | null,
    pics: Choice[],
): Promise<ProgramSheetData["contact"]> {
    if (!picId) return null;
    const name = pics.find((p) => p.value === picId)?.label;
    const { data, error } = await supabase
        .from("people")
        .select("full_name, phone, email")
        .eq("profile_id", picId)
        .maybeSingle();
    if (error) throw error;
    if (!name && !data) return null;
    return {
        name: name ?? data!.full_name,
        phone: data?.phone ?? null,
        email: data?.email ?? null,
    };
}

/** Builds the sheet of one program from rows already read. */
export async function programSheet(
    supabase: Supabase,
    plan: {
        title: string;
        starts_at: string;
        ends_at: string;
        address: string | null;
        goal: string | null;
        pic_id: string | null;
    },
    items: ProgramItemRow[],
    pics: Choice[],
    locale: string,
): Promise<ProgramSheetData> {
    const picName = (id: string | null) =>
        (id && pics.find((p) => p.value === id)?.label) || null;
    return {
        title: plan.title,
        when: formatPlanRange(plan.starts_at, plan.ends_at, locale),
        address: plan.address,
        goal: plan.goal,
        pic: picName(plan.pic_id),
        items: items.map((r) => ({
            id: r.id,
            day: r.slot_date ? formatSlotDay(r.slot_date, locale) : null,
            time: formatSlotTime(r.start_time, r.end_time),
            title: r.title,
            details: r.details,
            pic: picName(r.pic_id),
            note: r.note,
        })),
        contact: await picContact(supabase, plan.pic_id, pics),
    };
}

/** Reads and builds the sheet of one program (print page, image); null when not found. */
export async function loadProgramSheet(
    supabase: Supabase,
    planId: string,
    locale: string,
): Promise<ProgramSheetData | null> {
    const [plan, items, pics] = await Promise.all([
        supabase
            .from("plans")
            .select("title, starts_at, ends_at, address, goal, pic_id")
            .eq("id", planId)
            .maybeSingle(),
        programItems(supabase, planId),
        picChoices(supabase),
    ]);
    if (plan.error) throw plan.error;
    if (!plan.data) return null;
    return programSheet(supabase, plan.data, items, pics, locale);
}
