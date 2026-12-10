import "server-only";
import { formatVnd } from "@/lib/finance/money";
import { fundName } from "@/lib/finance/summary";
import { createClient } from "@/lib/supabase/server";

export const COUNT_COLUMNS =
    "id, service_date, service_name, status, note, mismatch_note, version, created_by, created_at, confirmed_by, confirmed_at, posted_by, posted_at, offering_count_lines(fund_id, amount)";

export type CountRow = {
    id: string;
    service_date: string;
    service_name: string;
    status: string;
    note: string | null;
    mismatch_note: string | null;
    version: number;
    created_by: string | null;
    created_at: string;
    confirmed_by: string | null;
    confirmed_at: string | null;
    posted_by: string | null;
    posted_at: string | null;
    offering_count_lines: { fund_id: string; amount: number }[];
};

export const countTotal = (c: CountRow) =>
    c.offering_count_lines.reduce((sum, l) => sum + l.amount, 0);

export const countTotalText = (c: CountRow, locale: string) =>
    formatVnd(countTotal(c), locale);

/** The names of the people who acted on these counts (finance_actor_names()). */
export async function actorNames(
    counts: CountRow[],
): Promise<Map<string, string>> {
    const ids = [
        ...new Set(
            counts.flatMap((c) =>
                [c.created_by, c.confirmed_by, c.posted_by].filter(
                    (id): id is string => id !== null,
                ),
            ),
        ),
    ];
    if (ids.length === 0) return new Map();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("finance_actor_names", {
        p_ids: ids,
    });
    if (error) throw error;
    return new Map((data ?? []).map((r) => [r.id, r.full_name]));
}

/** A service date as the reader's locale writes it. */
export const formatServiceDate = (date: string, locale: string) =>
    new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
        dateStyle: "medium",
        timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`));

/** A moment as the reader's locale writes it, in Vietnam's time. */
export const formatMoment = (at: string, locale: string) =>
    new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date(at));

/**
 * Funds to count into: those in use, the offering fund first (plan D9), plus any fund
 * already on the count (`keep`) so a saved line still shows its fund.
 */
export async function countFunds(locale: string, keep: string[] = []) {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("funds")
        .select("id, name_en, name_vi, receives_offerings, archived_at")
        .order("receives_offerings", { ascending: false })
        .order("sort_order")
        .order("name_en");
    if (error) throw error;
    return (data ?? [])
        .filter((f) => f.archived_at === null || keep.includes(f.id))
        .map((f) => ({
            id: f.id,
            name: fundName(f, locale),
            receivesOfferings: f.receives_offerings,
        }));
}
