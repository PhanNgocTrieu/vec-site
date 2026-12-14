import "server-only";

import {
    summaryRows,
    type SummaryRow,
    type SundayTotals,
} from "@/lib/attendance/summary";
import { createClient } from "@/lib/supabase/server";
import type { MeetingKind } from "@/lib/validation/attendance";

/** The page and the Excel file read the same numbers (005 US5). */
export async function loadSummary(
    year: number,
    kind: MeetingKind,
    locale: string,
): Promise<{ rows: SummaryRow[]; totals?: SundayTotals }> {
    const supabase = await createClient();
    const [summary, totals] = await Promise.all([
        supabase.rpc("attendance_year_summary", { p_year: year, p_kind: kind }),
        kind === "sunday"
            ? supabase.rpc("sunday_year_totals", { p_year: year })
            : Promise.resolve(null),
    ]);
    if (summary.error) throw summary.error;
    if (totals?.error) throw totals.error;
    const t = totals?.data?.[0];
    return {
        rows: summaryRows(summary.data, locale),
        totals: t
            ? {
                  services: t.services,
                  headCount:
                      t.head_count === null ? null : Number(t.head_count),
                  newcomers: t.newcomers,
              }
            : undefined,
    };
}

/** The year and kind asked for, or this year (Vietnam time) and Sunday. */
export function summaryParams(
    params: Record<string, string | string[] | undefined>,
    years: number[],
    thisYear: number,
    kinds: readonly MeetingKind[],
): { year: number; kind: MeetingKind } {
    const year = Number(params.year);
    const kind = params.kind as MeetingKind;
    return {
        year: years.includes(year) ? year : thisYear,
        kind: kinds.includes(kind) ? kind : "sunday",
    };
}
