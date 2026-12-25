import { formatPlanRange, formatSlotTime } from "@/lib/plans/format";
import type { createClient } from "@/lib/supabase/server";
import { picChoices } from "./data";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Choice = { value: string; label: string };

/** A program frame and its rows, in the order the user gave them. */
export type ProgramFrameData = {
    id: string;
    title: string;
    items: {
        id: string;
        startTime: string | null;
        endTime: string | null;
        title: string | null;
        details: string | null;
        /** "g:<id>" (a department), "p:<id>" (a leader) or "". */
        pic: string;
        picName: string | null;
        note: string | null;
    }[];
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
    frames: {
        id: string;
        title: string;
        items: {
            id: string;
            time: string;
            title: string | null;
            details: string | null;
            pic: string | null;
            note: string | null;
        }[];
    }[];
    contact: {
        name: string;
        phone: string | null;
        email: string | null;
    } | null;
};

/** The program frames of a program with their rows (plans.view). */
export async function programFrames(
    supabase: Supabase,
    planId: string,
    locale: string,
): Promise<ProgramFrameData[]> {
    const { data, error } = await supabase
        .from("plan_frames")
        .select(
            "id, title, plan_program_items(id, start_time, end_time, title, details, note, pic_group_id, pic_person_id, groups(name_en, name_vi), people(full_name))",
        )
        .eq("plan_id", planId)
        .order("sort_order")
        .order("created_at")
        .order("sort_order", { referencedTable: "plan_program_items" })
        .order("created_at", { referencedTable: "plan_program_items" });
    if (error) throw error;
    return data.map((f) => ({
        id: f.id,
        title: f.title,
        items: f.plan_program_items.map((r) => ({
            id: r.id,
            startTime: r.start_time,
            endTime: r.end_time,
            title: r.title,
            details: r.details,
            pic: r.pic_group_id
                ? `g:${r.pic_group_id}`
                : r.pic_person_id
                  ? `p:${r.pic_person_id}`
                  : "",
            picName: r.groups
                ? pickName(r.groups, locale)
                : (r.people?.full_name ?? null),
            note: r.note,
        })),
    }));
}

const pickName = (
    g: { name_en: string | null; name_vi: string | null },
    locale: string,
) => (locale === "vi" ? g.name_vi || g.name_en : g.name_en || g.name_vi) ?? "";

/**
 * Who a program frame row can be given to: a department, or a member of the Leader Team
 * (Management → Leader Team).
 */
export async function framePicChoices(
    supabase: Supabase,
    locale: string,
): Promise<{ departments: Choice[]; leaders: Choice[] }> {
    const [groups, leaders] = await Promise.all([
        supabase
            .from("groups")
            .select("id, name_en, name_vi")
            .eq("kind", "ministry")
            .is("archived_at", null),
        supabase
            .from("leader_assignments")
            .select("person_id, people(full_name)"),
    ]);
    if (groups.error) throw groups.error;
    if (leaders.error) throw leaders.error;
    const byName = (a: Choice, b: Choice) =>
        a.label.localeCompare(b.label, locale);
    const people = new Map(
        leaders.data.map((l) => [l.person_id, l.people?.full_name ?? ""]),
    );
    return {
        departments: groups.data
            .map((g) => ({ value: `g:${g.id}`, label: pickName(g, locale) }))
            .sort(byName),
        leaders: [...people]
            .map(([id, label]) => ({ value: `p:${id}`, label }))
            .sort(byName),
    };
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
    frames: ProgramFrameData[],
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
        frames: frames.map((f) => ({
            id: f.id,
            title: f.title,
            items: f.items.map((r) => ({
                id: r.id,
                time: formatSlotTime(r.startTime, r.endTime),
                title: r.title,
                details: r.details,
                pic: r.picName,
                note: r.note,
            })),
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
    const [plan, frames, pics] = await Promise.all([
        supabase
            .from("plans")
            .select("title, starts_at, ends_at, address, goal, pic_id")
            .eq("id", planId)
            .maybeSingle(),
        programFrames(supabase, planId, locale),
        picChoices(supabase),
    ]);
    if (plan.error) throw plan.error;
    if (!plan.data) return null;
    return programSheet(supabase, plan.data, frames, pics, locale);
}
