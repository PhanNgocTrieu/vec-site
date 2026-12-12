"use server";

import { z } from "zod";
import { isDay, isSunday } from "@/lib/attendance/dates";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    newcomerSchema,
    sundayCountSchema,
    type NewcomerInput,
} from "@/lib/validation/attendance";

export type SundayError =
    "stale" | "closed" | "forbidden" | "invalid" | "failed";
type Failure = { ok: false; error: SundayError };

function failure(code: string | undefined, context: string): Failure {
    if (code === "40001") return { ok: false, error: "stale" };
    if (code === "42501") return { ok: false, error: "forbidden" };
    if (code === "55000") return { ok: false, error: "closed" };
    if (code === "22023" || code === "23514")
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

const sunday = (date: string) => isDay(date) && isSunday(date);

/**
 * Saves the head count and the newcomers who gave no details (005 US2, plan D7). Returns
 * the total marked present on the cell-group rolls, for the warning when the head count is
 * smaller; it saves anyway.
 */
export async function saveSundayCount(
    date: string,
    counts: { headCount: number | null; anonymousNewcomers: number },
    version: number | null,
): Promise<{ ok: true; version: number; markedTotal: number } | Failure> {
    await requirePermission("attendance.record_sunday");
    const parsed = sundayCountSchema.safeParse(counts);
    if (!sunday(date) || !parsed.success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .rpc("save_sunday_count", {
            p_date: date,
            p_head_count: parsed.data.headCount as number,
            p_anonymous_newcomers: parsed.data.anonymousNewcomers,
            p_version: version as number,
        })
        .single();
    if (error) return failure(error.code, "Save Sunday count");
    return { ok: true, version: data.version, markedTotal: data.marked_total };
}

export type NewcomerMatch = {
    id: string;
    fullName: string;
    phone: string | null;
    email: string | null;
    lastVisit: string | null;
    visits: number;
};

/** Someone recorded before with the same name, phone or email (US2). */
export async function findNewcomerMatches(input: {
    fullName: string;
    phone: string;
    email: string;
}): Promise<NewcomerMatch[]> {
    await requirePermission("newcomers.manage");
    const clip = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : "");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("newcomer_matches", {
        p_full_name: clip(input.fullName),
        p_phone: clip(input.phone),
        p_email: clip(input.email),
    });
    if (error) {
        console.error("Find newcomer matches failed:", error.code);
        return [];
    }
    return data.map((m) => ({
        id: m.id,
        fullName: m.full_name,
        phone: m.phone,
        email: m.email,
        lastVisit: m.last_visit,
        visits: m.visits,
    }));
}

/** Records a new newcomer who agreed to their details being kept, and their visit. */
export async function addNewcomer(
    date: string,
    input: NewcomerInput,
): Promise<{ ok: true } | Failure> {
    await requirePermission("newcomers.manage");
    const parsed = newcomerSchema.safeParse(input);
    if (!sunday(date) || !parsed.success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { error } = await supabase.rpc("add_newcomer_visit", {
        p_date: date,
        p_newcomer_id: null as unknown as string,
        p_full_name: parsed.data.fullName,
        p_phone: parsed.data.phone,
        p_email: parsed.data.email,
        p_note: parsed.data.note,
    });
    return error ? failure(error.code, "Add newcomer") : { ok: true };
}

/** Records another visit of someone recorded before. */
export async function addNewcomerVisit(
    date: string,
    newcomerId: string,
): Promise<{ ok: true } | Failure> {
    await requirePermission("newcomers.manage");
    if (!sunday(date) || !z.uuid().safeParse(newcomerId).success)
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("add_newcomer_visit", {
        p_date: date,
        p_newcomer_id: newcomerId,
    });
    return error ? failure(error.code, "Add newcomer visit") : { ok: true };
}

/** Takes back a visit recorded by mistake, while the Sunday is still open. */
export async function removeNewcomerVisit(
    date: string,
    newcomerId: string,
): Promise<{ ok: true } | Failure> {
    await requirePermission("newcomers.manage");
    if (!sunday(date) || !z.uuid().safeParse(newcomerId).success)
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("remove_newcomer_visit", {
        p_date: date,
        p_newcomer_id: newcomerId,
    });
    return error ? failure(error.code, "Remove newcomer visit") : { ok: true };
}
